import { api, BotApiError } from 'sdk';
import { markAnswered } from '../lib/core/chats.js';
import { activeConnection } from '../lib/core/connections.js';
import { chatOf, forOwner } from '../lib/core/endpoint.js';
import { UserError } from '../lib/core/errors.js';
import { addJob } from '../lib/core/jobs.js';
import { sampleVariables, toRequest } from '../lib/core/reply.js';
import { sendAsOwner } from '../lib/core/send.js';
import { now, parseWhen } from '../lib/core/time.js';
import { t } from '../lib/locales/index.js';
import { loadSettings } from '../lib/settings/index.js';
import { message } from '../lib/settings/types.js';

/** Shows the owner a text in the bot chat, as people get it. The bot itself could send more than an account without Premium. */
async function test(ownerId, text, premium) {
  const vars = sampleVariables(await activeConnection(ownerId), await loadSettings(ownerId));
  const request = toRequest({ text }, vars);
  const { method, params } = request.method === 'sendRichMessage' && !premium ? request.fallback : request;
  try {
    await api[method]({ chat_id: ownerId, ...params });
  } catch (error) {
    if (error instanceof BotApiError) throw new UserError(t('app_refused', { reason: error.description }));
    throw error;
  }
}

/** Sends a text to the person with this ID, now or at `when`. Without an ID it is a test for the owner. */
export default forOwner(async ({ id, text, when }, ownerId, premium) => {
  const problem = message(4096)(text);
  if (problem) throw new UserError(`This text ${problem}.`);
  if (id === undefined) {
    await test(ownerId, text, premium);
    return {};
  }
  const { chat, connection } = await chatOf(ownerId, id);
  if (when) {
    const plan = parseWhen(`${when} x`, now(), (await loadSettings(ownerId)).get('timezone'));
    if (plan?.text !== 'x') throw new UserError(t('app_when'));
    await addJob({ ownerId, chatId: chat.id, kind: 'send', runAt: plan.runAt, daily: plan.daily, payload: { text } });
    return {};
  }
  if (!(await sendAsOwner(connection, chat, toRequest({ text }, {}), { manual: true }))) throw new UserError(t('app_not_sent'));
  await markAnswered(chat);
  return {};
});
