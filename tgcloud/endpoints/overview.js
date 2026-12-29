import { activeConnection } from '../lib/core/connections.js';
import { waitingChats } from '../lib/core/chats.js';
import { forOwner } from '../lib/core/endpoint.js';
import { getState } from '../lib/core/state.js';
import { report } from '../lib/core/stats.js';
import { now } from '../lib/core/time.js';
import { configProblems, loadSettings } from '../lib/settings/index.js';

export default forOwner(async (input, ownerId, premium) => {
  const connection = await activeConnection(ownerId);
  const settings = await loadSettings(ownerId);
  const { pause, away } = await getState(ownerId);
  const waiting = connection ? await waitingChats(connection, now(), 20) : [];
  return {
    premium, connected: Boolean(connection), rights: connection?.rights ?? {}, repliesOn: settings.get('auto_reply.enabled'),
    paused: pause ?? false, away: away ?? false, mode: settings.mode().name, timezone: settings.get('timezone'),
    statuses: Object.keys(settings.get('away.statuses')),
    waiting: waiting.map(({ id, name, waitingSince }) => ({ id, name, since: waitingSince })),
    week: await report(ownerId, 7), problems: configProblems(),
  };
});
