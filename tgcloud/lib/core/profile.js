import { api, BotApiError, kv } from 'sdk';
import { fill, languageOf, t } from '../locales/index.js';
import { nowPlaying } from '../services/index.js';
import { getSecret } from '../services/secrets.js';
import { loadSettings, setSetting } from '../settings/index.js';
import { callAccount, jpeg } from './account.js';
import { activeConnection } from './connections.js';
import { UserError } from './errors.js';
import { logError } from './log.js';
import { requireRight } from './rights.js';
import { getState } from './state.js';
import { formatDate, formatTime, now } from './time.js';

/*
 * State per owner: { turn, original: { name, last, bio }, ours: { name: [], bio: [] }, photo, theirPhoto }.
 * `ours` are the last values TeleMate set. Anything else was typed by the owner and becomes the
 * new original. Several are kept because Telegram may still answer with a slightly older profile.
 */
export const profileKey = (ownerId) => `profile:${ownerId}`;
const gateKey = (ownerId) => `profilewait:${ownerId}`;
const OURS = 3;
const MAX = { name: 64, bio: 140 };

const isOurs = (state, field, value) => Boolean(state.ours[field]?.includes(value));
const photoOf = (me) => me.photo?.big_file_unique_id;

/** Fills a template. A variable without a value takes the separator next to it along. */
function render(template, vars, max) {
  const text = fill(template, vars).replace(/\s+/g, ' ').replace(/^[\s|·-]+|[\s|·-]+$/g, '');
  return [...text].slice(0, max).join('').trim();
}

async function valuesFor(ownerId, settings, state) {
  const timeZone = settings.get('timezone');
  const list = settings.get('profile.list');
  const { away } = await getState(ownerId);
  const lang = languageOf(settings);
  const used = `${settings.get('profile.name')} ${settings.get('profile.bio')}`;
  return {
    name: state.original.name,
    date: formatDate(now(), timeZone),
    time: formatTime(now(), timeZone),
    status: away ? away.reason || t('profile_away', {}, lang) : t('profile_available', {}, lang),
    next: list.length ? list[state.turn % list.length] : '',
    song: used.includes('{song}') ? await songOf(ownerId, settings.get('profile.lastfm_user')) : '',
  };
}

async function songOf(ownerId, user) {
  const key = user && (await getSecret(ownerId, 'lastfm'));
  if (!key) return '';
  try {
    return await nowPlaying(user, key);
  } catch (error) {
    if (error instanceof UserError) return ''; // the profile matters more than the song
    throw error;
  }
}

/** Brings name, bio and photo in line with the owner's templates. Called every minute. */
export async function updateProfile(connection) {
  const { ownerId } = connection;
  const settings = await loadSettings(ownerId);
  const photos = settings.get('profile.photos');
  const templates = { name: settings.get('profile.name'), bio: settings.get('profile.bio') };
  if (!settings.get('profile.enabled') || !(templates.name || templates.bio || photos.length)) return;
  // The gate keeps the pace even when two runs overlap or the rest of this one fails.
  if (!(await kv.add(gateKey(ownerId), 1, { ttl: settings.get('profile.every_minutes') * 60 }))) return;

  const me = await api.getChat({ chat_id: ownerId });
  const state = (await kv.get(profileKey(ownerId))) ?? { turn: 0, original: {}, ours: {} };
  if (!isOurs(state, 'name', me.first_name)) Object.assign(state.original, { name: me.first_name ?? '', last: me.last_name ?? '' });
  if (!isOurs(state, 'bio', me.bio ?? '')) state.original.bio = me.bio ?? '';
  if (!state.photo || photoOf(me) !== state.photo) state.theirPhoto = photoOf(me);
  const vars = await valuesFor(ownerId, settings, state);
  const { turn } = state;
  state.turn += 1;

  const save = () => kv.set(profileKey(ownerId), state);
  // Saved before every change, so the original is never lost.
  const setText = async (field, right, current, method, params) => {
    const value = templates[field] && render(templates[field], vars, MAX[field]);
    if (!value || value === current || !(await requireRight(connection, right))) return;
    state.ours[field] = [value, ...(state.ours[field] ?? [])].slice(0, OURS);
    await save();
    await api[method]({ business_connection_id: connection.id, ...params(value) });
  };
  const steps = [
    () => setText('name', 'can_edit_name', me.first_name, 'setBusinessAccountName', (value) => ({ first_name: value, last_name: state.original.last })),
    () => setText('bio', 'can_edit_bio', me.bio ?? '', 'setBusinessAccountBio', (value) => ({ bio: value })),
    () => rotatePhoto(connection, state, me, photos, turn),
  ];
  await save();
  for (const step of steps) {
    try {
      await step();
    } catch (error) {
      logError('profile', error);
      const wait = error instanceof BotApiError && error.parameters?.retry_after;
      if (!wait) continue;
      await kv.set(gateKey(ownerId), 1, { ttl: Math.max(wait, settings.get('profile.every_minutes') * 60) });
      break;
    }
  }
  await save();
}

async function rotatePhoto(connection, state, me, photos, turn) {
  if (!photos.length) return;
  const file = photos[turn % photos.length];
  const shown = Boolean(state.photo) && photoOf(me) === state.photo;
  if ((shown && state.file === file) || !(await requireRight(connection, 'can_edit_profile_photo'))) return;
  const target = { business_connection_id: connection.id };
  const photo = await jpeg(file);
  // Only a photo TeleMate set is taken away, so rotating does not fill the album.
  if (shown) await api.removeBusinessAccountProfilePhoto(target);
  state.photo = null;
  await api.setBusinessAccountProfilePhoto({ ...target, photo: { type: 'static', photo } });
  const set = photoOf(await api.getChat({ chat_id: connection.ownerId }));
  // An answer that is not up to date would make the owner's own photo look like ours.
  if (set && set !== photoOf(me) && set !== state.theirPhoto) Object.assign(state, { photo: set, file });
}

/** Switches the feature off and restores what TeleMate changed, except what the owner changed since. */
export async function revertProfile(ownerId) {
  const state = await kv.get(profileKey(ownerId));
  if (!state || !(await activeConnection(ownerId))) throw new UserError(t(state ? 'account_disconnected' : 'profile_nothing'));
  await setSetting({ ownerId }, 'profile.enabled', false);
  const me = await api.getChat({ chat_id: ownerId });
  const { original } = state;
  if (isOurs(state, 'name', me.first_name) && original.name) {
    await callAccount(ownerId, ['can_edit_name'], 'setBusinessAccountName', { first_name: original.name, last_name: original.last });
  }
  if (isOurs(state, 'bio', me.bio ?? '')) await callAccount(ownerId, ['can_edit_bio'], 'setBusinessAccountBio', { bio: original.bio });
  if (state.photo && photoOf(me) === state.photo) await callAccount(ownerId, ['can_edit_profile_photo'], 'removeBusinessAccountProfilePhoto', {});
  await kv.delete(profileKey(ownerId)); // last, so a refused step can be tried again
}
