import { mock } from 'node:test';
import * as sdk from 'sdk';
import { config } from './config.js';
import * as schema from '../../tgcloud/schema.js';
import businessConnection from '../../tgcloud/handlers/business_connection.js';
import businessMessage from '../../tgcloud/handlers/business_message.js';
import businessDeleted from '../../tgcloud/handlers/deleted_business_messages.js';
import businessEdited from '../../tgcloud/handlers/edited_business_message.js';
import callbackQuery from '../../tgcloud/handlers/callback_query.js';
import message from '../../tgcloud/handlers/message.js';
import aiReply from '../../tgcloud/tasks/aiReply.js';
import retrySend from '../../tgcloud/tasks/retrySend.js';
import runCommand from '../../tgcloud/tasks/runCommand.js';
import sendLog from '../../tgcloud/tasks/sendLog.js';
import tickTask from '../../tgcloud/tasks/tick.js';

export const OWNER = { id: 1, is_bot: false, first_name: 'Olive' };
export const FRIEND = { id: 50, is_bot: false, first_name: 'Finn', username: 'finn' };
export const T0 = Date.UTC(2027, 0, 4, 6, 30) / 1000; // Monday 12:00 in Asia/Kolkata

const handlers = {
  business_connection: businessConnection,
  business_message: businessMessage,
  edited_business_message: businessEdited,
  deleted_business_messages: businessDeleted,
  callback_query: callbackQuery,
  message,
};
let updateId;

export function setConfig(values) {
  for (const key of Object.keys(config)) delete config[key];
  Object.assign(config, values);
}

export function reset(values = {}) {
  mock.timers.reset();
  mock.timers.enable({ apis: ['Date'], now: T0 * 1000 });
  sdk.resetDatabase(Object.values(schema));
  sdk.kv.data.clear();
  sdk.kv.down = false;
  sdk.cache.data.clear();
  sdk.fetched.length = 0;
  sdk.calls.length = 0;
  sdk.queued.length = 0;
  for (const bag of [sdk.failures, sdk.responses, sdk.web]) for (const key of Object.keys(bag)) delete bag[key];
  // The stranger filter asks before most other replies, so tests about those switch it off.
  setConfig({ ownerIds: [OWNER.id], filter: { enabled: false }, ...values });
  updateId = 1;
}

export const tick = (seconds) => mock.timers.tick(seconds * 1000);
/** Runs what the cron schedule runs every minute. */
export const cron = () => tickTask({}, { task: { name: 'tick' } });
/** Runs everything in the task queue once. */
export async function runTasks() {
  for (const { name, input } of sdk.queued.splice(0)) await { aiReply, retrySend, runCommand, sendLog }[name](input);
}
export const clock = () => Math.floor(Date.now() / 1000);

export async function deliver(type, payload, id = updateId++) {
  await handlers[type](payload, { update: { update_id: id, [type]: payload } });
}

export async function connect({ id = 'conn-A', user = OWNER, rights = { can_reply: true }, enabled = true } = {}) {
  await deliver('business_connection', {
    id, user, user_chat_id: user.id, date: clock(), rights, is_enabled: enabled,
  });
  sdk.calls.length = 0;
}

let messageId = 1;
const business = (from, text, extra) => ({
  message_id: messageId++, date: clock(), business_connection_id: 'conn-A', from, text,
  chat: { id: FRIEND.id, type: 'private', first_name: FRIEND.first_name }, ...extra,
});
export const receive = (text, extra) => deliver('business_message', business(FRIEND, text, extra));
export const ownerSays = (text, extra) => deliver('business_message', business(OWNER, text, extra));
export const botChat = (text, from = OWNER) =>
  deliver('message', { message_id: messageId++, date: clock(), from, text, chat: { id: from.id, type: 'private' } });
export const press = (data, from = OWNER) =>
  deliver('callback_query', { id: 'cb', from, data, message: { message_id: 9, chat: { id: from.id, type: 'private' } } });

// Messages sent into the connected chat, and messages sent to the owner privately.
export const sent = () => sdk.calls.filter((c) => c.params?.business_connection_id && c.method.startsWith('send'));
export const sentTexts = () => sent().map((c) => c.params.text ?? c.params.caption);
export const notices = () =>
  sdk.calls.filter((c) => c.method === 'sendMessage' && !c.params.business_connection_id).map((c) => c.params);
