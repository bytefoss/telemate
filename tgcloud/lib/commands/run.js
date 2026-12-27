import { logError } from '../core/log.js';
import { notifyOwner } from '../core/notify.js';
import { toRequest, variables } from '../core/reply.js';
import { requireRight } from '../core/rights.js';
import { deleteAsOwner, sendAsOwner } from '../core/send.js';
import { getState } from '../core/state.js';
import { t } from '../locales/index.js';
import { findCommand, parseCommand } from './index.js';

/** Runs the command and turns a crash into a message for the owner. */
export async function execute(command, context) {
  try {
    return await command.run(context);
  } catch (error) {
    logError(`command ${command.name}`, error);
    return { error: t('command_failed', { name: command.name }) };
  }
}

/** Runs a command the owner typed in a connected chat. Resolves to false when it is not one. */
export async function runChatCommand({ connection, chat, message, settings }) {
  const parsed = parseCommand(message.text ?? message.caption, settings.get('command_prefix'));
  const command = parsed && findCommand(parsed.word, settings, 'chat');
  if (!command) return false;

  const { ownerId } = connection;
  const result = await execute(command, { where: 'chat', ownerId, connection, chat, settings, args: parsed.args });
  const style = settings.get('commands.result');
  if (result.error || command.quiet || (style === 'private' && !command.custom)) {
    await notifyOwner(connection, result.error ?? result.text);
    if (command.quiet && connection.rights.can_delete_all_messages) await deleteAsOwner(connection, [message.message_id]);
    return true;
  }

  const vars = variables({ connection, message, settings, state: await getState(ownerId) });
  const request = result.reply ? toRequest(result.reply, vars) : { method: 'sendMessage', params: { text: result.text } };
  const edit = style === 'edit' && message.text ? message.message_id : undefined;
  const outcome = await sendAsOwner(connection, chat, request, { edit, manual: true });
  // A text cannot be edited into media, so then the command is replaced as well.
  const replace = style === 'delete' || request.method !== 'sendMessage';
  if (outcome && outcome !== 'edited' && replace && (await requireRight(connection, 'can_delete_all_messages'))) {
    await deleteAsOwner(connection, [message.message_id]);
  }
  return true;
}
