import { updateChat } from '../lib/core/chats.js';
import { chatOf, forOwner, invalid } from '../lib/core/endpoint.js';
import { forgetPerson } from '../lib/core/privacy.js';
import { now } from '../lib/core/time.js';
import { loadSettings } from '../lib/settings/index.js';
import { actions } from '../lib/ui/chatpanel.js';

const ALLOWED = ['pause', 'resume', 'mute', 'unmute', 'allow', 'ignore', 'unignore', 'known', 'unknown'];
const isTag = (tag) => typeof tag === 'string' && tag.trim().length > 0 && tag.trim().length <= 31;

/** Shows one person, after an action or changes to their tags, memo or stage. */
export default forOwner(async ({ id, action, tags, memo, stage }, ownerId) => {
  const { chat } = await chatOf(ownerId, id);
  const stages = (await loadSettings(ownerId, chat)).get('people.stages');
  if (action === 'forget') {
    await forgetPerson(chat);
    return { forgotten: true };
  }
  if (action !== undefined && !ALLOWED.includes(action)) throw invalid();
  if (tags !== undefined && !(Array.isArray(tags) && tags.length <= 20 && tags.every(isTag))) throw invalid();
  if (memo !== undefined && memo !== null && !(typeof memo === 'string' && memo.length <= 2000)) throw invalid();
  if (stage !== undefined && stage !== null && !stages.includes(stage)) throw invalid();

  if (action) await actions[action](chat, ownerId);
  const changes = {
    ...(tags && { tags: [...new Set(tags.map((tag) => tag.trim().toLowerCase()))] }),
    ...(memo !== undefined && { memo: memo?.trim() || null }), ...(stage !== undefined && { stage }),
  };
  if (Object.keys(changes).length) await updateChat(chat, changes);

  const { chat: fresh } = await chatOf(ownerId, id);
  const { value, source } = (await loadSettings(ownerId, fresh)).explain('auto_reply.enabled');
  return {
    id: fresh.id, name: fresh.name, username: fresh.username, telegramId: fresh.chatId, known: fresh.known, ignored: fresh.ignored,
    muted: source === 'chat' && !value, paused: fresh.pausedUntil > now() ? fresh.pausedUntil : false,
    tags: fresh.tags ?? [], memo: fresh.memo, stage: fresh.stage, stages,
    firstSeenAt: fresh.firstSeenAt, lastInAt: fresh.lastInAt, waitingSince: fresh.waitingSince,
  };
});
