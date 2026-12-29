---
description: "Some TeleMate features need a key from another service. See which ones, where to get a key, and how to store or delete it."
---

# Service keys

Some features use a service where you need an account of your own. The key you get there tells the service who you are. You pay for your use there, if it costs anything.

| Service | Name in `/key` | Used for |
|---|---|---|
| [Anthropic](https://platform.claude.com) | `anthropic` | AI replies and AI commands |
| [OpenAI](https://platform.openai.com/api-keys) or a compatible service | `openai` | AI replies and AI commands, `imagine`, `stt` |
| [ElevenLabs](https://elevenlabs.io) | `elevenlabs` | `tts` |
| [Photoroom](https://docs.photoroom.com/getting-started/introduction) | `photoroom` | `rmbg` |
| [OMDb](https://www.omdbapi.com/apikey.aspx) | `omdb` | `movie` |
| [Last.fm](https://www.last.fm/api/account/create) | `lastfm` | `{song}` in the automatic profile |

## Store a key

1. Get the key from the service.
2. Send it to your bot, never to anyone else:

   ```
   /key omdb YOUR_KEY
   ```

3. TeleMate stores the key and deletes your message. It never shows the key again.

`/key` alone shows which keys are stored. `/key omdb off` removes one. The Mini App lists them under **Service keys**.

## Keep your keys safe

::: warning
Telegram Serverless has no special storage for secrets. Keys are kept in your bot's database, where anyone with your CLI access token can read them. Use keys with a spending limit.
:::

Keys are never exported, logged or put into a backup. Never write them into `config.js`.

Read the terms of a service before you use it for a business. Last.fm, for example, allows only personal use.
