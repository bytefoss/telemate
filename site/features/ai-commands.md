---
description: "Ask AI, summarise, make pictures, or turn voice into text in any Telegram chat, with your own service keys."
---

# AI commands

Use AI services from any chat. Each command sends its text, picture or voice message to one service.

| Command | What it does | Needs |
|---|---|---|
| `ai Capital of France?` | Asks the AI. As a reply, it includes that message | Your AI |
| `summary` | Sums up chats you haven't answered, or this one | Your AI |
| `rewrite formal` as a reply | Rewrites the message | Your AI |
| `fixgrammar helo wrld` | Corrects a text | Your AI |
| `ocr` as a reply | Reads the text in a picture | Your AI |
| `imagine a red cat` | Draws a picture | OpenAI |
| `stt` as a reply | Writes down a voice message | OpenAI |
| `tts Good morning` | Sends a text as a voice message | ElevenLabs |
| `rmbg` as a reply | Removes the background of your own photo, or of a picture sent as a file | Photoroom |
| `quote` as a reply | Turns a message into a sticker | A quote-api server |

"Your AI" is the service you chose for [AI replies](/features/ai-replies). You don't need to switch AI replies on for these commands.

## Set it up

1. Store the [keys](/features/keys) you need. A command stays hidden until its key is there.
2. Switch on **AI commands** in `/features`. They are off at the start.
3. For `tts`, enter the ID of an ElevenLabs voice. For `quote`, enter the address of a quote-api server you trust.

## Good to know

- `summary` only knows texts from the last 3 days that arrived while an AI feature was on.
- TeleMate doesn't take photos from others, because Telegram doesn't say which ones were meant to disappear. Pictures sent as files work.
- Each media service is asked at most 50 times a day.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/ai_tools.md-->
