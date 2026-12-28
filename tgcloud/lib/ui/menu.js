import { activeConnection } from '../core/connections.js';
import { toRequest, variables } from '../core/reply.js';
import { clearState, readState, setState } from '../core/state.js';
import { now } from '../core/time.js';
import { startAway } from '../core/away.js';
import { featureOf, features, findFeature } from '../features/index.js';
import { has, t } from '../locales/index.js';
import { secretNames } from '../services/secrets.js';
import { definitions, groups } from '../settings/definitions.js';
import { loadSettings, resetSetting, setSetting } from '../settings/index.js';
import { parseInput } from '../settings/types.js';
import { backTo, button, formatValue, page, settingLabel, shorten } from './format.js';
import { logButtons, onLogPress } from './logmenu.js';
import { workActions } from './work.js';
import { faqPage, noteActions, noteOf } from './notes.js';

const PROMPT_SECONDS = 600;
const MODES = definitions.mode.options;

const people = (settings) => t(`people.${settings.get('mode')}`);

export const homePage = () => page(t('menu_home'), [
  ...Object.keys(groups).map((group) => [button(t(`group.${group}`), `group:${group}`)]),
  [button(t('menu_features_button'), 'features')],
]);

const groupPage = (group) => page(t(`group.${group}`), [
  ...groups[group].map((name) => [button(settingLabel(name), name === 'mode' ? 'modes' : `setting:${name}`)]),
  backTo('home'),
]);

// --- features ---------------------------------------------------------------
async function featureList(ownerId, hidden) {
  const settings = await loadSettings(ownerId);
  return features.filter(({ id }) => settings.get(`${id}.hidden`) === hidden).map(({ id }) =>
    [button(`${settings.get(`${id}.enabled`) ? '✅' : '⬜'} ${t(`feature.${id}.name`)}`, `feature:${id}`)]);
}

export async function featuresPage(ownerId) {
  const more = (await featureList(ownerId, true)).length ? [[button(t('menu_more_button'), 'more')]] : [];
  return page(t('menu_features'), [...(await featureList(ownerId, false)), ...more, backTo('home')]);
}

const morePage = async (ownerId) => page(t('menu_more'), [...(await featureList(ownerId, true)), backTo('features')]);

const logPlace = (ownerId, chat) =>
  (chat === null ? t('log_nowhere') : chat === ownerId ? t('log_here') : t('log_elsewhere', { id: chat }));

export async function featurePage(ownerId, { id, rights = [], settingNames }) {
  const settings = await loadSettings(ownerId);
  const connection = await activeConnection(ownerId);
  const missing = rights.filter((right) => connection && !connection.rights[right]).map((right) => t(`right.${right}`));
  const enabled = settings.get(`${id}.enabled`);
  const lines = [
    `${t(`feature.${id}.name`)}: ${t(enabled ? 'on' : 'off')}`,
    t(`feature.${id}.about`, { people: people(settings) }),
    id === 'ai' && !(await secretNames(ownerId)).includes(settings.get('ai.provider')) && t('ai_key_missing', { service: settings.get('ai.provider') }),
    id === 'log' && logPlace(ownerId, settings.get('log.chat')),
    missing.length && t('menu_missing_rights', { rights: missing.join(', ') }),
  ];
  return page(lines.filter(Boolean).join('\n\n'), [
    [button(t(enabled ? 'button_off' : 'button_on'), `toggle:${id}.enabled`)],
    ...(id === 'faq' ? [[button(t('menu_faq_button'), 'faq')]] : []),
    ...(['forms', 'orders', 'bookings'].includes(id) ? [[button(t(`menu_${id}_button`), id)]] : []),
    ...(id === 'ai' ? [[button(t('feature.ai_tools.name'), 'feature:ai_tools')]] : []),
    ...(id === 'log' ? logButtons() : []),
    ...settingNames.filter((name) => definitions[name].type !== 'chat').map((name) => [button(settingLabel(name, { short: true }), `setting:${name}`)]),
    backTo(settings.get(`${id}.hidden`) ? 'more' : 'features'),
  ]);
}

