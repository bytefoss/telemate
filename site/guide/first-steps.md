---
description: "Try TeleMate in five minutes: see how strangers are greeted, set an away message and save your first answer in Telegram."
---

# Your first five minutes

Try these with a friend or a second account of yours, so that you can see what other people see.

## 1. Set your name

Open the Mini App or send `/settings` to your bot. Fill in **Your name** and, if you have one, **Business name**. Automatic messages use them as `{owner_name}` and `{business_name}`. Also check your **timezone**, which is Asia/Kolkata at the start.

## 2. Let someone write to you

Ask them to send "Hello". In Personal and Creator mode they get a greeting and are asked who they are.

<Shot name="chat-stranger" alt="A new person writes and is asked who they are" caption="What the new person sees." />

When they answer, you get this in your bot chat:

<Shot name="bot-stranger" alt="The bot shows the stranger's answer with the buttons Allow, Never auto-reply and Ignore completely" caption="Tap Allow for someone you want to talk to." />

## 3. Go away for a while

Send this to your bot:

```
/afk lunch 30m
```

When your friend writes again, they hear that you are at lunch and when you are back. Send `/back` to end it.

::: tip Nothing happens?
After you write in a chat yourself, TeleMate stays quiet there for 30 minutes, because you are obviously there. Test in a chat where you haven't just written.
:::

## 4. Make your first automatic answer

```
/filter price Our prices start at 500 rupees.
```

From now on, a message with the word "price" gets that answer. In Personal and Creator mode, this doesn't include people you marked as known.

## 5. Try a command in a chat

Open any chat and type:

```
.calc 18% * 2500
```

Your message changes into the result. `/help` in the bot chat lists every command that is switched on.

## What next

- Set your [opening hours](/features/opening-hours).
- Save texts you send often as [saved answers](/features/faq).
- Look at [all features](/features/) and switch on what you need.
