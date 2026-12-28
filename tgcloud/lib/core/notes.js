import { db } from 'sdk';
import { and, asc, eq } from 'sdk/db';
import { notes } from '../../schema.js';

const keyOf = (ownerId, name) => `${ownerId}/${name}`;

/** Saved answers of an owner. Names are lowercase. */
export const findNotes = (ownerId) =>
  db.select().from(notes).where(eq(notes.ownerId, ownerId)).orderBy(asc(notes.name)).all();
export const findNote = (ownerId, name) =>
  db.select().from(notes).where(eq(notes.key, keyOf(ownerId, name.toLowerCase()))).get();
export const getNote = (ownerId, id) =>
  db.select().from(notes).where(and(eq(notes.id, id), eq(notes.ownerId, ownerId))).get();

export async function saveNote(ownerId, rawName, reply) {
  const name = rawName.toLowerCase();
  const [note] = await db.insert(notes).values({ key: keyOf(ownerId, name), ownerId, name, reply })
    .onConflictDoUpdate({ target: notes.key, set: { reply } }).returning();
  return note;
}
export const setFaq = (note, faq) => db.update(notes).set({ faq }).where(eq(notes.id, note.id)).run();
export const deleteNote = (note) => db.delete(notes).where(eq(notes.id, note.id)).run();
