---
description: "Save texts you send often in Telegram, send them with a short command, or offer them to people as a tappable FAQ."
---

# Saved answers and FAQ

Save texts you send often. Send them with a short command, or let people open them by themselves.

## Save and send

| Command | What it does |
|---|---|
| `save bank Pay to asha@example` | Saves a text under the name "bank" |
| `save bank` as a reply to a message | Saves that message |
| `get bank` | Sends it |
| `notes` | Lists your saved answers |
| `delnote bank` | Deletes one |

In a chat, type `.get bank`. From the bot chat, add the person: `/get @asha bank`.

You can also edit them in the Mini App under **Settings**, **Saved answers**, with [headings, lists, tables and pictures](/features/rich-messages).

<Shot app name="app-notes" alt="Saved answers in the Mini App" />

## Offer them as an FAQ

1. Save the answers, each with a short name. The name is what people see on the button.
2. Send `/faq`, tap **Choose the answers** and tap the ones you want to offer.
3. When someone sends `faq`, `help` or `menu`, they get buttons with those answers.

<div class="shot-row">
<Shot name="bot-faq" alt="The bot shows which saved answers are offered" caption="You choose the answers." />
<Shot name="chat-faq" alt="A visitor opens the FAQ and taps an answer" caption="People tap what they need." />
</div>

Typing the exact name of an answer works too.

## Good to know

- Files can only be saved from your own messages. Telegram doesn't say which photos were meant to disappear, so TeleMate never keeps those of others.
- The menu shows up to 30 answers.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/faq.md-->