// --- one setting ------------------------------------------------------------
async function preview(ownerId, settings, template) {
  const connection = (await activeConnection(ownerId)) ?? { ownerName: t('sample_owner') };
  const vars = variables({
    connection, settings,
    message: { chat: { first_name: t('sample_name') } },
    state: { away: { until: now() + 3600, reason: t('sample_reason') } },
  });
  return toRequest({ text: template }, vars).params.text;
}

async function settingPage(ownerId, name, notice) {
  const { type, options, template } = definitions[name];
  const settings = await loadSettings(ownerId);
  const { value, source } = settings.explain(name);
  const lines = [
    notice,
    settingLabel(name),
    `${t('menu_now')}: ${shorten(formatValue(name, value), 1200)}`,
    `${t('menu_source')}: ${t(`source.${source}`)}`,
    template && `${t('menu_preview')}:\n${shorten(await preview(ownerId, settings, value ?? t(template)), 1200)}`,
  ];
  const change = {
    flag: () => [[button(t(value ? 'button_off' : 'button_on'), `toggle:${name}`)]],
    choice: () => options.map((option, i) => [button(`${option === value ? '• ' : ''}${t(`choice.${option}`)}`, `pick:${name}:${i}`)]),
  }[type] ?? (() => [[button(t('button_edit'), `edit:${name}`)]]);
  const feature = featureOf(name);
  const parent = feature ? `feature:${feature.id}` : `group:${Object.keys(groups).find((g) => groups[g].includes(name))}`;
  return page(lines.filter(Boolean).join('\n\n'), [
    ...change(),
    ...(source === 'owner' ? [[button(t('button_reset'), `reset:${name}`)]] : []),
    backTo(parent),
  ]);
}

async function promptPage(ownerId, name) {
  const { type } = definitions[name];
  const current = (await loadSettings(ownerId)).get(name);
  const json = type === 'list' ? JSON.stringify(current) : '';
  if (json.length > 3500) return page(t('menu_too_long'), [backTo(`setting:${name}`)]);
  await setState('prompt', ownerId, { until: now() + PROMPT_SECONDS, name });
  const text = [settingLabel(name), t(has(`prompt.${name}`) ? `prompt.${name}` : `prompt.${type}`), json].filter(Boolean).join('\n\n');
  return page(text, [backTo(`setting:${name}`)]);
}

/** Uses a message as the value the owner was asked for. Resolves to null when nothing was asked. */
export async function answerPrompt(ownerId, text) {
  const prompt = await readState('prompt', ownerId);
  if (!prompt || !Object.hasOwn(definitions, prompt.name)) return null;
  const { name } = prompt;
  const value = parseInput(definitions[name], text ?? '');
  const problem = value === null ? t('menu_no_value') : definitions[name].check(value);
  if (problem) return { text: t('menu_invalid', { problem: shorten(problem, 500) }) };
  await clearState('prompt', ownerId);
  await setSetting({ ownerId }, name, value);
  return settingPage(ownerId, name, t('menu_saved'));
}

// --- modes ------------------------------------------------------------------
const modeButtons = (action) => MODES.map((mode) => [button(t(`choice.${mode}`), `${action}:${mode}`)]);

export const setupPage = () => page(t('setup'), modeButtons('setup'));

export async function modesPage(ownerId) {
  const mode = (await loadSettings(ownerId)).get('mode');
  return page(t('menu_modes', { mode: t(`choice.${mode}`) }), [...modeButtons('mode'), backTo('group:general')]);
}

