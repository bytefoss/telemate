<img src="site/public/logo.svg" alt="" width="96">

# TeleMate

An open-source personal secretary for Telegram.

TeleMate answers your private chats while you are away, sorts out strangers, takes enquiries and bookings, reminds you of people you forgot, and gives you commands inside your own chats. Everyone runs their own copy with their own bot. It runs on [Telegram Serverless](https://core.telegram.org/bots/serverless), so there is no server to rent.

News: [@TelemateUpdates](https://t.me/TelemateUpdates). Questions and ideas: [@TelemateSupport](https://t.me/TelemateSupport).

TeleMate is an unofficial project. It is not affiliated with or endorsed by Telegram.

| Mini App | Bot chat | In a chat |
|---|---|---|
| <img src="site/public/shots/app-home.png" alt="Home page of the Mini App" width="240"> | <img src="site/public/shots/bot-order.png" alt="A new order in the bot chat" width="280"> | <img src="site/public/shots/chat-away.png" alt="A visitor gets an away message" width="280"> |

## What it does

A mode is a set of starting values. Every feature works in every mode, and you can change all of it.

| Feature | Personal | Creator | Business |
|---|---|---|---|
| Away replies | On | On | On |
| Welcome message | Strangers | New chats | New chats |
| Automatic replies to people you know | Off | Off | On |
| Keyword replies and FAQ | On | On | On |
| Stranger filter | On | On | Off |
| Urgent alerts, reminders, daily summary | On | On | On |
| Forms | Hidden | Enquiry | Request |
| Catalogue and orders | Hidden | Hidden | On |
| Bookings | Hidden | Off | Off |
| Commands in chats | On | On | On |
| Information commands | On | On | Off |
| Games | On | Off | Off |
| AI replies, AI commands, translation | Off | Off | Off |
| Message log, name history | Off | Off | Off |
| Automatic profile, account tools | Off | Off | Off |

The [guide](https://telemate.bytefossorg.workers.dev) shows how to set up and use everything, with pictures. [FEATURES.md](FEATURES.md) explains each feature in detail. Your texts can have [headings, lists, tables and pictures](https://telemate.bytefossorg.workers.dev/features/rich-messages), written in a visual editor. Headings, lists, tables and pictures need Telegram Premium; bold, links, quotes and buttons work with every account. Hidden features are off and appear under **More features**. AI replies start as suggestions that you approve.

## Set up

You need [Node.js](https://nodejs.org) 22.15 or newer and a Telegram account. [Telegram Premium is not required](https://core.telegram.org/api/bots/connected-business-bots) to connect a bot.

1. In [@BotFather](https://t.me/BotFather), create a bot. Open its settings, turn on **Secretary Mode** and turn on **Serverless**.
2. Clone this repository, open its folder in a terminal and run:

   ```sh
   npm install
   npm run setup
   ```

   This creates `tgcloud/lib/config.js`, which git ignores.
3. Link the project to your bot. The command asks for the access token from BotFather: your bot, **Serverless**, **CLI Access**. This is not the bot's API token.

   ```sh
   npx tgcloud login
   ```

4. Deploy, then create the database tables. The second command shows what it will do and asks first.

   ```sh
   npm run deploy
   npx tgcloud migrate
   ```

5. Send your bot `/start`. It replies with your Telegram ID. Put that number in `ownerIds` in `tgcloud/lib/config.js` and run `npm run deploy` again.
6. Send `/start` again and choose a mode.
7. In Telegram Settings, look for **Chat Automation** or **Chatbots** (the name and place differ between apps), add your bot, choose its chats and give it permissions.
8. Ask a friend to write to you. In Personal mode someone new gets a welcome message or is asked who they are. To see the away reply, send `/afk lunch 30m` to your bot first. With the stranger filter on, someone new gets it on their third message, after the question and the thank-you.

`npm run deploy` prints the address of the Mini App. To open it from your bot, set that address as the menu button or Mini App of your bot in BotFather.

To update later, run `git pull`, `npm install`, `npm run deploy` and `npx tgcloud migrate`.

### Permissions

TeleMate checks a permission right before it is needed. When one is missing it skips the action and tells you.

| Permission in Telegram | Used for |
|---|---|
| Reply to messages | All replies and commands. Without it TeleMate only listens |
| Delete messages | `.del`, `.purge`, `.sdm`, and removing your command messages |
| Mark messages as read | `.read` |
| Edit name, bio, photo, username | Automatic profile, `/setname`, `/setbio`, `/setphoto`, `/setusername` |
| Gifts and Stars | `/gifts`, `/stars` |
| Stories | `/story`, `/editstory`, `/stories` |

Give only what you use.

## Change it

The first of these that has a value wins, and TeleMate shows where each value comes from:

1. Settings for one person (open the chat, tap **Manage Bot**)
2. The bot chat (`/settings`, `/features`) or the Mini App
3. `tgcloud/lib/config.js`
4. The mode
5. The built-in default

[config.example.js](config.example.js) is the full reference for the config file. Every option has a comment. Run `npm run check` to find mistakes. `/mode save <name>` keeps your settings as a mode of your own, and `/export` gives you a file to share or back up.

These can't be turned off: owner checks, permission checks, Telegram's 24-hour rule, loop protection, confirmation before something is transferred or spent or deleted in bulk, and the rule never to save disappearing media.

## Commands

In your chats, commands start with `.` (you can change this). In the private bot chat they start with `/`. `/help` lists what is on, and `/help afk` shows an example.

**The other person may briefly see a command** before it is edited or removed. To avoid that, run it from the bot chat with the person's username: `/sdm @asha 10m The code is 42`.

| Group | Commands |
|---|---|
| Availability | `afk` `back` `pause` `resume` |
| People | `approve` `tapprove` `disapprove` `mute` `ignore` `tag` `memo` `stage` `id` `whois` `history` |
| Saved answers and rules | `save` `get` `notes` `delnote` `filter` `filters` `stop` |
| Messages | `schedule` `followup` `sdm` `poll` `button` `location` `read` |
| Only in a chat | `del` `purge` `purgeme` `sed` `json` |
| Work | `form` `catalogue` `book` |
| Information | `calc` `cur` `weather` `time` `cal` `define` `wiki` `movie` `anime` `github` `app` `ifsc` `short` `unshort` `qr` `color` `hash` `base64` |
| Translation | `tl` |
| AI and media | `ai` `summary` `rewrite` `fixgrammar` `imagine` `stt` `tts` `ocr` `rmbg` `quote` |
| Games | `dice` `dart` `basketball` `football` `bowling` `slot` |
| Only in the bot chat | `start` `status` `settings` `mode` `features` `rules` `faq` `hours` `people` `orders` `bookings` `forms` `log` `stats` `export` `key` `privacy` `cancel` |
| Your account, bot chat only | `setname` `setbio` `setusername` `setphoto` `delphoto` `stars` `gifts` `story` `editstory` `stories` `profilephoto` |
| Help and undo | `help` `revert` (stops the automatic profile and restores yours) |

### Service keys

Some commands need a key of your own: `movie` (OMDb), `imagine` and `stt` (OpenAI), `tts` (ElevenLabs), `rmbg` (Photoroom), `{song}` in the automatic profile (Last.fm), and the AI features (Anthropic, OpenAI or a compatible service). Send `/key omdb yourkey` to your bot. These commands stay hidden until their key is there. `quote` needs the address of a quote-api server you trust.

Some services limit how you may use them. Open-Meteo (`weather`) is for non-commercial use, and Last.fm allows personal, non-commercial use with a Pro account. Read the terms of a service before you use it for a business.

## Privacy

Your data stays in your own bot. [PRIVACY.md](PRIVACY.md) lists what is stored, for how long, and which service receives what. **If you turn on the message log or AI replies, tell the people you write with.**

Telegram Serverless documents no storage for secrets. Service keys are therefore kept in your bot's database, where anyone with your CLI access token can read them. TeleMate deletes the message with the key, and never shows, logs or exports it. Use keys with a spending limit.

## Limits

- Telegram lets a bot write only to people who wrote in the last 24 hours. If a planned message is too late, TeleMate gives you the text to send yourself.
- It works in private chats only, not in groups or channels.
- Telegram doesn't tell bots who is in your contacts, so everyone is a stranger until you mark them as known. People you write to yourself are not asked who they are.
- Telegram doesn't say which photos, videos and voice messages were sent to disappear. The message log therefore only mentions them.
- Scheduled work runs once a minute and may be a little late.
- Files over 20 MB can't be processed, because bots can't download them.
- Stories must be exactly 1080x1920 (photo) or 720x1280 (H.265 video). Send them as a file.
- Texts to other people exist in English and Malayalam. Menus are in English.
- The automatic profile shows songs from Last.fm. There is no direct connection to Spotify.

## Troubleshooting

| Problem | Try |
|---|---|
| The bot shows your ID and does nothing else | Your ID is not in `ownerIds`, or you did not deploy after adding it |
| No automatic replies | `/status` shows the connection, pauses and config mistakes. TeleMate also stays quiet for 30 minutes after you write yourself |
| Someone you know gets no replies | That is the default outside Business mode. Change **Reply to people you know** |
| "does not have permission" | Open the bot in Telegram Settings and allow it |
| Errors about missing tables | Run `npx tgcloud migrate` |
| The bot receives nothing | `npx tgcloud webhook` shows a mismatch, `npx tgcloud webhook sync` repairs it |
| The Mini App is old or missing | Use `npm run deploy`. A plain `npx tgcloud push` does not build it |
| Planned messages don't arrive | `npx tgcloud tasks` should list the schedule `tick`. Only a full deploy creates it |

Still stuck? Ask in [@TelemateSupport](https://t.me/TelemateSupport). Never post tokens, keys or your `config.js` there.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). It explains how to add a feature, command, mode, language or AI provider. Report security problems as described in [SECURITY.md](SECURITY.md).

Some commands are inspired by the feature list of CatUserbot. TeleMate contains none of its code.

[MIT licence](LICENSE)
