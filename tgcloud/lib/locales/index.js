import { en } from './en.js';

/** Replaces {name} once per variable. Values are never scanned again; unknown names stay as typed. */
export const fill = (template, vars) =>
  template.replace(/\{(\w+)\}/g, (whole, name) => (Object.hasOwn(vars, name) ? String(vars[name]) : whole));

export const has = (key) => Object.hasOwn(en, key);

export const t = (key, vars = {}) => fill(en[key], vars);
