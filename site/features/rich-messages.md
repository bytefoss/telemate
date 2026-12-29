---
description: "Send Telegram messages with headings, lists, tables, pictures and fold-out text. Write them in a visual editor, without code."
---

# Formatted messages

Every text you write for other people can have headings, lists, tables, pictures and more. You see the result while you type.

::: warning Telegram Premium needed
Telegram allows formatted messages from your account only if you have Telegram Premium. Without it, people get your texts without formatting. **Send me a test** works either way, because there the bot writes for itself.
:::

<div class="shot-row">
<Shot app name="app-editor" alt="The editor with a heading, a list and a table" caption="Write it like a document." />
<Shot app name="app-write" alt="Writing a formatted message to one person" caption="Or write to one person directly." />
</div>

## Format a text

1. In the Mini App, open the text you want to change, for example **Settings**, **Features**, **Welcome message**, **Message**.
2. Type your text. Select a part and tap a button to make it bold, a link or something else.
3. Tap **Send me a test**. The bot sends it to your bot chat, with an example name filled in.
4. Save.

A text without formatting is sent as an ordinary message, as before.

## What you can use

| Where | What |
|---|---|
| Buttons above the text | Bold, italic, underline, strikethrough, highlight, hide until tapped, code, link |
| **Text** | Large, normal and small heading, list, numbered list, quote |
| **Add…** | [Buttons, picture, photo grid, slideshow, map](#buttons-pictures-and-maps), table, fold-out text, dividing line, and [variables](/features/keyword-replies#variables) such as the person's first name |

- **Tables:** tap a cell to see the buttons for rows and columns.
- **Fold-out text:** people see the first line and tap it to read the rest. Good for terms or long answers.

To remove a heading, list or quote, choose **Text** again.

## Buttons, pictures and maps

<Shot app name="app-blocks" alt="A text with a map, a button that opens a link and a button that copies a code" />

Choose one under **Add…**, fill in the form and tap **Insert**. To change or remove it later, tap it in the text and choose **Change it** or **Remove it**.

- **Buttons** open a link or copy a text, such as a discount code or your bank details. Up to three fit beside each other.
- **Pictures** need a public web address that starts with `https://`. A photo grid or slideshow takes several, one per line. For a picture from Telegram, save the message with `.save` or use the photo of a rule instead.
- **Maps** need coordinates, such as `9.9312, 76.2673`, or the long link from the address bar of Google Maps. In most map apps you can hold a place to copy its coordinates. Short links do not work.

Telegram knows more kinds of buttons, but Mini App and inline buttons are not allowed in messages sent for you, and callback buttons would do nothing. TeleMate tells you if your HTML contains one.

## Where it works

- [Away](/features/away), [welcome](/features/welcome) and [closed](/features/opening-hours) messages, and the question of the [stranger filter](/features/stranger-filter)
- [Keyword replies](/features/keyword-replies), [saved answers](/features/faq) and your own commands
- Questions and thank-you texts of [forms](/features/forms), and descriptions in the [catalogue](/features/orders)
- The notice and the fallback text of [AI replies](/features/ai-replies). The answers of the AI itself are plain text.
- Messages to one person, now or [planned](/features/planned-messages)

## Write to one person

In the Mini App, open **People**, tap the person and choose **Write a message**. Leave **Send later** empty to send it now, or enter a time such as `2h` or `18:30`.

They must have written to you in the last 24 hours. This is a rule of Telegram.

## Format in Telegram itself

You can also use the formatting of your Telegram app. TeleMate keeps it in these commands:

```
.save, .filter, .schedule, .followup, .sdm, .button
```

It is kept too when you send a new text for a setting in the bot chat. `.save` and `.filter` as a reply keep the formatting of that message. Pictures inside a formatted message are not kept.

## Use HTML

**Edit as HTML** shows the code behind the text. Telegram knows more than the editor offers, for example checklists, formulas and pull quotes. Telegram describes [all tags](https://core.telegram.org/bots/api#rich-message-formatting-options). When a text uses something the editor cannot show, it opens as HTML, so nothing gets lost.

In the [config file](/reference/config), write `{ html: '…' }` in place of the text:

```js
welcome: { text: { html: '<h2>Hi {first_name}!</h2><p>We answer <b>within an hour</b>.</p>' } },
```

## Good to know

- If Telegram refuses a formatted message, the person gets the same text without formatting, with all links, pictures and maps written out as addresses, and your bot tells you why, at most once a day.
- People with an old Telegram app may need to update it to see everything.
- A text can have up to 20,000 characters, including the formatting.
