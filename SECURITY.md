# Security

## Report a problem

Please don't open a public issue. Use **Report a vulnerability** under the **Security** tab of this repository. Describe what happens, how to repeat it, and what someone could do with it. Never include real tokens, keys or messages.

Only the latest version gets fixes.

## How TeleMate protects your account

- Only the IDs in `ownerIds` can connect or control the bot. This is checked on every command, button and Mini App request.
- The Mini App identifies you only by data that Telegram has verified.
- Account tools run only when you type a command or tap a button. Rules, saved answers and the AI can't reach them.
- Whatever transfers, spends or deletes in bulk shows what will happen and asks first. Each question works once and for ten minutes.
- Logs contain no message text and no keys.

## What you need to protect

- **The CLI access token** in `.tgcloud/`. Whoever has it can read your database, including service keys. If it leaks, replace it in BotFather.
- **The bot's API token.** TeleMate never asks for it.
- **Service keys.** Telegram Serverless documents no secret storage, so they are in the database as plain text. Use keys with a spending limit.
- **Your Telegram account.** Turn on two-step verification.
