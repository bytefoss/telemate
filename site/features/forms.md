---
description: "Collect enquiries and quotes in a Telegram chat. TeleMate asks your questions one at a time, checks the answers and sends you the result."
---

# Forms

Asks your questions one at a time, checks the answers and sends you the result. Use it for enquiries, quotes or sign-ups.

## What people see

They send one of the form's words, answer the questions, check the summary and tap **Send**.

<div class="shot-row">
<Shot name="chat-form" alt="A visitor answers the questions of a form and confirms" caption="Their side." />
<Shot name="bot-form" alt="The bot shows the answers with the buttons Open and Options for this person" caption="Your side." />
</div>

## Forms you start with

| Mode | Form | Words that start it | Questions |
|---|---|---|---|
| Personal (off), Creator | Enquiry | `enquiry`, `inquiry` | Name, what it is about |
| Business | Request | `quote`, `enquiry`, `inquiry` | Name, phone (optional), what it is about |

## Make your own form

1. In the Mini App, open **Settings**, **Features**, **Forms**, **Add form**.
2. Enter a title and the words that start it.
3. Add the questions. Each has a type, and can be optional. Questions and the thank-you text can be [formatted](/features/rich-messages).

<Shot app name="app-form" alt="The editor for a form in the Mini App" />

| Question type | Accepts |
|---|---|
| Text | Up to 1000 characters |
| Number | A whole number |
| Phone | A phone number |
| Email | An email address |
| Date | A date such as 28/02/2027 |
| Choice | One of your options, as buttons |

If an answer doesn't fit, the person is asked again.

## Work with the answers

- `/forms` lists all entries. Tap one and give it a status. The person is told if they wrote in the last 24 hours.
- `.form lead` starts a form in a chat yourself. Use the form's ID.
- `/export` gives you all entries as a table.

## Good to know

A form that isn't finished ends after a day. People can cancel at any time.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/forms.md-->
