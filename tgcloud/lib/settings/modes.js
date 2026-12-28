import { UserError } from '../core/errors.js';
import { t } from '../locales/index.js';
import { formatValue, settingLabel } from '../ui/format.js';
import { definitions, inModes } from './definitions.js';
import { loadSettings, resetSetting, setSetting } from './index.js';

// The owner's own modes are the list "modes.custom": { id, name, base, values }. `base` is the
// built-in mode that fills in everything `values` does not set.

const save = (ownerId, modes) => {
  const problem = definitions['modes.custom'].check(modes);
  if (problem) throw new UserError(problem);
  return setSetting({ ownerId }, 'modes.custom', modes);
};
const custom = async (ownerId) => (await loadSettings(ownerId)).get('modes.custom');

export async function addMode(ownerId, { name, base, values }) {
  const modes = await custom(ownerId);
  const id = `my_${Math.max(0, ...modes.map((mode) => Number(mode.id.slice(3)))) + 1}`;
  await save(ownerId, [...modes, { id, name: String(name ?? '').trim(), base, values }]);
  return id;
}

export async function applyMode(ownerId, id) {
  if (!(await loadSettings(ownerId)).modes().some((mode) => mode.id === id)) throw new UserError(t('no_mode'));
  await setSetting({ ownerId }, 'mode', id);
}

/** Moves what the owner changed into a new mode and switches to it. */
export async function createMode(ownerId, name) {
  const settings = await loadSettings(ownerId);
  const changed = Object.keys(definitions).filter((key) => inModes(key) && settings.explain(key).source === 'owner');
  const { base, values } = settings.mode();
  const id = await addMode(ownerId, { name, base, values: { ...values, ...Object.fromEntries(changed.map((key) => [key, settings.get(key)])) } });
  await applyMode(ownerId, id);
  for (const key of changed) await resetSetting({ ownerId }, key); // only now, so nothing is lost on the way
  return id;
}

export async function duplicateMode(ownerId, id, name) {
  const mode = (await loadSettings(ownerId)).modes().find((entry) => entry.id === id);
  if (!mode) throw new UserError(t('no_mode'));
  return addMode(ownerId, { ...mode, name });
}

async function ownMode(ownerId, id) {
  const modes = await custom(ownerId);
  const mode = modes.find((entry) => entry.id === id);
  if (!mode) throw new UserError(t('no_own_mode'));
  return { mode, modes };
}
export async function renameMode(ownerId, id, name) {
  const { mode, modes } = await ownMode(ownerId, id);
  await save(ownerId, modes.map((entry) => (entry === mode ? { ...mode, name: String(name ?? '').trim() } : entry)));
}
export async function deleteMode(ownerId, id) {
  const { mode, modes } = await ownMode(ownerId, id);
  if ((await loadSettings(ownerId)).get('mode') === id) await setSetting({ ownerId }, 'mode', mode.base);
  await save(ownerId, modes.filter((entry) => entry !== mode));
}

// Lists would show as code, so they are only counted.
const brief = (name, value) => {
  if (definitions[name].type !== 'list') return formatValue(name, value);
  const { length } = Object.keys(value);
  return t(length === 1 ? 'one_entry' : 'entries', { count: length });
};

/** What switching would change, and which of the owner's settings would stay. */
export async function previewMode(ownerId, id) {
  const before = await loadSettings(ownerId);
  const next = before.modes().find((mode) => mode.id === id);
  if (!next) throw new UserError(t('no_mode'));
  const after = await loadSettings(ownerId, null, { mode: id });
  const changes = [];
  const kept = [];
  for (const [name, { modes, default: fallback }] of Object.entries(definitions)) {
    if (!inModes(name)) continue;
    const { value, source } = after.explain(name);
    const preset = Object.hasOwn(next.values, name) ? next.values[name] : modes?.[next.base] ?? fallback;
    const [from, to] = [formatValue(name, before.get(name)), formatValue(name, value)];
    if (from !== to) changes.push({ name, label: settingLabel(name), from: brief(name, before.get(name)), to: brief(name, value) });
    else if (['owner', 'config'].includes(source) && (modes || Object.hasOwn(next.values, name)) && to !== formatValue(name, preset)) kept.push({ name, label: settingLabel(name), value: brief(name, value) });
  }
  return { name: next.name, changes, kept };
}
