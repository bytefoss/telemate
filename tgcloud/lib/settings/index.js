import { db } from 'sdk';
import { eq, inArray } from 'sdk/db';
import { settings } from '../../schema.js';
import { definitions } from './definitions.js';
import { flattenConfig } from './validate.js';

export { configProblems } from './validate.js';

const scopeOf = ({ ownerId, chatId }) => (chatId ? `chat:${chatId}` : `owner:${ownerId}`);

/**
 * Settings as they apply to one owner and, optionally, one chat (a `chats` row).
 * First valid value wins: chat, owner, config.js, mode preset, built-in default.
 * Pass `mode` to see what the settings would be in another mode.
 */
export async function loadSettings(ownerId, chat, { mode } = {}) {
  const ownerScope = scopeOf({ ownerId });
  const chatScope = chat && scopeOf({ chatId: chat.id });
  const rows = await db.select().from(settings)
    .where(inArray(settings.scope, chat ? [ownerScope, chatScope] : [ownerScope])).all();
  const stored = (scope) => Object.fromEntries(rows.filter((r) => r.scope === scope).map((r) => [r.name, r.value]));
  const layers = [
    ['chat', chat ? stored(chatScope) : {}],
    ['owner', stored(ownerScope)],
    ['config', flattenConfig().values],
  ];

  function explain(name) {
    const { check, modes, default: fallback } = definitions[name];
    for (const [source, values] of layers) {
      if (Object.hasOwn(values, name) && check(values[name]) === null) return { value: values[name], source };
    }
    const preset = modes?.[mode ?? explain('mode').value];
    return preset === undefined ? { value: fallback, source: 'default' } : { value: preset, source: 'mode' };
  }
  return { explain, get: (name) => explain(name).value };
}

/** Saves for `{ ownerId }` or `{ chatId }` (a `chats.id`). Throws when the value is invalid. */
export async function setSetting(target, name, value) {
  if (!Object.hasOwn(definitions, name)) throw new Error(`Unknown setting: ${name}`);
  const problem = definitions[name].check(value);
  if (problem) throw new Error(`${name} ${problem}`);
  const scope = scopeOf(target);
  await db.insert(settings).values({ key: `${scope}/${name}`, scope, name, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } }).run();
}

export async function resetSetting(target, name) {
  await db.delete(settings).where(eq(settings.key, `${scopeOf(target)}/${name}`)).run();
}
