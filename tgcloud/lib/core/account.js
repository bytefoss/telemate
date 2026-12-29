import { api, BotApiError, InputFile, kv } from 'sdk';
import { t } from '../locales/index.js';
import { loadSettings } from '../settings/index.js';
import { getChat } from './chats.js';
import { activeConnection } from './connections.js';
import { UserError } from './errors.js';
import { now } from './time.js';

const MAX_FILE = 20 * 2 ** 20; // the most a bot can download
const STORIES_KEPT = 50;

/** The owner's connection, when it has all these rights. Empty entries are skipped. */
export async function accountWith(ownerId, rights) {
  const connection = await activeConnection(ownerId);
  if (!connection) throw new UserError(t('account_disconnected'));
  const missing = rights.find((right) => right && !connection.rights[right]);
  if (missing) throw new UserError(t('account_right', { right: t(`right.${missing}`) }));
  return connection;
}

/** Calls a Bot API method for the owner's account. A refusal becomes a message for the owner. */
export async function callAccount(ownerId, rights, method, params) {
  const { id } = await accountWith(ownerId, rights);
  try {
    return await api[method]({ business_connection_id: id, ...params });
  } catch (error) {
    // After a server error nobody knows whether it happened, so that is not reported as refused.
    if (error instanceof BotApiError && error.code < 500) throw new UserError(t('account_refused', { reason: error.description }));
    throw error;
  }
}

/** A photo the owner sent to the bot themselves. Forwarded ones are refused, to not copy other people. */
export function ownPhoto(ownerId, replied) {
  const own = replied?.photo && replied.from?.id === ownerId && !replied.forward_origin;
  if (!own) throw new UserError(t('photo_own'));
  return replied.photo.at(-1).file_id;
}
export const jpeg = async (file) => new InputFile(await api.getFileContent(file), 'photo.jpg', { type: 'image/jpeg' });

// --- gifts --------------------------------------------------------------------------
export const stars = (count) => (count ? t(count === 1 ? 'one_star' : 'stars', { count }) : t('free'));

/** Only what the buttons need, because the list is kept while the owner looks at it. */
export function describeGift({ type, owned_gift_id: id, gift, ...owned }) {
  if (type === 'unique') {
    const free = !owned.next_transfer_date || owned.next_transfer_date <= now();
    return { id, name: `${gift.base_name} #${gift.number}`, give: owned.can_be_transferred && free ? owned.transfer_star_count ?? 0 : null };
  }
  const upgrade = owned.prepaid_upgrade_star_count ? 0 : gift.upgrade_star_count ?? null;
  const from = owned.sender_user && t('gift_from', { name: owned.sender_user.first_name });
  return {
    id, name: [gift.sticker?.emoji ?? '🎁', stars(gift.star_count), from].filter(Boolean).join(' '),
    convert: owned.convert_star_count ?? null, upgrade: owned.can_be_upgraded ? upgrade : null,
  };
}

// --- stories -------------------------------------------------------------------------
const storiesKey = (ownerId) => `stories:${ownerId}`;
/** Stories TeleMate posted, newest first. Telegram has no method that lists them. */
export const postedStories = async (ownerId) => (await kv.get(storiesKey(ownerId))) ?? [];

/** The replied photo or video, when Telegram takes it as a story. */
export function storyMedia(replied) {
  const { photo, video, document } = replied ?? {};
  const mime = document?.mime_type ?? '';
  const file = photo?.at(-1) ?? video ?? document;
  const type = photo || mime.startsWith('image/') ? 'photo' : video || mime.startsWith('video/') ? 'video' : null;
  if (!type) throw new UserError(t('story_media'));
  // Telegram shrinks what is sent as a photo or video. The size of a file is not known here.
  const [width, height] = type === 'photo' ? [1080, 1920] : [720, 1280];
  if (!document && (file.width !== width || file.height !== height)) throw new UserError(t('story_size', { width, height }));
  if (file.file_size > (type === 'photo' ? 10 * 2 ** 20 : MAX_FILE)) throw new UserError(t('story_too_large'));
  if (file.duration > 60) throw new UserError(t('story_too_long'));
  return { type, file: file.file_id };
}

