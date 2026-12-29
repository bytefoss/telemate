---
description: "Let TeleMate ask strangers on Telegram who they are and why they write. You see the answer and decide who gets through."
---

# Stranger filter

Asks strangers who they are and why they write, then shows you the answer and lets you decide.

## What happens

1. Someone new writes to you. TeleMate asks who they are.
2. They answer. TeleMate thanks them.
3. You get their answer in your bot chat, with three buttons.

<div class="shot-row">
<Shot name="chat-stranger" alt="The stranger is asked who they are and thanked for the answer" caption="Their side." />
<Shot name="bot-stranger" alt="The bot shows the answer with three buttons" caption="Your side." />
</div>

| Button | Effect |
|---|---|
| **Allow** | They won't be asked again |
| **Never auto-reply** | No automatic replies, but you still get alerts and reminders |
| **Ignore completely** | No replies, alerts or reminders. Telegram itself does not block them |

The filter doesn't hold messages back. You see all of them in Telegram as usual.

## Commands

Type these in the chat with a dot, or in the bot chat with a name: `/approve @asha`.

| Command | What it does |
|---|---|
| `approve` | Allows this person |
| `tapprove 2h` | Allows them for a while |
| `disapprove` | Asks them again when they next write |
| `mute`, `mute off` | Stops or restarts automatic replies here |
| `ignore`, `ignore off` | Ignores this person, or ends that |

## Good to know

- People you know and people you wrote to first are never asked.
- It is off in Business mode, because customers shouldn't have to introduce themselves.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/filter.md-->
