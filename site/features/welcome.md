---
description: "Greet people who write to your Telegram account for the first time with an automatic welcome message in your own words."
---

# Welcome message

Greets people who write to you for the first time since you connected TeleMate.

<Shot name="chat-stranger" alt="A new person gets a greeting and a question" caption="With the stranger filter on, greeting and question arrive as one message." />

## Set it up

It is on from the start. In Personal mode only strangers get it, in Creator and Business mode everyone who is new.

To use your own words, open the feature and change **Message**:

```
Hi {first_name}! Thanks for writing to {business_name}. We usually answer within an hour.
```

[All variables](/features/keyword-replies#variables) · [Add headings, lists or pictures](/features/rich-messages)

## Good to know

- Each person gets it once.
- If another feature answers the first message, for example a keyword reply, there is no greeting. [See the order](/features/how-it-decides)
- The built-in text follows the language of the person's Telegram: English or Malayalam. Your own text stays as you wrote it.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/welcome.md-->
