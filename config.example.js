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

  // What automatic messages are written in: 'auto' follows the person's Telegram language when
  // it is available, 'en' or 'ml' (Malayalam) fixes it. Texts you write yourself stay as they are.
  language: 'auto',

  // Type commands in your chats with this in front, such as .afk or .help.
  command_prefix: '.',

  commands: {
    // Where a result appears: 'edit' replaces your command message, 'delete' removes it and
    // sends the result, 'private' answers only in the bot chat.
    result: 'edit',
    // Other names for commands: { yours: 'existing command' }
    aliases: { away: 'afk' },
    // Your own commands. "reply" works as in keyword rules below.
    custom: [
      // { name: 'upi', reply: { text: 'You can pay to asha@example' } },
    ],
  },

  // Every feature below also accepts:
  //   enabled: true or false
  //   hidden: true to move it under "More features" in the menu
  // Features that answer people (welcome, away, hours, faq, keywords) also accept:
  //   audience: 'everyone', 'strangers' or 'known' (people you marked as known)
  //   schedule: { from: '09:00', to: '18:00' }, in your timezone
  // For one person, open their chat and tap Manage Bot.

  // Commands you type in your chats.
  messaging: { enabled: true },

  // .calc, .weather, .wiki and similar. Default: on, but off in business mode. Lookups send what
  // you type to the service named in the menu. Open-Meteo (.weather) is for non-commercial use.
  // information: { enabled: true, daily_limit: 200 },

  // .dice, .dart and similar. Default: on in personal mode only.
  // games: { enabled: true },

  // .tl. Off by default: the free service (MyMemory) keeps the texts it translates.
  translate: { enabled: false },

  // Remember earlier names and usernames of people for .history, for this many days.
  history: { enabled: false, days: 90 },

  // Copies messages to a chat you choose with /log, which also tests it. Off by default. Tell
  // people when you use it. Photos, videos, voice and round video messages are only mentioned:
  // Telegram does not say which of them were sent to disappear, and those must not be kept.
  log: {
    enabled: false,
    direction: 'both', // or 'incoming'
    media: true, // files, audio, GIFs and stickers; false: text only
    edits: true,
    deletions: true,
    silent: true, // no sound for log messages
    retention_days: 7, // how long TeleMate keeps copies to show edits and deletions
  },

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
    // Default: 'strangers' in personal mode, 'everyone' in the others.
    // audience: 'strangers',
    // text: 'Hi {first_name}! {owner_name} will reply soon.',
  },

  // Asks strangers who they are, then shows you the answer with Allow, Mute and Ignore.
  // Default: on, but off in business mode. People you write to yourself are never asked.
  // filter: { enabled: true, text: 'Who are you, and what is this about?' },

  // Your weekly hours, as {hours} in texts. Outside them people hear once when you are back.
  hours: {
    // week: 'mon-fri 09:00-18:00; sat 10:00-13:00, 14:00-16:00',
    // holidays: '2027-01-26 Republic Day; 2027-08-15 Independence Day',
  },

  // Saved answers (/save) you marked in /faq, shown as buttons when someone sends one of these.
  faq: { words: ['faq', 'help', 'menu'] },

  // Tells you at once when a message contains one of these words, even while replies are paused.
  urgent: { words: ['urgent', 'emergency', 'asap', 'അടിയന്തരം'], cooldown_minutes: 10 },

  // Reminds you once about each chat you have not answered for this many hours.
  reminders: { hours: 3, schedule: { from: '09:00', to: '21:00' } },

  // New people, waiting chats and planned messages, once a day. Nothing to say, no message.
  summary: { time: '20:00' },

  // Sent while you are away. Start with /afk in the bot chat or .afk in a chat, stop with /back.
  away: {
    enabled: true,
    // text: 'Hi {first_name}, {owner_name} is away. {reason} Back: {back_at}',
    cooldown_minutes: 360, // at most one away message per person in this time
    // .afk sleeping, .afk driving, … set their own end time.
    statuses: { sleeping: '8h', driving: '1h', 'in class': '1h' },
  },

  // When you reply yourself, the bot stays quiet in that chat for this long. 0 turns it off.
  owner_pause: { minutes: 30 },

  // Variables for all texts:
  //   {first_name} {owner_name} {business_name} {date} {time} {hours} {back_at} {reason}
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
