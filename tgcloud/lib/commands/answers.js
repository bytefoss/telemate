import { deleteNote, findNote, findNotes, saveNote } from '../core/notes.js';
import { formatted, isRich } from '../core/rich.js';
import { t } from '../locales/index.js';
import { setSetting } from '../settings/index.js';
import { rulesProblem } from '../settings/types.js';

const MEDIA = ['photo', 'video', 'animation', 'audio', 'voice', 'document'];

/** What a message contains, as a reply that can be sent later. */
function contentOf(message) {
  const type = MEDIA.find((kind) => message[kind]);
  if (!type) return message.text ? { text: formatted(message, message.text) } : null;
  const file = type === 'photo' ? message.photo.at(-1).file_id : message[type].file_id;
  return { media: { type, file }, ...(message.caption && { text: formatted(message, message.caption) }) };
}

export const save = {
  name: 'save', quiet: true,
  async run({ ownerId, args, message, replied, usage }) {
    const [, name, text] = /^(\S{1,32})(?:\s+([\s\S]+))?$/.exec(args) ?? [];
    if (!name) return { error: usage };
    let reply = text ? { text: formatted(message, args, text) } : replied && contentOf(replied);
    if (!reply) return { error: usage };
    // Telegram does not say whether media was sent to disappear, so nobody else's is ever kept.
    if (reply.media && replied.from?.id !== ownerId) return { error: t('save_own_media') };
    if (reply.text && !isRich(reply.text)) reply = { ...reply, text: reply.text.slice(0, 4000) };
    await saveNote(ownerId, name, reply);
    return { text: t('saved_note', { name: name.toLowerCase() }) };
  },
};
export const get = {
  name: 'get', target: 'optional', sends: true,
  async run({ ownerId, args, usage }) {
    if (!args) return { error: usage };
    const note = await findNote(ownerId, args);
    return note ? { reply: note.reply } : { error: t('no_note', { name: args.slice(0, 50) }) };
  },
};
export const notes = {
  name: 'notes', quiet: true,
  async run({ ownerId }) {
    const names = (await findNotes(ownerId)).map((note) => `- ${note.name}${note.faq ? ` (${t('in_faq')})` : ''}`);
    return { text: names.length ? `${t('notes')}\n${names.join('\n')}` : t('no_notes') };
  },
};
export const delnote = {
  name: 'delnote', quiet: true,
  async run({ ownerId, args, usage }) {
    if (!args) return { error: usage };
    const note = await findNote(ownerId, args);
    if (!note) return { error: t('no_note', { name: args.slice(0, 50) }) };
    await deleteNote(note);
    return { text: t('note_deleted', { name: note.name }) };
  },
};

// --- quick keyword rules ----------------------------------------------------
export const filter = {
  name: 'filter', quiet: true,
  async run({ ownerId, args, message, settings, replied, usage }) {
    const [, quoted, plain, text] = /^(?:"([^"]+)"|(\S+))(?:\s+([\s\S]+))?$/.exec(args) ?? [];
    const word = (quoted ?? plain)?.trim().toLowerCase();
    const reply = text ? formatted(message, args, text) : replied?.text && formatted(replied, replied.text);
    if (!word || !reply) return { error: usage };
    const rules = settings.get('keywords.added').filter((rule) => rule.words[0] !== word);
    rules.push({ match: 'contains', words: [word], reply: { text: isRich(reply) ? reply : reply.slice(0, 4000) } });
    const problem = rulesProblem(rules);
    if (problem) return { error: t('menu_invalid', { problem }) };
    await setSetting({ ownerId }, 'keywords.added', rules);
    return { text: t('filter_added', { word }) };
  },
};
export const filters = {
  name: 'filters', quiet: true,
  run({ settings }) {
    const line = (rule) => `- ${rule.words.join(', ')}`;
    const rules = [...settings.get('keywords.added'), ...settings.get('keywords.rules')];
    return { text: rules.length ? `${t('filters')}\n${rules.map(line).join('\n')}` : t('no_filters') };
  },
};
export const stop = {
  name: 'stop', quiet: true,
  async run({ ownerId, args, settings, usage }) {
    if (!args) return { error: usage };
    const word = args.replace(/^"|"$/g, '').trim().toLowerCase();
    const rules = settings.get('keywords.added');
    const left = rules.filter((rule) => rule.words[0] !== word);
    if (left.length === rules.length) return { error: t('no_filter', { word: word.slice(0, 50) }) };
    await setSetting({ ownerId }, 'keywords.added', left);
    return { text: t('filter_removed', { word }) };
  },
};
