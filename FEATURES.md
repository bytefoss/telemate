# TeleMate features

What each feature does, how to use it, and what to watch out for. For installation see the [README](README.md), for stored data see [PRIVACY.md](PRIVACY.md), and for every option of the config file see [config.example.js](config.example.js).

- [How TeleMate decides](#how-telemate-decides)
- [Answering people](#answering-people)
- [Business tools](#business-tools)
- [Keeping you informed](#keeping-you-informed)
- [People](#people)
- [Commands in your chats](#commands-in-your-chats)
- [AI](#ai)
- [Message log](#message-log)
- [Your own account](#your-own-account)
- [Modes, settings and data](#modes-settings-and-data)

## All features and their starting values

"Hidden" means off, and shown under **More features**. You can change every value in every mode.

| Feature | Personal | Creator | Business |
|---|---|---|---|
| [Away messages](#away-messages) | On | On | On |
| [Welcome message](#welcome-message) | Strangers | Everyone new | Everyone new |
| [Stranger filter](#stranger-filter) | On | On | Off |
| [Keyword replies](#keyword-replies) | On | On | On |
| [FAQ](#saved-answers-and-faq) | On | On | On |
| [Opening hours](#opening-hours) | On | On | On |
| [Talk to a human](#talk-to-a-human) | On | On | On |
| [Forms](#forms) | Hidden | On | On |
| [Catalogue and orders](#catalogue-and-orders) | Hidden | Hidden | On |
| [Bookings](#bookings) | Hidden | Off | Off |
| [Urgent alerts](#urgent-alerts) | On | On | On |
| [Reminders](#reminders) | On | On | On |
| [Daily summary](#daily-summary) | On | On | On |
| [Statistics](#statistics) | On | On | On |
| [People records](#people-records) | On | On | On |
| [Name history](#name-history) | Off | Off | Off |
| [Commands in chats](#commands-in-your-chats) | On | On | On |
| [Information commands](#information-commands) | On | On | Off |
| [Games](#games) | On | Off | Off |
| [Translation](#translation) | Off | Off | Off |
| [AI replies](#ai-replies) | Off | Off | Off |
| [AI commands](#ai-commands) | Off | Off | Off |
| [Message log](#message-log) | Off | Off | Off |
| [Automatic profile](#automatic-profile) | Off | Off | Off |
| [Account tools](#account-tools) | Off | Off | Off |

Some features are on but do nothing until you fill them in: keyword replies need a rule, the FAQ needs a saved answer, opening hours need your weekly hours, and the catalogue needs an item.

## How TeleMate decides

**One message gets at most one automatic reply.** TeleMate goes through this list and sends the first answer it finds:

1. Talk to a human, or the thank-you message of the stranger filter
2. The next question of a form or order that is already open
3. Keyword replies
4. Forms, then catalogue, then bookings
5. FAQ
6. Stranger filter
7. Away message
8. Opening hours
9. Welcome message

AI replies are prepared separately, a few seconds later, when nothing in steps 1 to 6 answered. An away, closed or welcome message can therefore come first and an AI answer after it.

**Strangers and people you know.** Telegram doesn't tell bots who is in your contacts. Everyone is a stranger until you mark them as known in their [panel](#the-panel-for-one-person).

- People you know always get away messages, opening hours, forms, catalogue and bookings.
- They get keyword replies, the FAQ, AI replies and the welcome message only when **Reply to people you know** is on. That is the default in Business mode only.
- They are never asked who they are.

Writing to someone yourself doesn't mark them as known, but they won't be asked who they are.

**When TeleMate stays quiet:**

- For 30 minutes in a chat after you write there yourself. You can change the time, and 0 turns it off.
- While you paused it with `/pause`, or one chat with `.pause`.
- For people you muted or ignored.
- After 20 automatic replies in one chat within an hour. This stops two bots from answering each other forever.
- For other bots, automatic messages and Telegram's own notices.

**The 24-hour rule.** Telegram lets a bot write only to people who wrote in the last 24 hours. If a planned message comes too late, you get the text to send yourself.

**Limits for each feature.** Features that answer people can be limited to strangers or known people, to people with certain tags, and to certain hours of the day. The stranger filter only has the hours.

## Answering people

### Away messages

Tells people you are away, why, and when you will be back.

| Send | What happens |
|---|---|
| `/afk` | Away until you send `/back`. The bot also offers your quick statuses as buttons |
| `/afk lunch 30m` | Away for 30 minutes with the reason "lunch" |
| `/afk driving until 18:00` | Away until 18:00 |
| `/afk sleeping` | A quick status with its own time, here 8 hours |
| `/back` | Ends it |

`.afk` in a chat does the same, and also turns your command into a message that this person can read. Each person hears that you are away at most once in 6 hours. Your quick statuses, the text and that time can be changed.

In Personal and Creator mode, a stranger is first asked who they are. They get the away message on a later message.

### Welcome message

Greets people who write for the first time since you connected TeleMate. In Personal mode only strangers get it. When the stranger filter is on, greeting and question arrive as one message.

### Stranger filter

Asks strangers who they are and why they write. You get their answer with three buttons:

- **Allow**: they won't be asked again.
- **Never auto-reply**: no automatic replies, but you still get alerts and reminders.
- **Ignore completely**: no replies, alerts or reminders. Telegram itself does not block them.

The filter doesn't hold messages back. You see all of them in Telegram as usual.

| Command | What it does |
|---|---|
| `approve` | Allows this person |
| `tapprove 2h` | Allows them for a while |
| `disapprove` | Asks them again when they next write |
| `mute`, `mute off` | Stops or restarts automatic replies here |
| `ignore`, `ignore off` | Ignores this person, or ends that |

### Keyword replies

Answers a message that matches one of your rules. Make rules with `/rules`, in the Mini App or in the config file. A rule has:

- **Words** and how they match: exactly, anywhere in the message, at the start, or as a regular expression. Upper and lower case are the same.
- **A reply** with text, link buttons and a photo, video, audio or other file.
- **Limits**, if you want: people with certain tags, certain hours, a priority, and a pause before the same person gets it again (60 seconds unless you change it).

If several rules match, the one with the highest priority answers.

For a quick rule, send `.filter price Ten each`. Use quotes for several words: `.filter "opening hours" We open at 10`. `.filters` lists all rules, and `.stop price` removes one you made this way. "Anywhere in the message" also finds the word inside longer words.

Texts can contain `{first_name}`, `{owner_name}`, `{business_name}`, `{date}`, `{time}`, `{hours}`, `{back_at}` and `{reason}`.

### Saved answers and FAQ

Save texts you send often, and send them with a short command.

| Command | What it does |
|---|---|
| `save bank Pay to asha@example` | Saves a text. As a reply to a message, `save bank` saves that message |
| `get bank` | Sends it |
| `notes` | Lists them |
| `delnote bank` | Deletes one |

Choose in `/faq` which answers people may open themselves. When someone sends `faq`, `help` or `menu`, they get buttons with those answers. Typing the exact name of one works too. Files can only be saved from your own messages.

### Formatted messages

Every text you write for other people can have headings, lists, tables, quotes, pictures, photo grids, maps, fold-out parts, links, and buttons that open a link or copy a text. Write it in the editor of the Mini App and tap **Send me a test** to see it in your bot chat. `.save`, `.filter`, `.schedule`, `.followup`, `.sdm` and `.button` keep the formatting you give a text in Telegram, except pictures.

To write to one person, open them in the Mini App and choose **Write a message**. It is sent now or at a time you give.

Bold, links, quotes, code, hidden text and buttons work with every account. Telegram allows headings, lists, tables, pictures and maps in a text only from accounts with Telegram Premium, so the editor offers them only if you have it. A text that uses them anyway reaches people in a simpler version, and you are told why. Answers of the AI are plain text.

### Opening hours

Set your week with `/hours`, for example:

```
mon-fri 09:00-18:00; sat 10:00-13:00, 14:00-16:00
```

Outside these hours people hear once that you are closed and when you open again. Holidays count as closed. Hours past midnight work: `fri 18:00-02:00`. Bookings use the same hours.

### Talk to a human

When someone sends `human`, `agent` or `talk to a person`, TeleMate tells you, tells them that you will write, and stays quiet in that chat for 4 hours or until you tap **Resume**.

## Business tools

### Forms

Asks questions one at a time, shows a summary to confirm, and sends you the answers.

- **Question types:** text, number, phone, email, date and choice. TeleMate checks the answers and asks again when one doesn't fit. Questions can be optional.
- **How it starts:** someone sends one of the form's words, or you send `.form lead` in the chat.
- **What you do then:** open `/forms` and give each entry a status. The person is told, if they wrote in the last 24 hours.

Creator mode starts with an enquiry form (name, subject). Business mode starts with a request form (name, phone, subject). A form that isn't finished ends after a day, and people can cancel at any time.

### Catalogue and orders

Shows your items as buttons, each with a price, description and photo. A person opens an item, taps **Order**, gives the amount and an optional note, and confirms. You find the order in `/orders` and set it to accepted, ready, done or declined. You can change these statuses.

People open the catalogue with words such as `catalogue`, `order` or `price list`. You can send it with `.catalogue`.

TeleMate takes no payments and doesn't count your stock.

### Bookings

People choose a service, a day and a free time. This needs at least one service with its length in minutes, and your weekly hours or separate booking hours.

- Two people can't book overlapping times, even if they tap at the same moment.
- People see their own bookings and can cancel them.
- You are told about each new and cancelled booking. `/bookings` lists the coming ones, and you can cancel there too.
- You and the person get a reminder 2 hours before. Theirs is only sent if they wrote in the last 24 hours.

At the start, bookings need 1 hour of notice, go 14 days ahead, and allow 3 open bookings per person. Open the menu in a chat with `.book`.

All services share one calendar, so TeleMate suits one person, not a team. It doesn't connect to other calendars.

## Keeping you informed

These messages go to your private bot chat.

### Urgent alerts

Tells you at once when a message contains `urgent`, `emergency`, `asap` or `അടിയന്തരം`, even while replies are paused. You choose the words. You get at most one alert per person in 10 minutes. In someone's panel, **Alert me about every message** does this for all their messages.

### Reminders

Reminds you once about each chat you haven't answered for 3 hours, between 09:00 and 21:00. An automatic reply doesn't count as an answer from you.

### Daily summary

At 20:00: new people, chats that wait for you, and messages planned for the next day. If there is nothing to say, nothing is sent.

### Statistics

Counts messages, new people, automatic replies and how long you take to answer. `/stats` shows the last seven days. The Mini App also shows a chart and the rules used most. With AI replies on, it lists questions the AI couldn't answer, so you can add the answers. Apart from those questions, no message text is kept.

## People

### People records

Notes about people that only you see.

| Command | What it does |
|---|---|
| `tag vip -new` | Adds the tag "vip" and removes "new" |
| `memo Likes tea` | Keeps a note. `memo` shows it, `memo clear` deletes it |
| `stage active` | Sets the stage: new, active, waiting or closed. You can change the list |
| `/people vip` | Finds people by name, username, tag or stage |

Tags can also decide who gets a feature or a keyword reply.

### The panel for one person

Open the chat and tap **Manage Bot** at the top. There you can pause or mute replies, mark someone as known, ignore them, get an alert for every message, choose their language, edit tags and notes, and switch single features on or off only for them.

### Name history

Remembers earlier names and usernames for `.history`. It only sees changes while it is on. `.history clear` deletes them.

## Commands in your chats

Type a command with a dot in a chat, or with a slash in the private bot chat. From the bot chat, add the person: `/get @asha bank`. `/help` lists everything that is on.

**The other person may briefly see a command** before it is edited or removed. The bot chat avoids that. Commands that only concern you, such as `.tag` or `.memo`, answer in the bot chat.

You choose where results appear, can give commands other names, and can make commands of your own that send a text.

### Control

| Command | What it does |
|---|---|
| `help`, `help afk` | Lists commands, or explains one |
| `pause`, `pause 2h` | Stops automatic replies: with a dot in this chat, with a slash everywhere |
| `resume` | Starts them again |
| `/status` | Shows the connection, what is on, and mistakes in the config file |
| `/cancel` | Stops editing a setting |

### Later and temporary messages

| Command | What it does |
|---|---|
| `schedule 18:00 Call me` | Sends later. Also `2h …`, `2027-01-26 09:00 …` and `daily 09:00 …` |
| `schedule list`, `schedule cancel 4` | Shows or cancels planned messages |
| `followup 2h Any news?` | Sends later, but only if they haven't written by then |
| `sdm 10m The code is 42` | Sends, then deletes after 10 minutes (47 hours at most). They may still see or copy it |

Planned messages are checked once a minute. If one is more than an hour late, TeleMate asks you to send it yourself, because the text may no longer be right.

### Editing and deleting

These need the permission to delete messages, except `sed`.

| Command | What it does |
|---|---|
| `del` | Deletes the message you reply to |
| `purge` | Deletes from the message you reply to until now |
| `purgeme 5` | Deletes your last 5 messages |
| `sed teh/the` | Corrects your own message you reply to |

When more than one message would go, the bot chat asks you first. TeleMate knows messages from the last 2 days since it was connected, and deletes up to 100 at once.

### Polls, buttons and places

| Command | What it does |
|---|---|
| `poll Lunch? \| Rice \| Dosa` | Sends a poll with 2 to 12 options |
| `button Our menu \| Open https://example.com` | Sends a text with link buttons |
| `location Kochi` | Sends a place on the map. Coordinates work too |

### Information commands

| Command | What it does | Asks |
|---|---|---|
| `calc 2+3*4` | Calculates, also with brackets, percent, `sqrt`, `sin` and others | - |
| `cur 100 usd inr` | Converts money | Frankfurter |
| `weather Kochi` | Weather | Open-Meteo |
| `time Tokyo` | Time in a place | Open-Meteo |
| `cal 2 2028` | Calendar of a month | - |
| `define serendipity` | Explains an English word | dictionaryapi.dev |
| `wiki Kathakali` | Searches Wikipedia | Wikipedia |
| `movie Dune` | Looks up a film. Needs a key | OMDb |
| `anime Cowboy Bebop` | Looks up an anime | AniList |
| `github octocat` | Shows a user or repository | GitHub |
| `app Telegram` | Searches the App Store | Apple |
| `ifsc SBIN0000300` | Finds an Indian bank branch | Razorpay |
| `short`, `unshort` | Shortens a link permanently, or shows where one leads | is.gd, or the website itself |
| `qr hello` | Makes a QR code | goqr.me |
| `color #ff8000` | Converts a colour | - |
| `hash`, `base64` | SHA-256 of a text, or encodes and decodes it | - |
| `id`, `whois`, `json` | Shows IDs, what Telegram says about a person, or the raw data of a message | - |

Each service is asked at most 200 times a day, which you can change. Open-Meteo is for non-commercial use only.

### Games

`dice`, `dart`, `basketball`, `football`, `bowling` and `slot` send Telegram's animated games.

### Translation

`tl ml Good morning` translates into Malayalam. As a reply to a message, `tl` translates it into English, and only you see the result if someone else wrote it. Texts can have up to 500 characters.

The free service, MyMemory, keeps every text for a long time. Don't use it for private messages.

## AI

You need an account of your own with Anthropic, OpenAI or a compatible service, and you pay for it there. Store the key with `/key`. The message with the key is deleted, and the key is never shown again.

### AI replies

Answers when no rule, form or saved answer fits. There are two ways:

- **Suggest** (the default): you get the answer in the bot chat, with buttons to send it, write another one or drop it.
- **Automatic**: the AI answers by itself and says that it is automatic. You can turn that notice off.

Fill in **Knowledge** with facts it may use, and **Instructions** with private rules. The AI is told to use only these facts, never to promise or book anything, and to say when it doesn't know. You then get the question, and in automatic mode the person hears that you will reply. An answer that repeats your private instructions is held back. Like any AI, it can still be wrong, so start with suggestions.

It reads the last 15 messages and makes up to 100 requests a day. Both can be changed. Recent texts go to the service you chose and stay in your database for 3 days.

### AI commands

| Command | What it does | Key |
|---|---|---|
| `ai Capital of France?` | Asks the AI. As a reply, it includes that message | Your AI |
| `summary` | Sums up chats you haven't answered, or this one | Your AI |
| `rewrite formal` | Rewrites the message you reply to | Your AI |
| `fixgrammar helo wrld` | Corrects a text | Your AI |
| `ocr` | Reads the text in a picture | Your AI |
| `imagine a red cat` | Draws a picture | OpenAI |
| `stt` | Writes down a voice message | OpenAI |
| `tts Good morning` | Sends a text as a voice message | ElevenLabs |
| `rmbg` | Removes the background of your own photo, or of a picture sent as a file | Photoroom |
| `quote` | Turns a message into a sticker | None, but needs the address of a quote-api server |

A command stays hidden until its key is stored. Each media service is asked at most 50 times a day.

## Message log

Copies your chats to a private group or chat of your choice, and shows edits and deletions. Send `/log`, choose the chat, and TeleMate sends a test message. If the chat is public, the log stays off until you switch it on yourself.

You choose whether to log both sides or only what others write, whether to copy files and stickers, and whether each person gets their own topic. You can switch it off for one person in their panel.

- Photos, videos, voice and round video messages from others are mentioned, never copied. Telegram doesn't say which of them were meant to disappear.
- TeleMate keeps its own copies for 7 days to show edits and deletions. Messages in the log chat stay until you delete them.
- **Tell people that you log.** Depending on where you live, this can be a legal duty.

## Your own account

Both features are off at the start and need extra permissions in Telegram.

### Automatic profile

Keeps your name or bio current from a template, such as `{status} | {song}`. You can use `{name}`, `{date}`, `{time}`, `{status}` (your away reason), `{next}` (your own texts in turn) and `{song}` (from Last.fm, needs a key and its terms allow personal use only).

`/profilephoto`, as a reply to a photo you sent to the bot, adds one of up to 20 photos to rotate. `/profilephoto off` removes them all. The profile changes every 60 minutes, or as often as every 15.

`/revert` turns it off and restores your own name and bio. Everyone can see your profile, so think about what your status says.

### Account tools

| Command | What it does |
|---|---|
| `read` | Marks a chat as read |
| `/setname Asha \| Menon` | Changes your first and last name |
| `/setbio Baker in Kochi` | Changes your bio. `off` removes it |
| `/setusername asha_bakes` | Changes your username. `off` removes it |
| `/setphoto`, `/delphoto` | Changes or removes your profile photo |
| `/gifts` | Shows your gifts, converts them to Stars, upgrades them or gives them away. Also sets which gifts you accept |
| `/stars`, `/stars 100` | Shows your Stars, or moves some to the bot |
| `/story 24h New cakes` | Posts the photo or video you reply to, for 6, 12, 24 or 48 hours |
| `/editstory`, `/stories` | Replaces a story, or lists those you posted with TeleMate |

Everything except `read` works only in the bot chat. TeleMate asks before it changes your username, posts or replaces a story, removes something, or transfers or spends anything. Keyword replies and the AI can never use these commands.

## Modes, settings and data

**Modes.** `/mode` switches between Personal, Creator and Business. In the Mini App you first see what would change. Settings you made yourself stay. `/mode save My mode` turns your current settings into a mode of your own.

**Bot chat and Mini App.** `/start` sets up TeleMate, `/settings` changes any setting, and `/features` turns features on and off. The Mini App has the same settings with editors, plus people, orders, bookings, planned messages and statistics.

**Languages.** Automatic messages follow the language of the person's Telegram: English or Malayalam. You can fix one, for everyone or for one person. Texts you write yourself stay as they are. Menus are in English.

**Export and import.** `/export` sends you files: a backup of your settings and saved answers, a mode to share, and tables of people, orders, bookings and statistics. Send a backup or mode file to the bot to import it. You see what it would do first. Keys are never exported.

**Privacy.** `/privacy` shows what is stored. `/privacy @asha` deletes everything about one person, and `/privacy delete everything` deletes all of it except your connection. Both ask first.

## Not included

TeleMate works in private chats only. It has no group moderation, mass messages, media downloaders, payments or calendar connections. It never saves disappearing media, and doesn't connect to Spotify directly.
