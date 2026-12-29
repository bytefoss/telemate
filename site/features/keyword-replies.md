---
description: "Answer common Telegram questions automatically. Choose words such as price or address and write the reply once."
---

# Keyword replies

Answers a message when it contains words you chose: the price, your address, how to pay.

<Shot name="chat-keyword" alt="Someone asks for the price and gets an answer at once" />

## The quick way

```
/filter price Our prices start at 500 rupees.
```

Use quotes for several words:

```
/filter "opening hours" We open at 10.
```

| Command | What it does |
|---|---|
| `filter price Ten each` | Answers messages that contain "price" |
| `filters` | Lists all rules |
| `stop price` | Removes a rule you made this way |

As a reply to a message, `.filter price` uses the text of that message as the answer.

## Rules with more options

Use the editor in the Mini App: **Settings**, **Features**, **Keyword replies**, **Add rule**. `/rules` in the bot chat works too.

<Shot app name="app-rule" alt="The editor for a keyword rule in the Mini App" />

A rule has:

- **Words** and how they match: exactly, anywhere in the message, at the start, or as a regular expression. Upper and lower case are the same.
- **A reply** with [formatted text](/features/rich-messages), link buttons, and a photo, video, audio or other file.
- **Limits**, if you want them: people with certain tags, certain hours, a priority, and a pause before the same person gets it again. That pause is 60 seconds unless you change it.

If several rules match, the one with the highest priority answers.

::: tip
"Anywhere in the message" also finds the word inside longer words. A rule for "art" would answer "start" too.
:::

## Variables

These work in all texts you write for automatic messages:

In the Mini App, choose them under **Add…**.

| Variable | Becomes |
|---|---|
| `{first_name}` | The first name of the person who wrote |
| `{owner_name}` | Your name |
| `{business_name}` | The name of your business |
| `{date}`, `{time}` | Now, in your timezone |
| `{hours}` | Your weekly hours |
| `{back_at}` | When you are back |
| `{reason}` | Why you are away |

## Who gets the answers

In Personal and Creator mode, people you marked as known don't get them. Switch on **Reply to people you know** to change that.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/keywords.md-->
