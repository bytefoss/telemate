---
description: "Check the weather, convert money, look up a word or make a QR code without leaving your Telegram chat."
---

# Information commands

Look something up without leaving the chat.

<div class="shot-row">
<Shot name="chat-weather" alt="The weather in a chat" />
<Shot name="chat-qr" alt="A QR code made with a command" />
</div>

| Command | What it does | Asks |
|---|---|---|
| `calc 2+3*4` | Calculates, also with brackets, percent, `sqrt`, `sin` and others | - |
| `cur 100 usd inr` | Converts money | Frankfurter |
| `weather Kochi` | Weather | Open-Meteo |
| `time Tokyo` | Time in a place | Open-Meteo |
| `cal 2 2028` | Calendar of a month | - |
| `define serendipity` | Explains an English word | dictionaryapi.dev |
| `wiki Kathakali` | Searches Wikipedia | Wikipedia |
| `movie Dune` | Looks up a film. Needs a [key](/features/keys) | OMDb |
| `anime Cowboy Bebop` | Looks up an anime | AniList |
| `github octocat` | Shows a user or repository | GitHub |
| `app Telegram` | Searches the App Store | Apple |
| `ifsc SBIN0000300` | Finds an Indian bank branch | Razorpay |
| `short https://example.com` | Shortens a link, permanently | is.gd |
| `unshort https://is.gd/example` | Shows where a short link leads | The website itself |
| `qr hello` | Makes a QR code | goqr.me |
| `color #ff8000` | Converts a colour | - |
| `hash hello` | SHA-256 of a text | - |
| `base64 hello`, `base64 decode aGk=` | Encodes and decodes | - |
| `id`, `whois` | Shows IDs, and what Telegram says about a person | - |
| `.json` as a reply | Shows the raw data of a message, in the bot chat | - |

## Good to know

- What you type is sent to the service in the last column. A dash means that nothing leaves your bot.
- Each service is asked at most 200 times a day.
- Open-Meteo is for non-commercial use only. In Business mode this feature is off at the start.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/information.md-->
