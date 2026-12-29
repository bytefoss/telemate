---
description: "Send polls, messages with link buttons and places from your own Telegram account with a short command."
---

# Polls, buttons and places

| Command | What it does |
|---|---|
| `poll Lunch? \| Rice \| Dosa` | Sends a poll with 2 to 12 options |
| `button Our menu \| Open https://example.com` | Sends a text with a link button |
| `location Kochi` | Sends a place on the map. Coordinates work too |

Separate the parts with a vertical bar. The text of `button` keeps the [formatting](/features/rich-messages#format-in-telegram-itself) you give it in Telegram.

<div class="shot-row">
<Shot name="chat-poll" alt="A poll in a chat" />
<Shot name="chat-button" alt="A message with a link button" />
</div>

`location` asks Open-Meteo for the coordinates of a place name.