async function modePreview(ownerId, mode) {
  const before = await loadSettings(ownerId);
  const after = await loadSettings(ownerId, null, { mode });
  const changes = [];
  const kept = [];
  for (const [name, { modes, default: fallback }] of Object.entries(definitions)) {
    if (!modes) continue;
    const { value, source } = after.explain(name);
    const old = before.get(name);
    const line = `- ${settingLabel(name)}: `;
    if (value !== old) changes.push(`${line}${shorten(formatValue(name, old), 60)} → ${shorten(formatValue(name, value), 60)}`);
    else if (source !== 'mode' && source !== 'default' && value !== (modes[mode] ?? fallback)) kept.push(line + shorten(formatValue(name, value), 60));
  }
  const lines = [
    t('mode_preview', { mode: t(`choice.${mode}`) }),
    changes.length ? `${t('mode_changes')}\n${changes.join('\n')}` : t('mode_no_changes'),
    kept.length && `${t('mode_kept')}\n${kept.join('\n')}`,
  ];
  return page(lines.filter(Boolean).join('\n\n'), [[button(t('button_apply'), `apply:${mode}`)], backTo('modes')]);
}

async function setupDone(ownerId, mode) {
  await setSetting({ ownerId }, 'mode', mode);
  return page(t('setup_done', { mode: t(`choice.${mode}`) }), [
    ...['timezone', 'owner_name', 'welcome.text', 'away.text'].map((name) => [button(settingLabel(name), `setting:${name}`)]),
    [button(t('menu_features_button'), 'features')],
  ]);
}

/** Starts the quick status with this position in the list. */
async function startStatus(ownerId, index) {
  const settings = await loadSettings(ownerId);
  const name = Object.keys(settings.get('away.statuses'))[index];
  return name === undefined ? null : { text: await startAway(ownerId, settings, name) };
}

// --- buttons ----------------------------------------------------------------
const changed = (ownerId, name) =>
  (name.endsWith('.enabled') && featureOf(name) ? featurePage(ownerId, featureOf(name)) : settingPage(ownerId, name));

const settingActions = {
  setting: settingPage,
  edit: promptPage,
  async toggle(ownerId, name) {
    if (definitions[name].type !== 'flag') return null;
    await setSetting({ ownerId }, name, !(await loadSettings(ownerId)).get(name));
    return changed(ownerId, name);
  },
  async reset(ownerId, name) {
    await resetSetting({ ownerId }, name);
    return changed(ownerId, name);
  },
  async pick(ownerId, name, index) {
    const option = definitions[name].options?.[index];
    if (option === undefined || name === 'mode') return null; // modes go through their preview
    await setSetting({ ownerId }, name, option);
    return settingPage(ownerId, name);
  },
};
const modeActions = {
  setup: setupDone,
  mode: modePreview,
  async apply(ownerId, mode) {
    await setSetting({ ownerId }, 'mode', mode);
    return modesPage(ownerId);
  },
};
const pages = { home: homePage, features: featuresPage, more: morePage, modes: modesPage, faq: faqPage };

/** The page a "menu:…" button leads to, or null when the button is not valid. */
export async function onMenuPress(ownerId, data) {
  const [action, subject = '', index] = data.split(':');
  await clearState('prompt', ownerId);
  if (Object.hasOwn(pages, action)) return pages[action](ownerId);
  if (Object.hasOwn(settingActions, action) && Object.hasOwn(definitions, subject) && definitions[subject].type !== 'chat') {
    return settingActions[action](ownerId, subject, action === 'pick' ? Number(index) : undefined);
  }
  if (Object.hasOwn(modeActions, action) && MODES.includes(subject)) return modeActions[action](ownerId, subject);
  if (Object.hasOwn(noteActions, action)) {
    const note = await noteOf(ownerId, subject);
    return note ? noteActions[action](note, ownerId) : null;
  }
  if (Object.hasOwn(workActions, action)) return workActions[action](ownerId, Number(subject), Number(index));
  if (action === 'log') return onLogPress(ownerId, subject);
  if (action === 'away') return startStatus(ownerId, Number(subject));
  if (action === 'group' && Object.hasOwn(groups, subject)) return groupPage(subject);
  if (action === 'feature' && findFeature(subject)) return featurePage(ownerId, findFeature(subject));
  return null;
}
