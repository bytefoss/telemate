import { forOwner, invalid, missing } from '../lib/core/endpoint.js';
import { deleteNote, findNotes, getNote } from '../lib/core/notes.js';
import { storeNote } from '../lib/core/transfer.js';

/** Saved answers, which also make up the FAQ. */
export default forOwner(async ({ action, id, name, reply, faq }, ownerId) => {
  if (action === 'save') await storeNote(ownerId, { name, reply, faq });
  else if (action === 'delete') {
    const note = Number.isSafeInteger(id) && (await getNote(ownerId, id));
    if (!note) throw missing();
    await deleteNote(note);
  } else if (action !== undefined) throw invalid();
  return { notes: (await findNotes(ownerId)).map((note) => ({ id: note.id, name: note.name, reply: note.reply, faq: note.faq })) };
});
