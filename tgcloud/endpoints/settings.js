import { activeConnection } from '../lib/core/connections.js';
import { chatOf, forOwner } from '../lib/core/endpoint.js';
import { variables } from '../lib/core/reply.js';
import { now } from '../lib/core/time.js';
import { features } from '../lib/features/index.js';
import { t } from '../lib/locales/index.js';
import { KEYED, secretNames } from '../lib/services/secrets.js';
import { definitions, groups } from '../lib/settings/definitions.js';
import { loadSettings } from '../lib/settings/index.js';
import { describeSetting } from '../lib/ui/format.js';

/** Everything the app needs to draw its settings screens, generated from the feature registry. */
export default forOwner(async (input, ownerId) => {
  const chat = input.chatId === undefined ? null : (await chatOf(ownerId, input.chatId)).chat;
  const settings = await loadSettings(ownerId, chat);
  const connection = await activeConnection(ownerId);
  const stored = await secretNames(ownerId);
  const names = Object.keys(definitions).filter((name) => name !== 'modes.custom');
  return {
    features: features.map(({ id, rights = [], settingNames, automatic, perChat }) => ({
      id, name: t(`feature.${id}.name`), about: t(`feature.${id}.about`, { people: t(`people.${settings.mode().base}`) }),
      settings: settingNames, perChat: Boolean(automatic || perChat),
      missing: rights.filter((right) => connection && !connection.rights[right]).map((right) => t(`right.${right}`)),
    })),
    groups: Object.entries(groups).map(([id, list]) => ({ id, name: t(`group.${id}`), settings: list.filter((name) => name !== 'modes.custom') })),
    settings: Object.fromEntries(names.map((name) => [name, describeSetting(settings, name)])),
    sources: Object.fromEntries(['chat', 'owner', 'config', 'mode', 'default'].map((source) => [source, t(`source.${source}`)])),
    keys: Object.entries(KEYED).map(([id, url]) => ({ id, url, stored: stored.includes(id) })),
    sample: variables({
      connection: connection ?? { ownerName: t('sample_owner') }, settings, message: { chat: { first_name: t('sample_name') } },
      state: { away: { until: now() + 3600, reason: t('sample_reason') } },
    }),
  };
});
