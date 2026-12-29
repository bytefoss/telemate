import { callAccount, accountWith, jpeg, ownPhoto, postedStories, stars, storyMedia } from '../core/account.js';
import { confirm } from '../core/confirm.js';
import { recentMessages } from '../core/messages.js';
import { revertProfile } from '../core/profile.js';
import { t } from '../locales/index.js';
import { loadSettings, resetSetting, setSetting } from '../settings/index.js';
import { giftsPage, storyButton } from '../ui/account.js';

const LATEST = Number.MAX_SAFE_INTEGER;
const STORY_HOURS = [6, 12, 24, 48];
const MAX_STARS = 10000; // per transfer, set by Telegram
const MAX_PHOTOS = 20;

const read = {
  name: 'read', quiet: true, target: 'required',
  async run({ ownerId, chat, where, replied }) {
    const theirs = replied && replied.from?.id !== ownerId ? replied.message_id : null;
    const [id = null] = theirs ? [theirs] : await recentMessages(chat, { before: LATEST, mine: false, limit: 1 });
    if (id === null) return { error: t('nothing_to_read') };
    await callAccount(ownerId, ['can_read_messages'], 'readBusinessMessage', { chat_id: chat.chatId, message_id: id });
    return where === 'bot' ? { text: t('marked_read', { name: chat.name }) } : {};
  },
};

// The rest works only in the bot chat, where nobody else sees it.
const setname = {
  name: 'setname', where: 'bot',
  async run({ ownerId, args, usage }) {
    const [first, last = ''] = args.split('|').map((part) => part.trim());
    if (!first || first.length > 64 || last.length > 64) return { error: usage };
    await callAccount(ownerId, ['can_edit_name'], 'setBusinessAccountName', { first_name: first, last_name: last });
    return { text: t('name_set', { name: `${first} ${last}`.trim() }) };
  },
};
const setbio = {
  name: 'setbio', where: 'bot',
  async run({ ownerId, args, usage }) {
    if (!args || args.length > 140) return { error: usage };
    if (args.toLowerCase() === 'off') return confirm(ownerId, { text: t('ask_clear_bio'), yes: t('button_remove'), action: 'clearBio' });
    await callAccount(ownerId, ['can_edit_bio'], 'setBusinessAccountBio', { bio: args });
    return { text: t('bio_set') };
  },
};
const setusername = {
  name: 'setusername', where: 'bot',
  async run({ ownerId, args, usage }) {
    const off = args.toLowerCase() === 'off';
    const [, username = ''] = off ? [] : /^@?([a-z]\w{3,31})$/i.exec(args) ?? [];
    if (!off && !username) return { error: usage };
    await accountWith(ownerId, ['can_edit_username']);
    const text = t(off ? 'ask_remove_username' : 'ask_username', { username });
    return confirm(ownerId, { text, yes: off ? t('button_remove') : t('button_change_to', { username }), action: 'setUsername', data: { username } });
  },
};
const setphoto = {
  name: 'setphoto', where: 'bot', slow: true,
  async run({ ownerId, replied }) {
    const file = ownPhoto(ownerId, replied);
    await accountWith(ownerId, ['can_edit_profile_photo']);
    await callAccount(ownerId, ['can_edit_profile_photo'], 'setBusinessAccountProfilePhoto', { photo: { type: 'static', photo: await jpeg(file) } });
    return { text: t('photo_set') };
  },
};
const delphoto = {
  name: 'delphoto', where: 'bot',
  async run({ ownerId }) {
    await accountWith(ownerId, ['can_edit_profile_photo']);
    return confirm(ownerId, { text: t('ask_remove_photo'), yes: t('button_remove'), action: 'removePhoto' });
  },
};

const starsCommand = {
  name: 'stars', where: 'bot',
  async run({ ownerId, args, usage }) {
    const { amount } = await callAccount(ownerId, ['can_view_gifts_and_stars'], 'getBusinessAccountStarBalance', {});
    if (!args) return { text: t('stars_balance', { stars: t('stars', { count: amount }) }) };
    const count = /^\d{1,5}$/.test(args) ? Number(args) : 0;
    if (!count || count > MAX_STARS) return { error: usage };
    if (count > amount) return { error: t('stars_too_many', { stars: t('stars', { count: amount }) }) };
    await accountWith(ownerId, ['can_transfer_stars']);
    return confirm(ownerId, { text: t('ask_stars', { stars: stars(count), balance: amount }), yes: t('button_move', { stars: stars(count) }), action: 'moveStars', data: { count } });
  },
};
const gifts = { name: 'gifts', where: 'bot', run: ({ ownerId }) => giftsPage(ownerId) };

const story = {
  name: 'story', where: 'bot',
  async run({ ownerId, args, replied, usage }) {
    const [, given, rest] = /^(\d+)h(?:\s+([\s\S]*))?$/i.exec(args) ?? [];
    const hours = given ? Number(given) : 24;
    const caption = (given ? rest ?? '' : args).trim();
    if (!STORY_HOURS.includes(hours) || caption.length > 2048) return { error: usage };
    const media = storyMedia(replied);
    await accountWith(ownerId, ['can_manage_stories']);
    return confirm(ownerId, {
      text: t('ask_story', { type: t(`story.${media.type}`), hours, caption: caption.slice(0, 1000) || t('not_set') }),
      yes: t('button_post_story'), action: 'postStory', data: { media, hours, caption },
    });
  },
};
const editstory = {
  name: 'editstory', where: 'bot',
  async run({ ownerId, args, replied, usage }) {
    const [, id, caption = ''] = /^(\d{1,15})(?:\s+([\s\S]*))?$/.exec(args) ?? [];
    if (!id || caption.length > 2048) return { error: usage };
    const media = storyMedia(replied);
    await accountWith(ownerId, ['can_manage_stories']);
    return confirm(ownerId, {
      text: t('ask_edit_story', { id, type: t(`story.${media.type}`), caption: caption.slice(0, 1000) || t('not_set') }),
      yes: t('button_change_story'), action: 'editStory', data: { id: Number(id), media, caption },
    });
  },
};
const stories = {
  name: 'stories', where: 'bot',
  async run({ ownerId }) {
    const list = await postedStories(ownerId);
    return list.length ? { text: t('stories'), reply_markup: { inline_keyboard: list.slice(0, 20).map(storyButton) } } : { text: t('stories_none') };
  },
};

// --- automatic profile ----------------------------------------------------------------
const profilephoto = {
  name: 'profilephoto', where: 'bot',
  async run({ ownerId, args, replied }) {
    if (args.toLowerCase() === 'off') {
      await resetSetting({ ownerId }, 'profile.photos');
      return { text: t('photos_cleared') };
    }
    const file = ownPhoto(ownerId, replied);
    const photos = (await loadSettings(ownerId)).get('profile.photos');
    if (photos.length >= MAX_PHOTOS) return { error: t('photos_full', { count: MAX_PHOTOS }) };
    await setSetting({ ownerId }, 'profile.photos', [...photos, file]);
    return { text: t('photos_added', { count: photos.length + 1 }) };
  },
};
export const revert = {
  name: 'revert', quiet: true,
  async run({ ownerId }) {
    await revertProfile(ownerId);
    return { text: t('profile_reverted') };
  },
};

export const accountCommands = [read, setname, setbio, setusername, setphoto, delphoto, starsCommand, gifts, story, editstory, stories, profilephoto, revert];
