// The built-in modes, and the rules for modes an owner makes.

export const MODES = ['personal', 'creator', 'business'];

/** Settings about the owner or their accounts, not about how TeleMate behaves. Modes leave them alone. */
const PERSONAL = [
  'mode',
  'modes.custom',
  'owner_name',
  'business_name',
  'timezone',
  'log.chat',
  'ai.instructions',
  'ai.knowledge',
  'ai.base_url',
  'ai_tools.voice_id',
  'ai_tools.quote_url',
  'profile.name',
  'profile.bio',
  'profile.list',
  'profile.lastfm_user',
  'profile.photos',
];

/** Whether a mode may set this setting. */
export function fitsMode(name) {
  return !PERSONAL.includes(name);
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isOwnId = (id) => typeof id === 'string' && /^my_\d{1,6}$/.test(id);

export function modeProblem(id) {
  return MODES.includes(id) || isOwnId(id) ? null : `must be one of: ${MODES.join(', ')}`;
}

function valuesProblem(values, definitions) {
  for (const [name, value] of Object.entries(values)) {
    if (!Object.hasOwn(definitions, name) || !fitsMode(name)) return `${name} cannot be part of a mode`;
    const problem = definitions[name].check(value);
    if (problem) return `${name} ${problem}`;
  }
  return null;
}

/** Checks a list of { id, name, base, values }. `definitions` are all settings. */
export function ownModesProblem(modes, definitions) {
  if (!Array.isArray(modes) || modes.length > 20) return 'must be a list of up to 20 modes';
  for (const mode of modes) {
    if (!isObject(mode) || !isOwnId(mode.id)) return 'every mode needs an id';
    if (typeof mode.name !== 'string' || !mode.name.trim() || mode.name.length > 32) return 'a mode needs a name of 1-32 characters';
    if (!MODES.includes(mode.base)) return `a mode is based on one of: ${MODES.join(', ')}`;
    if (!isObject(mode.values)) return 'a mode needs values';
    const problem = valuesProblem(mode.values, definitions);
    if (problem) return problem;
  }
  const ids = new Set(modes.map((mode) => mode.id));
  return ids.size === modes.length ? null : 'every mode needs its own id';
}
