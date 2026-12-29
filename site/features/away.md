---
description: "Set an away message in Telegram: tell people why you are gone and when you will be back, with one command or from the Mini App."
---

# Away messages

Tells people that you are away, why, and when you will be back.

<Shot name="chat-away" alt="A visitor gets an away message with a reason and a time" caption="Dinner until half past ten, as the other person sees it." />

## Go away and come back

Send one of these to your bot:

| Send | What happens |
|---|---|
| `/afk` | Away until you send `/back`. The bot offers your quick statuses as buttons |
| `/afk lunch 30m` | Away for 30 minutes with the reason "lunch" |
| `/afk driving until 18:00` | Away until 18:00 |
| `/afk sleeping` | A quick status with its own time, here 8 hours |
| `/back` | Ends it |

<Shot name="bot-afk" alt="The bot confirms the away status" />

`.afk` in a chat does the same. It also turns your command into a message, so this person knows at once.

## Who gets the message

Everyone who writes, including people you know. Each person hears it at most once in 6 hours.

In Personal and Creator mode, a stranger is first asked who they are. They get the away message on a later message.

## Change the text

Open the feature and change **Message**. For example:

```
Hi {first_name}, {owner_name} is away. {reason} Back: {back_at}
```

`{reason}` and `{back_at}` are filled in from your command. [All variables](/features/keyword-replies#variables)

## Quick statuses

These are names with a time, so that `/afk sleeping` is enough. You start with sleeping (8 hours), driving (1 hour) and in class (1 hour). Change the list under **Quick statuses**.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/away.md-->
