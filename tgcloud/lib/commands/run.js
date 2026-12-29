import { api, BotApiError, tasks } from 'sdk';
import { findPerson, getChat, markAnswered, updateChat } from '../core/chats.js';
import { activeConnection, getConnection } from '../core/connections.js';
import { logError } from '../core/log.js';
import { notifyOwner } from '../core/notify.js';
import { toRequest, variables } from '../core/reply.js';
import { isRich } from '../core/rich.js';
import { requireRight } from '../core/rights.js';
import { deleteAsOwner, sendAsOwner } from '../core/send.js';
import { getState } from '../core/state.js';
import { t } from '../locales/index.js';
import { UserError } from '../core/errors.js';
import { secretNames } from '../services/secrets.js';
import { loadSettings } from '../settings/index.js';
import { findCommand, parseCommand, whyUnavailable } from './index.js';

/** Runs the command and turns a crash into a message for the owner. */
async function execute(command, context) {
  try {
    return await command.run(context);
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    logError(`command ${command.name}`, error);
    return { error: t('command_failed', { name: command.name }) };
  }
}

/** Runs the command and shows the result, now or, when it is slow, in a task. */
async function perform(command, call, context, queued = false) {
  const { where, args, message } = call;
  if (command.menu && where === 'bot' && !args) return showInBot(command, await command.menu(context), context);
  if (command.slow && !queued) {
    try {
      await tasks.enqueue('runCommand', call);
    } catch (error) {
      logError(`command ${command.name}`, error);
      await notifyOwner({ userChatId: context.ownerId }, t('command_failed', { name: command.name }));
    }
    return undefined;
  }
  const replied = message.reply_to_message;
  const example = command.custom ? '' : t(`example.${command.name}`);
  const prefix = where === 'chat' ? context.settings.get('command_prefix') : '/';
  const target = where === 'bot' && command.target ? '@username ' : '';
  const full = {
    ...context, where, args, message, replied, input: args || replied?.text || '',
    usage: t('usage', { usage: `${prefix}${command.name} ${target}${example}`.trim() }),
  };
  const result = await execute(command, full);
  return (where === 'chat' ? showInChat : showInBot)(command, result, full);
}

async function requestOf(result, { connection, chat, message, settings, ownerId }) {
  if (result.request) return result.request;
  if (isRich(result.text)) return toRequest({ text: result.text }, {});
  if (!result.reply) return { method: 'sendMessage', params: { text: result.text.slice(0, 4096), ...(result.entities && { entities: result.entities }) } };
  const person = chat ? { first_name: chat.name.split(' ')[0] } : message.chat;
  const vars = variables({
    connection: connection ?? { ownerName: message.from?.first_name ?? '' }, settings,
    message: { chat: message.chat.id === chat?.chatId ? message.chat : person }, state: await getState(ownerId),
  });
  return toRequest(result.reply, vars);
}

async function showInChat(command, result, context) {
  const { connection, chat, message, settings } = context;
  const style = settings.get('commands.result');
  if (result.error || command.quiet || result.private || (style === 'private' && !command.sends)) {
    const { error, text, reply_markup, entities } = result;
    if (error ?? text) await notifyOwner(connection, error ?? text, { ...(reply_markup && { reply_markup }), ...(entities && { entities }) });
    if (command.quiet && connection.rights.can_delete_all_messages) await deleteAsOwner(connection, chat, [message.message_id]);
    return;
  }
  const request = await requestOf(result, context);
  const edit = style !== 'delete' && message.text ? message.message_id : undefined;
  const outcome = await sendAsOwner(connection, chat, request, { edit, manual: true, deleteAfter: result.deleteAfter });
  if (!outcome) return;
  await markAnswered(chat);
  if (result.after) await updateChat(chat, result.after);
  // A text cannot be edited into media, so then the command is replaced as well.
  const replace = style === 'delete' || !['sendMessage', 'sendRichMessage'].includes(request.method);
  if (outcome !== 'edited' && replace && (await requireRight(connection, 'can_delete_all_messages'))) {
    await deleteAsOwner(connection, chat, [message.message_id]);
  }
}

