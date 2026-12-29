import { api, db, kv } from 'sdk';
import { and, desc, eq, gt } from 'sdk/db';
import { chats } from '../../schema.js';
import { accountWith, callAccount, describeGift, giftRights, stars } from '../core/account.js';
import { getChat } from '../core/chats.js';
import { confirm } from '../core/confirm.js';
import { UserError } from '../core/errors.js';
import { now } from '../core/time.js';
import { t } from '../locales/index.js';
import { loadSettings } from '../settings/index.js';

const SECONDS = 600;
const button = (text, data) => ({ text, callback_data: `acct:${data}` });
const page = (text, rows) => ({ text, reply_markup: { inline_keyboard: rows } });

// --- gifts --------------------------------------------------------------------------
// IDs of gifts have no documented length and may not fit a button, so buttons name a
// position in the list that is kept here for a while.
const listKey = (ownerId) => `gifts:${ownerId}`;

export async function giftsPage(ownerId, offset = '') {
  const { total_count: count, gifts, next_offset: next } = await callAccount(
    ownerId, ['can_view_gifts_and_stars'], 'getBusinessAccountGifts', { offset, limit: 20 },
  );
  const token = Math.random().toString(36).slice(2, 10);
  const list = gifts.filter((gift) => gift.owned_gift_id && !gift.was_refunded).map(describeGift);
  await kv.set(listKey(ownerId), { token, list, next }, { ttl: SECONDS });
  return page(t(count ? 'gifts' : 'gifts_none', { count }), [
    ...list.map((gift, i) => [button(gift.name.slice(0, 60), `gift:${token}:${i}`)]),
    ...(next ? [[button(t('button_more'), `more:${token}`)]] : []),
    [button(t('button_gift_settings'), 'settings')],
  ]);
}

function giftPage(gift, ref) {
  const rows = [
    gift.convert != null && [button(t('button_convert', { stars: stars(gift.convert) }), `convert:${ref}`)],
    gift.upgrade != null && [button(t('button_upgrade', { stars: stars(gift.upgrade) }), `upgrade:${ref}`)],
    gift.give != null && [button(t('button_give'), `give:${ref}`)],
  ].filter(Boolean);
  return page(rows.length ? gift.name : `${gift.name}\n\n${t('gift_nothing')}`, [...rows, [button(t('button_back'), 'gifts')]]);
}

const giftSteps = {
  gift: (ownerId, gift, ref) => giftPage(gift, ref),
  async convert(ownerId, gift) {
    if (gift.convert == null) return null;
    await accountWith(ownerId, ['can_convert_gifts_to_stars']);
    const amount = stars(gift.convert);
    return confirm(ownerId, { text: t('ask_convert', { gift: gift.name, stars: amount }), yes: t('button_convert', { stars: amount }), action: 'convertGift', data: { gift } });
  },
  async upgrade(ownerId, gift) {
    if (gift.upgrade == null) return null;
    await accountWith(ownerId, giftRights(gift.upgrade));
    const cost = stars(gift.upgrade);
    return confirm(ownerId, { text: t('ask_upgrade', { gift: gift.name, stars: cost }), yes: t('button_upgrade', { stars: cost }), action: 'upgradeGift', data: { gift } });
  },
  async give(ownerId, gift, ref, chatRowId) {
    if (gift.give == null) return null;
    const { id } = await accountWith(ownerId, giftRights(gift.give));
    if (!chatRowId) {
      // Telegram only allows chats that were active in the last 24 hours.
      const people = await db.select().from(chats).where(and(eq(chats.connectionId, id), gt(chats.lastInAt, now() - 86400)))
        .orderBy(desc(chats.lastInAt)).limit(20).all();
      return page(t(people.length ? 'give_who' : 'give_nobody', { gift: gift.name }), [
        ...people.map((chat) => [button(chat.name.slice(0, 60), `give:${ref}:${chat.id}`)]), [button(t('button_back'), 'gifts')],
      ]);
    }
    const chat = await getChat(Number(chatRowId));
    if (chat?.connectionId !== id) return null;
    const who = chat.username ? `${chat.name} (@${chat.username})` : chat.name;
    return confirm(ownerId, {
      text: t('ask_give', { gift: gift.name, name: who, stars: stars(gift.give) }), yes: t('button_give_to', { name: chat.name.slice(0, 40) }),
      action: 'giveGift', data: { gift, chatRowId: chat.id },
    });
  },
};

// --- gift settings ----------------------------------------------------------------------
const TYPES = ['unlimited_gifts', 'limited_gifts', 'unique_gifts', 'premium_subscription', 'gifts_from_channels'];
const OPTIONS = [...TYPES, 'show_gift_button'];
const draftKey = (ownerId) => `giftset:${ownerId}`;

async function giftSettingsPage(ownerId, draft) {
  await kv.set(draftKey(ownerId), draft, { ttl: SECONDS });
  return page(t('gift_settings'), [
    ...OPTIONS.map((name, i) => [button(`${draft[name] ? '✅' : '⬜'} ${t(`gift.${name}`)}`, `set:${i}`)]),
    [button(t('button_save'), 'save')], [button(t('button_back'), 'gifts')],
  ]);
}

const steps = {
  gifts: (ownerId) => giftsPage(ownerId),
  async settings(ownerId) {
    await accountWith(ownerId, ['can_change_gift_settings']);
    const { accepted_gift_types: now } = await api.getChat({ chat_id: ownerId });
    // Telegram does not tell whether the gift button is shown, and the page says so.
    return giftSettingsPage(ownerId, { ...Object.fromEntries(TYPES.map((name) => [name, now?.[name] ?? true])), show_gift_button: true });
  },
  async set(ownerId, index) {
    const draft = await kv.get(draftKey(ownerId));
    const name = OPTIONS[Number(index)];
    return draft && name ? giftSettingsPage(ownerId, { ...draft, [name]: !draft[name] }) : { text: t('ask_expired') };
  },
  async save(ownerId) {
    const draft = await kv.get(draftKey(ownerId));
    if (!draft) return { text: t('ask_expired') };
    const { show_gift_button, ...accepted_gift_types } = draft;
    await callAccount(ownerId, ['can_change_gift_settings'], 'setBusinessAccountGiftSettings', { show_gift_button, accepted_gift_types });
    return page(t('gift_settings_saved'), [[button(t('button_back'), 'gifts')]]);
  },
  async story(ownerId, id) {
    await accountWith(ownerId, ['can_manage_stories']);
    return confirm(ownerId, { text: t('ask_delete_story', { id }), yes: t('button_delete_story'), action: 'deleteStory', data: { id: Number(id) } });
  },
};

export const storyButton = ({ id, caption }) => [button(`${id} ${caption}`.trim(), `story:${id}`)];

/** A button of the pages above. */
export async function onAccountPress(ownerId, data) {
  const [step, token, index, chatRowId] = data.split(':');
  try {
    if (!(await loadSettings(ownerId)).get('account.enabled')) return { text: t('account_off') };
    if (Object.hasOwn(steps, step)) return await steps[step](ownerId, token);
    const saved = await kv.get(listKey(ownerId));
    if (saved?.token !== token) return { text: t('ask_expired') };
    if (step === 'more') return await giftsPage(ownerId, saved.next);
    const gift = saved.list[Number(index)];
    return gift && Object.hasOwn(giftSteps, step) ? await giftSteps[step](ownerId, gift, `${token}:${index}`, chatRowId) : null;
  } catch (error) {
    if (error instanceof UserError) return { text: error.message };
    throw error;
  }
}