async function storyContent({ type, file }) {
  const name = type === 'photo' ? ['story.jpg', 'image/jpeg'] : ['story.mp4', 'video/mp4'];
  return { type, [type]: new InputFile(await api.getFileContent(file), name[0], { type: name[1] }) };
}

// --- what happens after a confirmation --------------------------------------------------
const STORIES = ['can_manage_stories'];
const actions = {
  async setUsername(ownerId, { username }) {
    await callAccount(ownerId, ['can_edit_username'], 'setBusinessAccountUsername', { username });
    return t(username ? 'username_set' : 'username_removed', { username });
  },
  async clearBio(ownerId) {
    await callAccount(ownerId, ['can_edit_bio'], 'setBusinessAccountBio', { bio: '' });
    return t('bio_removed');
  },
  async removePhoto(ownerId) {
    await callAccount(ownerId, ['can_edit_profile_photo'], 'removeBusinessAccountProfilePhoto', {});
    return t('photo_removed');
  },
  async moveStars(ownerId, { count }) {
    await callAccount(ownerId, ['can_transfer_stars'], 'transferBusinessAccountStars', { star_count: count });
    return t('stars_moved', { stars: stars(count) });
  },
  async convertGift(ownerId, { gift }) {
    await callAccount(ownerId, ['can_convert_gifts_to_stars'], 'convertGiftToStars', { owned_gift_id: gift.id });
    return t('gift_converted', { gift: gift.name, stars: stars(gift.convert) });
  },
  async upgradeGift(ownerId, { gift }) {
    await callAccount(ownerId, giftRights(gift.upgrade), 'upgradeGift', { owned_gift_id: gift.id, star_count: gift.upgrade });
    return t('gift_upgraded', { gift: gift.name });
  },
  async giveGift(ownerId, { gift, chatRowId }) {
    const { id } = await accountWith(ownerId, []);
    const chat = await getChat(chatRowId);
    if (chat?.connectionId !== id) throw new UserError(t('no_entry'));
    await callAccount(ownerId, giftRights(gift.give), 'transferGift', {
      owned_gift_id: gift.id, new_owner_chat_id: chat.chatId, ...(gift.give && { star_count: gift.give }),
    });
    return t('gift_given', { gift: gift.name, name: chat.name });
  },
  // shortcut: the file is fetched and uploaded while the button waits, move it to a task if
  // large videos turn out to exceed the undocumented time limit of a handler.
  async postStory(ownerId, { media, hours, caption }) {
    await accountWith(ownerId, STORIES);
    const params = { content: await storyContent(media), active_period: hours * 3600, ...(caption && { caption }) };
    const { id } = await callAccount(ownerId, STORIES, 'postStory', params);
    const entry = { id, caption: caption.slice(0, 40), postedAt: now() };
    await kv.set(storiesKey(ownerId), [entry, ...(await postedStories(ownerId))].slice(0, STORIES_KEPT));
    return t('story_posted', { id });
  },
  async editStory(ownerId, { id, media, caption }) {
    await accountWith(ownerId, STORIES);
    await callAccount(ownerId, STORIES, 'editStory', { story_id: id, content: await storyContent(media), ...(caption && { caption }) });
    return t('story_changed', { id });
  },
  async deleteStory(ownerId, { id }) {
    await callAccount(ownerId, STORIES, 'deleteStory', { story_id: id });
    await kv.set(storiesKey(ownerId), (await postedStories(ownerId)).filter((story) => story.id !== id));
    return t('story_deleted', { id });
  },
};
/** Paying needs one more right than doing it for free. */
export const giftRights = (cost) => ['can_transfer_and_upgrade_gifts', cost && 'can_transfer_stars'];

/** Account tools may have been switched off since the question was asked. */
const whileEnabled = (run) => async (ownerId, data) => {
  if (!(await loadSettings(ownerId)).get('account.enabled')) throw new UserError(t('account_off'));
  return run(ownerId, data);
};
export const accountActions = Object.fromEntries(Object.entries(actions).map(([name, run]) => [name, whileEnabled(run)]));
