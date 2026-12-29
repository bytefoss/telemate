---
description: "Change your Telegram name, bio, photo, stories, gifts and Stars from the bot chat. Off at the start, and it asks before anything risky."
---

# Account tools

Change your own Telegram account from the bot chat. Everything here is off at the start and needs its own permission in Telegram Settings.

| Command | What it does | Permission |
|---|---|---|
| `read` | Marks a chat as read | Mark messages as read |
| `/setname Asha \| Menon` | Changes your first and last name | Edit name |
| `/setbio Baker in Kochi` | Changes your bio. `off` removes it | Edit bio |
| `/setusername asha_bakes` | Changes your username. `off` removes it | Edit username |
| `/setphoto`, `/delphoto` | Changes or removes your profile photo | Edit photo |
| `/gifts` | Shows your gifts, converts them to Stars, upgrades them or gives them away | Gifts and Stars |
| `/stars`, `/stars 100` | Shows your Stars, or moves some to the bot | Gifts and Stars |
| `/story 24h New cakes` as a reply | Posts the photo or video for 6, 12, 24 or 48 hours | Stories |
| `/editstory`, `/stories` | Replaces a story, or lists those you posted with TeleMate | Stories |

Everything except `read` works only in the bot chat.

## Set it up

1. Give the bot the permissions you need in Telegram Settings.
2. Switch on **Account tools** in `/features`.

## TeleMate asks first

It asks before it changes your username, posts or replaces a story, removes something, or transfers or spends anything. Keyword replies and the AI can never use these commands.

## Stories need an exact size

Photos must be 1080x1920 and videos 720x1280 in H.265. Send them to the bot as a file, because Telegram makes normal photos smaller.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/account.md-->
