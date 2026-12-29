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
  // Features that answer people (welcome, away, hours, faq, keywords, forms, orders, bookings)
  // also accept:
  //   tags: ['vip'] to reach only people with one of these tags (/tag)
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

  // Answers with your own AI account when no rule or saved answer fits. Off by default. Store the
  // key with /key in the bot chat, never here. Recent texts of the chat are sent to that service.
  ai: {
    enabled: false,
    replies: 'suggest', // 'suggest' asks you first, 'auto' answers by itself
    provider: 'anthropic', // or 'openai' for any OpenAI-compatible service
    // base_url: 'https://api.openai.com/v1', // address of that service
    // model: 'claude-opus-5-6',              // required for 'openai'
    // tone: 'friendly and short',
    // instructions: 'Never discuss other customers.', // private
    // knowledge: 'We are open Mon-Sat. Cakes cost 500 rupees.', // facts it may use
    daily_limit: 100,
    notice: true, // says that an answer is automatic
  },

  // .ai, .summary, .rewrite, .fixgrammar, .ocr and, with their own keys, .imagine, .stt, .tts, .rmbg.
  // .quote needs the address of a quote-api server you trust.
  ai_tools: { enabled: false, daily_limit: 50 },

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

  // Keeps your name, bio or photo current. Off by default. Send /revert to get your own back.
  // Everyone can see it. {name} {date} {time} {status} {next} {song}
  profile: {
    enabled: false,
    // name: '{name} | {time}',
    // bio: '{status} | {next}',
    // list: ['Baking', 'Reading'], // used one after another as {next}
    every_minutes: 60, // at least 15
    // lastfm_user: 'asha', // for {song}, also needs /key lastfm. Personal use only.
  },

  // /read, /setname, /setbio, /setusername, /setphoto, /gifts, /stars, /story and similar, only for
  // you. Whatever deletes, transfers or spends asks first.
  account: { enabled: false },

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
    // Any text people receive can have formatting. All tags:
    // https://core.telegram.org/bots/api#rich-message-formatting-options
    // text: { html: '<h2>Hi {first_name}!</h2><p>We answer <b>within an hour</b>.</p>' },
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

  // Someone sends one of these: you are told, and the bot stays quiet there until you tap Resume.
  human: { words: ['human', 'talk to a human', 'talk to a person', 'agent'], pause_minutes: 240 },

  // Questions asked one by one. Default: an enquiry in creator mode, a request in business mode.
  forms: {
    // list: [
    //   {
    //     id: 'cake', title: 'Custom cake', words: ['custom cake'], thanks: 'I will send you a price today.',
    //     fields: [
    //       { name: 'name', type: 'text', question: 'What is your name?' },
    //       { name: 'date', type: 'date', question: 'For which day? Such as 28/02/2027' },
    //       { name: 'size', type: 'choice', question: 'Which size?', options: ['1 kg', '2 kg'] },
    //       { name: 'phone', type: 'phone', question: 'Your phone number?', optional: true },
    //     ], // types: text, number, phone, email, date, choice
    //   },
    // ],
  },

  // Your catalogue. People order from it, you answer with one of the statuses in /orders.
  // TeleMate takes no payments. Default: on in business mode only.
  orders: {
    // items: [{ name: 'Cake', price: '₹500', description: 'Chocolate, 1 kg', photo: 'https://example.com/cake.jpg' }],
    words: ['catalogue', 'catalog', 'order', 'price list'],
    statuses: ['accepted', 'ready', 'done', 'declined'],
  },

  // Appointments. Off by default. Uses the hours above unless you give it its own week.
  bookings: {
    // enabled: true,
    // services: [{ name: 'Haircut', minutes: 45, price: '₹300' }],
    // week: 'tue-sat 10:00-13:00, 14:00-18:00',
    words: ['book', 'booking', 'appointment'],
    notice_hours: 1, // how soon a booking may start
    days: 14, // how far ahead
    per_person: 3, // open bookings one person can have
    reminder_hours: 2, // 0 for no reminder
  },

  // The steps you can give people with /stage.
  people: { stages: ['new', 'active', 'waiting', 'closed'] },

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
      //   tags: ['vip'],            // optional, only for people with one of these tags
      //   priority: 0,              // the highest matching rule wins
      //   cooldown: 60,             // seconds before it answers the same person again
      //   hours: { from: '09:00', to: '18:00' }, // optional, in your timezone
      // },
    ],
  },
};
