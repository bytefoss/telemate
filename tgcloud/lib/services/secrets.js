import { db } from 'sdk';
import { eq } from 'sdk/db';
import { secrets } from '../../schema.js';

// Services that need a key, with where to get one.
export const KEYED = {
  omdb: 'https://www.omdbapi.com/apikey.aspx',
  anthropic: 'https://platform.claude.com',
  openai: 'https://platform.openai.com/api-keys',
  elevenlabs: 'https://elevenlabs.io',
  lastfm: 'https://www.last.fm/api/account/create',
  photoroom: 'https://docs.photoroom.com/getting-started/introduction',
};

const keyOf = (ownerId, service) => `${ownerId}/${service}`;

export const secretNames = async (ownerId) =>
  (await db.select({ service: secrets.service }).from(secrets).where(eq(secrets.ownerId, ownerId)).all()).map((row) => row.service);
export const getSecret = async (ownerId, service) =>
  (await db.select().from(secrets).where(eq(secrets.key, keyOf(ownerId, service))).get())?.value;
export const saveSecret = (ownerId, service, value) =>
  db.insert(secrets).values({ key: keyOf(ownerId, service), ownerId, service, value })
    .onConflictDoUpdate({ target: secrets.key, set: { value } }).run();
export const deleteSecret = (ownerId, service) => db.delete(secrets).where(eq(secrets.key, keyOf(ownerId, service))).run();