async function showInBot(command, result, context) {
  const { ownerId, connection, chat } = context;
  const { error, text, reply_markup, entities } = result;
  const say = (params, method = 'sendMessage') => api[method]({ chat_id: ownerId, ...params });
  if (error) return say({ text: error.slice(0, 4096) });
  if (chat && !command.quiet) {
    const sent = await sendAsOwner(connection, chat, await requestOf(result, context), { manual: true, deleteAfter: result.deleteAfter });
    if (!sent) return undefined; // the owner was told why
    await markAnswered(chat);
    if (result.after) await updateChat(chat, result.after);
    return say({ text: t('sent_to', { name: chat.name }) });
  }
  if (result.reply || result.request) {
    const { method, params, fallback } = await requestOf(result, context);
    try {
      return await say(params, method);
    } catch (error) {
      if (!(error instanceof BotApiError) || !fallback) throw error;
      logError('rich message', error);
      return say(fallback.params, fallback.method);
    }
  }
  return say({ text: text.slice(0, 4096), ...(reply_markup && { reply_markup }), ...(entities && { entities }) });
}

/** Only what commands use, because this travels through the task queue. */
const essentials = ({ message_id, chat, from, text, reply_to_message }) => ({ message_id, chat, from, text, reply_to_message });

/** Runs a command the owner typed in a connected chat. Resolves to false when it is not one. */
export async function runChatCommand({ connection, chat, message, settings }) {
  const parsed = parseCommand(message.text ?? message.caption, settings.get('command_prefix'));
  if (!parsed) return false;
  const { ownerId } = connection;
  const command = findCommand(parsed.word, settings, 'chat', await secretNames(ownerId));
  if (!command) return false;
  const call = { where: 'chat', ownerId, chatRowId: chat.id, name: command.name, args: parsed.args, message: command.slow ? essentials(message) : message };
  await perform(command, call, { ownerId, connection, chat, settings });
  return true;
}

/** Runs a command from the private bot chat. Resolves to false when there is no such command. */
export async function runBotCommand(message) {
  const ownerId = message.from.id;
  const parsed = parseCommand(message.text, '/');
  const settings = await loadSettings(ownerId);
  const command = parsed && findCommand(parsed.word, settings, 'bot', await secretNames(ownerId));
  const say = (text) => notifyOwner({ userChatId: ownerId }, text);
  if (!command) {
    const reason = parsed && whyUnavailable(parsed.word, settings);
    if (reason) await say(reason);
    return Boolean(reason);
  }
  const connection = await activeConnection(ownerId);

  let { args } = parsed;
  let chat = null;
  const [, username, id, rest = ''] = (command.target && /^(?:@(\w{1,32})|(\d{5,}))(?:\s+([\s\S]*))?$/.exec(args)) || [];
  if (username || id) {
    chat = connection && (await findPerson(connection.id, { username, chatId: Number(id) }));
    if (!chat) {
      await say(t('no_person', { who: username ? `@${username}` : id }));
      return true;
    }
    args = rest;
  } else if (command.target === 'required') {
    const example = command.custom ? '' : t(`example.${command.name}`);
    await say(t('needs_person', { usage: t('usage', { usage: `/${command.name} @username ${example}`.trim() }) }));
    return true;
  }
  const call = { where: 'bot', ownerId, chatRowId: chat?.id ?? null, name: command.name, args, message: command.slow ? essentials(message) : message };
  await perform(command, call, { ownerId, connection, chat, settings: chat ? await loadSettings(ownerId, chat) : settings });
  return true;
}

/** The second half of a slow command, run by the runCommand task. Everything is checked again. */
export async function runQueuedCommand(call) {
  const { where, ownerId, chatRowId, name } = call;
  const chat = chatRowId ? await getChat(chatRowId) : null;
  const connection = chat ? await getConnection(chat.connectionId) : await activeConnection(ownerId);
  if (chatRowId && connection?.ownerId !== ownerId) return;
  const settings = await loadSettings(ownerId, chat);
  const command = findCommand(name, settings, where, await secretNames(ownerId));
  if (command) await perform(command, call, { ownerId, connection, chat, settings }, true);
}
