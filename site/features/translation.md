---
description: "Translate a text or a message inside your Telegram chat with one command, and read what the free service keeps."
---

# Translation

```
.tl ml Good morning
```

This sends the text in Malayalam. The two letters are the language you want, such as `en`, `hi`, `ta` or `ar`.

- As a reply to a message, `.tl` translates it into English. `.tl hi` translates it into Hindi.
- If someone else wrote the message, only you see the translation, in your bot chat.
- A text can have up to 500 characters.

<Shot name="chat-translate" alt="The words Good morning, sent in Malayalam" caption="What .tl ml Good morning sends." />

## Switch it on

It is off at the start, and there is a reason:

::: warning Not for private messages
The free service, MyMemory, keeps every text for a long time and may use it to improve its services.
:::

If that is fine for you, switch on **Translation** in `/features`.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/translate.md-->
