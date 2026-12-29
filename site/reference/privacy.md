---
description: "What TeleMate stores, for how long, which services receive data and how to delete it. There is no central server and no tracking."
---

# Privacy

TeleMate has no central server and no tracking. Each copy keeps its data in the database of its owner's bot, on Telegram Serverless. The authors of TeleMate receive nothing.

This page describes the software. If you run it for a business, you are responsible for telling people what you store and for following the law where you are.

## What is stored

| Data | When | Kept |
|---|---|---|
| Your connection: ID, first name, permissions | Always | As long as the bot's database exists |
| People: ID, name, username, language, times of first and last message, your notes, tags and settings | When someone writes to you, or you to them | Until you delete them |
| Message numbers and times, without text | While commands in chats are on | 2 days |
| Answers to forms, orders, bookings | When someone sends one | Until you delete the person |
| Planned messages | When you plan one | Until sent |
| Saved answers, rules, settings | When you make them | Until you delete them |
| Daily numbers, without text | While statistics are on | 90 days, adjustable |
| Copies of messages, to show edits and deletions | Only while the message log is on | 7 days, adjustable |
| Recent texts for the AI | Only while an AI feature is on | 3 days |
| Questions the AI could not answer | Only while AI replies are on | 30 days |
| Earlier names | Only while name history is on | 90 days, adjustable |
| Your own name and bio, to restore them | Once the automatic profile ran | Until `/revert` |
| Numbers and short captions of stories you posted | When you post one with TeleMate | The last 50 |
| Service keys | When you add one | Until you remove it |

The message log also sends copies to a chat you choose. TeleMate does not delete those, not even with the commands below.

The log only mentions photos, videos, voice and round video messages, because Telegram does not say which of them were meant to disappear.

## Who receives data

Telegram processes all of it, as it runs the bot. Other services receive something only when you use a command or turn on a feature:

| Service | Receives | For |
|---|---|---|
| Anthropic, OpenAI or your own compatible service | Recent texts of the chat, your instructions and facts. For commands: the text, picture or voice message you use them on | AI replies and AI commands |
| ElevenLabs | The text | `tts` |
| Photoroom | The picture | `rmbg` |
| Your quote-api server | The message and the sender's name | `quote` |
| MyMemory | The text, which it keeps | `tl` |
| Open-Meteo | The place | `weather`, `time`, `location` |
| Frankfurter | The currencies | `cur` |
| Wikipedia, dictionaryapi.dev, OMDb, AniList, GitHub, Apple, Razorpay IFSC | What you look up | `wiki`, `define`, `movie`, `anime`, `github`, `app`, `ifsc` |
| is.gd | The link, which it keeps | `short` |
| The website itself | A request for the link | `unshort` |
| goqr.me (api.qrserver.com) | The text of the code | `qr` |
| Last.fm | Your Last.fm username | `{song}` in the automatic profile |

## See and delete it

- `/privacy` shows what is stored and which features use a service.
- `/privacy @username` deletes everything about one person.
- `/privacy delete everything` deletes all of it except your connection.
- `/export` gives you your data as files.

The two that delete ask you first.

## Tell people

If you turn on the message log or AI replies, tell the people you write with. An AI answer says that it is automatic unless you turn that off.
