// TeleMate configuration.
//
//   1. Run `npm run setup`. It copies this file to tgcloud/lib/config.js, which git ignores.
//   2. Edit that copy, then run `npm run check` to find mistakes.
//
// Everything except ownerIds is optional. Remove a line to use its default. Settings you
// change from Telegram win over this file. Never put tokens or API keys here.

export const config = {
  // Your numeric Telegram user ID. Only these people can connect or control the bot.
  // Leave it empty, deploy and send your bot /start: it will tell you your ID.
  ownerIds: [],

  // 'personal', 'creator' or 'business'. Presets some of the settings below.
  mode: 'personal',

  // Used for {owner_name} and {business_name}. owner_name defaults to your Telegram name.
  // owner_name: 'Asha',
  // business_name: 'Asha Bakes',

  timezone: 'Asia/Kolkata',

  // Your messages that start with this followed by a letter count as commands, so they
  // do not pause the bot. Commands themselves arrive in a later milestone.
  command_prefix: '.',

  auto_reply: {
    enabled: true,
    // Send welcome and keyword replies to people you marked as known? Away messages
    // always reach them. Default: false, or true in business mode.
    // known: false,
    // A safety limit per chat (1-60) that stops two bots from answering each other forever.
    max_per_hour: 20,
  },

  // Sent once, when someone writes to you for the first time since TeleMate was connected.
  welcome: {
    enabled: true,
    // 'strangers' or 'new_chats' (also people you marked as known).
    // audience: 'strangers',
    // text: 'Hi {first_name}! {owner_name} will reply soon.',
  },

  // Sent while you are away. Start with /away in the bot chat and stop with /back.
  away: {
    enabled: true,
    // text: 'Hi {first_name}, {owner_name} is away. {reason} Back: {back_at}',
    cooldown_minutes: 360, // at most one away message per person in this time
  },

  // When you reply yourself, the bot stays quiet in that chat for this long. 0 turns it off.
  owner_pause: { minutes: 30 },

  // Variables for all texts:
  //   {first_name} {owner_name} {business_name} {date} {time} {back_at} {reason}
  keywords: {
    enabled: true,
    rules: [
      // {
      //   id: 'price',              // optional, keeps its cooldown when you reorder rules
      //   match: 'contains',        // exact, contains, starts_with or regex
      //   words: ['price', 'cost'], // any of these; upper and lower case are the same
      //   reply: {
      //     text: 'Hi {first_name}, our price list:',
      //     buttons: [[{ text: 'Open', url: 'https://example.com/prices' }]],
      //     // media: { type: 'photo', file: 'https://example.com/prices.jpg' },
      //     //   type: photo, video, animation, audio, voice, document
      //     //   file: a public URL or a Telegram file_id
      //   },
      //   priority: 0,              // the highest matching rule wins
      //   cooldown: 60,             // seconds before it answers the same person again
      //   hours: { from: '09:00', to: '18:00' }, // optional, in your timezone
      // },
    ],
  },
};
