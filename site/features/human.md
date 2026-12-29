---
description: "When someone asks for a human, TeleMate tells you, stops its automatic replies in that Telegram chat and lets you take over."
---

# Talk to a human

Some people don't want to talk to a bot. When they say so, TeleMate fetches you and steps back.

## What happens

Someone sends `human`, `agent` or `talk to a person`. TeleMate then:

1. tells you in the bot chat,
2. tells them that you will write to them,
3. stays quiet in that chat for 4 hours, or until you tap **Resume**.

<div class="shot-row">
<Shot name="chat-human" alt="A visitor asks for a human and is told that the owner will write" caption="Their side." />
<Shot name="bot-human" alt="The bot tells the owner, with a Resume button" caption="Your side." />
</div>

It is on from the start. An open form or order in that chat is ended.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/human.md-->
