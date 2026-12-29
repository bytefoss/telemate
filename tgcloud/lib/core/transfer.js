import { api, db, InputFile } from 'sdk';
import { desc, eq, inArray } from 'sdk/db';
import { bookings, chats, connections, requests } from '../../schema.js';
import { t } from '../locales/index.js';
import { definitions, inModes } from '../settings/definitions.js';
import { loadSettings, setSetting } from '../settings/index.js';
import { addMode } from '../settings/modes.js';
import { noteProblem } from '../settings/types.js';
import { settingLabel } from '../ui/format.js';
import { utf8, utf8Decode } from './encoding.js';
import { UserError } from './errors.js';
import { findNotes, saveNote, setFaq } from './notes.js';
import { report } from './stats.js';
import { formatDate, formatTime } from './time.js';

const VERSION = 1;
export const MAX_IMPORT = 2 ** 20;
const MAX_ROWS = 10000;
// A log chat needs its check for public groups, and photos are IDs only this bot can use. An address would receive the owner's keys and texts.
const NEVER = ['log.chat', 'ai.base_url', 'ai_tools.quote_url', 'profile.photos'];

// --- CSV ------------------------------------------------------------------------
function cell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);
  // Spreadsheets run texts that begin like this as formulas.
  const safe = /^\s*[=+\-@＝＋－＠]|^[\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
/** Starts with a byte order mark, so that Excel reads it as UTF-8. */
export const csv = (rows) => `\uFEFF${rows.map((row) => `${row.map(cell).join(',')}\r\n`).join('')}`;

const peopleOf = async (ownerId) => {
  const ids = (await db.select().from(connections).where(eq(connections.ownerId, ownerId)).all()).map((row) => row.id);
  return ids.length ? db.select().from(chats).where(inArray(chats.connectionId, ids)).orderBy(desc(chats.lastInAt)).limit(MAX_ROWS).all() : [];
};
const rowsOf = (table, ownerId) => db.select().from(table).where(eq(table.ownerId, ownerId)).orderBy(desc(table.id)).limit(MAX_ROWS).all();

// --- files ------------------------------------------------------------------------
const json = (kind, content) => JSON.stringify({ app: 'telemate', kind, version: VERSION, ...content }, null, 2);

const files = {
  async backup(ownerId, settings) {
    const names = Object.keys(definitions).filter((name) => !NEVER.includes(name) && settings.explain(name).source === 'owner');
    const notes = (await findNotes(ownerId)).map(({ name, reply, faq }) => ({ name, reply, faq }));
    return json('backup', { settings: Object.fromEntries(names.map((name) => [name, settings.get(name)])), notes });
  },
  async mode(ownerId, settings, id) {
    const mode = settings.modes().find((entry) => entry.id === (id ?? settings.mode().id));
    if (!mode) throw new UserError(t('no_mode'));
    return json('mode', { mode: { name: mode.name, base: mode.base, values: mode.values } });
  },
  async people(ownerId, settings, _, when) {
    return csv([['id', 'name', 'username', 'known', 'tags', 'stage', 'note', 'first seen', 'last wrote'],
      ...(await peopleOf(ownerId)).map((c) => [c.chatId, c.name, c.username, c.known ? 'yes' : 'no', c.tags?.join(', '), c.stage, c.memo, when(c.firstSeenAt), when(c.lastInAt)])]);
  },
  async requests(ownerId, settings, _, when, nameOf) {
    return csv([['id', 'kind', 'person', 'title', 'status', 'sent', 'answers'],
      ...(await rowsOf(requests, ownerId)).map((r) => [r.id, r.kind, nameOf(r.chatId), r.title, r.status, when(r.createdAt), r.answers.map((pair) => pair.join(': ')).join('\n')])]);
  },
  async bookings(ownerId, settings, _, when, nameOf) {
    return csv([['id', 'person', 'service', 'from', 'to', 'status'],
      ...(await rowsOf(bookings, ownerId)).map((b) => [b.id, nameOf(b.chatId), b.service, when(b.startsAt), when(b.endsAt), b.status])]);
  },
  async stats(ownerId, settings) {
    return csv([['date', 'messages', 'new people', 'automatic replies'],
      ...(await report(ownerId, settings.get('stats.days'))).byDay.map((d) => [d.date, d.messages, d.people, d.replies])]);
  },
};
export const EXPORTS = Object.keys(files);

/** Sends a file to the owner's bot chat, the only place exports go. */
export async function sendExport(ownerId, what, id) {
  if (!EXPORTS.includes(what)) throw new UserError(t('no_export'));
  const settings = await loadSettings(ownerId);
  const timeZone = settings.get('timezone');
  const when = (ts) => (ts ? `${formatDate(ts, timeZone)} ${formatTime(ts, timeZone)}` : '');
  const names = ['requests', 'bookings'].includes(what) ? new Map((await peopleOf(ownerId)).map((chat) => [chat.id, chat.name])) : new Map();
  const text = await files[what](ownerId, settings, id, when, (chatRowId) => names.get(chatRowId) ?? '');
  const isJson = ['backup', 'mode'].includes(what);
  await api.sendDocument({
    chat_id: ownerId, caption: t(`export_${what}`),
    document: new InputFile(utf8(text), `telemate-${what}.${isJson ? 'json' : 'csv'}`, { type: isJson ? 'application/json' : 'text/csv' }),
  });
}

// --- import -------------------------------------------------------------------------
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The valid settings, and the names of the others. */
function validSettings(input, allowed) {
  const entries = Object.entries(isObject(input) ? input : {});
  const valid = ([name, value]) => Object.hasOwn(definitions, name) && allowed(name) && definitions[name].check(value) === null;
  return { values: Object.fromEntries(entries.filter(valid)), skipped: entries.filter((entry) => !valid(entry)).map(([name]) => name) };
}

/** Reads an exported file. Throws UserError when it is not one. */
export function readImport(input) {
  const text = typeof input === 'string' ? input : utf8Decode(input);
  let data;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new UserError(t('import_invalid'));
  }
  if (text.length > MAX_IMPORT || data?.app !== 'telemate' || data.version !== VERSION) throw new UserError(t('import_invalid'));
  if (data.kind === 'mode' && isObject(data.mode)) {
    const { values, skipped } = validSettings(data.mode.values, inModes);
    const mode = { name: data.mode.name, base: data.mode.base, values };
    const problem = definitions['modes.custom'].check([{ id: 'my_1', ...mode }]);
    if (problem) throw new UserError(`${t('import_invalid')} ${problem}`);
    return { kind: 'mode', name: mode.name, mode, settings: Object.keys(values), skipped };
  }
  if (data.kind === 'backup' && isObject(data.settings) && Array.isArray(data.notes)) {
    const { values, skipped } = validSettings(data.settings, (name) => !NEVER.includes(name));
    const good = data.notes.filter((note) => isObject(note) && !noteProblem(note));
    const bad = data.notes.filter((note) => !good.includes(note)).map((note) => String(note?.name ?? '?').slice(0, 40));
    return { kind: 'backup', values, notes: good, settings: Object.keys(values), skipped: [...skipped, ...bad] };
  }
  throw new UserError(t('import_invalid'));
}

/** Settings and answers of a backup replace those with the same name; others stay. */
export async function applyImport(ownerId, data) {
  if (data.kind === 'mode') return void (await addMode(ownerId, data.mode));
  for (const [name, value] of Object.entries(data.values)) await setSetting({ ownerId }, name, value);
  for (const note of data.notes) await storeNote(ownerId, note);
  return undefined;
}

export async function storeNote(ownerId, { name, reply, faq }) {
  const problem = noteProblem({ name, reply });
  if (problem) throw new UserError(problem);
  const saved = await saveNote(ownerId, name, reply);
  if (typeof faq === 'boolean') await setFaq(saved, faq);
}

/** What an import would do, in words. */
export const describeImport = ({ kind, name, settings, notes, skipped }) => [
  t(`import_${kind}`, { name, settings: settings.length, notes: notes?.length }),
  settings.slice(0, 40).map((key) => `- ${settingLabel(key)}`).join('\n'),
  skipped.length && t('import_skipped', { names: skipped.slice(0, 20).join(', ').slice(0, 800) }),
].filter(Boolean).join('\n\n');
