---
description: "Keep private notes, tags and stages for the people who write to you on Telegram, like a small customer list only you can see."
---

# People records

Keep notes about people. Only you see them.

| Command | What it does |
|---|---|
| `tag vip -new` | Adds the tag "vip" and removes "new" |
| `memo Likes tea` | Keeps a note. `memo` shows it, `memo clear` deletes it |
| `stage active` | Sets the stage: new, active, waiting or closed |
| `/people vip` | Finds people by name, username, tag or stage |

Type them in the chat with a dot, such as `.tag vip`. The command disappears and the answer comes in your bot chat.

<Shot name="bot-people" alt="The record of one person in the bot chat" />

In the Mini App you find the same on the page of each person.

## Use tags to decide who gets what

Every automatic feature has the setting **Only people with these tags**, and so does each keyword rule. For example, give regular customers the tag `regular` and make a rule with their special price only for that tag.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/people.md-->
