import { config } from '../config.js';
import { definitions } from './definitions.js';

const names = Object.keys(definitions);
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Settings from config.js as { 'welcome.text': … }, plus the names that do not exist. */
export function flattenConfig(source = config, prefix = '') {
  const values = {};
  const unknown = [];
  for (const [key, value] of Object.entries(source)) {
    const name = prefix + key;
    if (name === 'ownerIds') continue;
    if (Object.hasOwn(definitions, name)) values[name] = value;
    else if (isObject(value) && names.some((n) => n.startsWith(`${name}.`))) {
      const inner = flattenConfig(value, `${name}.`);
      Object.assign(values, inner.values);
      unknown.push(...inner.unknown);
    } else unknown.push(name);
  }
  return { values, unknown };
}

/** Mistakes in config.js, one readable line each. */
export function configProblems() {
  const problems = [];
  const { ownerIds } = config;
  if (!Array.isArray(ownerIds) || ownerIds.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
    problems.push('ownerIds must be a list of numeric Telegram user IDs, such as [123456789]');
  }
  const { values, unknown } = flattenConfig();
  for (const name of unknown) problems.push(`${name} is not a setting`);
  for (const [name, value] of Object.entries(values)) {
    const problem = definitions[name].check(value);
    if (problem) problems.push(`${name} ${problem}`);
  }
  return problems;
}
