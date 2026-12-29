import { deleteNote, findNotes, getNote, setFaq } from '../core/notes.js';
import { plain } from '../core/rich.js';
import { t } from '../locales/index.js';
import { backTo, button, page, shorten } from './format.js';

const SHOWN = 40;

/** The list behind /faq: every saved answer, and whether people can pick it. */
export async function faqPage(ownerId) {
  const notes = await findNotes(ownerId);
  return page(t(notes.length ? 'faq_page' : 'faq_page_empty'), [
    ...notes.slice(0, SHOWN).map((note) => [button(`${note.faq ? '✅' : '⬜'} ${note.name}`, `note:${note.id}`)]),
    backTo('feature:faq'),
  ]);
}

const notePage = (note) => page(
  [note.name, note.reply.text && shorten(plain(note.reply.text), 1500), note.reply.media && t('note_media', { type: note.reply.media.type }),
    t(note.faq ? 'note_public' : 'note_private')].filter(Boolean).join('\n\n'),
  [
    [button(t(note.faq ? 'button_faq_remove' : 'button_faq_add'), `note_faq:${note.id}`)],
    [button(t('button_delete'), `note_delete:${note.id}`)],
    backTo('faq'),
  ],
);

/** Pages for one saved answer. Each gets (note, owner ID). */
export const noteActions = {
  note: (note) => notePage(note),
  async note_faq(note) {
    await setFaq(note, !note.faq);
    return notePage({ ...note, faq: !note.faq });
  },
  note_delete: (note) => page(t('note_delete_confirm', { name: note.name }), [[button(t('button_delete'), `note_yes:${note.id}`)], backTo(`note:${note.id}`)]),
  async note_yes(note, ownerId) {
    await deleteNote(note);
    return faqPage(ownerId);
  },
};
export const noteOf = (ownerId, id) => getNote(ownerId, Number(id) || 0);
