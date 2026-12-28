import { db } from 'sdk';
import { eq, inArray } from 'sdk/db';
import { settings } from '../../schema.js';
import { t } from '../locales/index.js';
import { definitions } from './definitions.js';
import { MODES } from './ownmodes.js';
import { flattenConfig } from './validate.js';

export { configProblems } from './validate.js';

const scopeOf = ({ ownerId, chatId }) => (chatId ? `chat:${chatId}` : `owner:${ownerId}`);

/**
 * Settings as they apply to one owner and, optionally, one chat (a `chats` row).
 * First valid value wins: chat, owner, config.js, mode preset, built-in default.
 * mode() is the active mode as { id, name, base, values } and modes() lists all.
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

  const modes = () => [
    ...MODES.map((id) => ({ id, base: id, name: t(`choice.${id}`), values: {} })), ...explain('modes.custom').value,
  ];
  let active;
  // A mode that was deleted counts as the first one.
  const currentMode = () => (active ??= modes().find(({ id }) => id === (mode ?? explain('mode').value)) ?? modes()[0]);

  function explain(name) {
    const { check, modes: presets, default: fallback } = definitions[name];
    for (const [source, values] of layers) {
      if (Object.hasOwn(values, name) && check(values[name]) === null) return { value: values[name], source };
    }
    if (name === 'mode' || name === 'modes.custom') return { value: fallback, source: 'default' };
    const { base, values } = currentMode();
    const own = Object.hasOwn(values, name) && check(values[name]) === null;
    const preset = own ? values[name] : presets?.[base];
    return preset === undefined ? { value: fallback, source: 'default' } : { value: preset, source: 'mode' };
  }
  return { explain, get: (name) => explain(name).value, mode: currentMode, modes };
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
