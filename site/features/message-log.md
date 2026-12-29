---
description: "Copy your private Telegram chats to a group or channel of your own and see which messages were edited or deleted."
---

# Message log

Copies your private chats to a group, channel or chat of your choice, and shows what was edited or deleted.

::: warning Tell people that you log
Depending on where you live, this can be a legal duty.
:::

## Set it up

1. Create a private group or channel for the log. For one topic per person, use a group with topics switched on.
2. Send `/log` to your bot and pick that chat with the button. The bot becomes an administrator there, so that it can write.
3. TeleMate sends a test message and switches the log on.

You can also log to your bot chat. If the chat you pick is public, the log stays off until you switch it on yourself.

## What is copied

| Message | In the log |
|---|---|
| Text | Copied |
| Files, audio, GIFs and stickers | Copied, unless you switch that off |
| Photos, videos, voice and round videos from others | Only mentioned. Telegram doesn't say which of them were meant to disappear |
| Edits | The text before and after |
| Deletions | The deleted text |

You can log both sides or only what others write. For one person, switch it off in their [panel](/guide/person).

## Good to know

- TeleMate keeps its own copies for 7 days, to show edits and deletions.
- Messages in the log chat stay until you delete them. `/privacy` doesn't delete them.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/log.md-->
