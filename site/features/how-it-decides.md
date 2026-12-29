---
description: "Several TeleMate features can fit the same message. See which one answers first, and when the bot stays silent."
---

# How TeleMate decides

Several features may fit the same message. This page explains which one answers, and when none does.

## One message, one answer

A message gets at most one automatic reply. TeleMate goes through this list and sends the first answer it finds:

1. [Talk to a human](/features/human), or the thank-you message of the [stranger filter](/features/stranger-filter)
2. The next question of a form or order that is already open
3. [Keyword replies](/features/keyword-replies)
4. [Forms](/features/forms), then the [catalogue](/features/orders), then [bookings](/features/bookings)
5. [FAQ](/features/faq)
6. [Stranger filter](/features/stranger-filter)
7. [Away message](/features/away)
8. [Opening hours](/features/opening-hours)
9. [Welcome message](/features/welcome)

[AI replies](/features/ai-replies) are prepared separately, a few seconds later, when nothing in steps 1 to 6 answered. So an away, closed or welcome message can come first and an AI answer after it.

## Strangers and people you know

Telegram doesn't tell bots who is in your contacts. Everyone is a stranger until you mark them as known in their [panel](/guide/person).

| | Strangers | People you know |
|---|---|---|
| Away messages, opening hours, forms, catalogue, bookings | Yes | Yes |
| Keyword replies, FAQ, AI replies, welcome message | Yes | Only when **Reply to people you know** is on |
| Asked who they are | Yes | Never |

**Reply to people you know** is on in Business mode and off in the others.

Writing to someone yourself doesn't mark them as known, but they won't be asked who they are.

## When TeleMate stays quiet

- For 30 minutes in a chat after you write there yourself. You can change the time, and 0 turns it off.
- While you paused it: `/pause` for all chats, `.pause` for one.
- For people you muted or ignored.
- After 20 automatic replies in one chat within an hour. This stops two bots from answering each other forever.
- For other bots, automatic messages and Telegram's own notices.

## Telegram's 24-hour rule

Telegram lets a bot write only to people who wrote in the last 24 hours. If a planned message comes too late, you get the text and can send it yourself.

## Limits for each feature

Every feature that answers people has these settings:

- **Who gets it:** everyone, strangers only, or people you know.
- **Only people with these tags:** for example `vip`. You give tags with [`.tag`](/features/people).
- **Active hours:** for example 09:00-18:00, in your timezone.

The stranger filter only has the hours.

## Settings for all automatic replies

<!--@include: ../.settings/group-replies.md-->
