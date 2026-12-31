---
description: "TeleMate does not answer, a command stays in the chat, or a permission is missing? Find the cause and the fix here."
---

# Troubleshooting

Start with `/status` in your bot chat. It shows the connection, pauses, and mistakes in your config file.

## The bot shows my ID and does nothing else

Your ID is not in `ownerIds`, or you did not deploy after adding it. See [step 5 of the installation](/guide/install#_5-tell-telemate-who-you-are).

## Nobody gets an automatic reply

Check these in order:

1. `/status` says that the bot is connected.
2. Replies are not paused. Send `/resume`.
3. You did not write in that chat in the last 30 minutes. TeleMate stays quiet after you write.
4. The person is not muted or ignored.
5. The bot has the permission **Reply to Messages** in Telegram Settings.
6. The chat is among those you chose when you [connected the bot](/guide/connect).

## Someone I know gets no replies

That is normal in Personal and Creator mode. Switch on **Reply to people you know** in the settings, under **Automatic replies**. Away messages always reach them.

## "TeleMate does not have permission"

Open Telegram Settings, find your bot under **Chat Automation** or **Chatbots**, and allow what the message names.

## A command stays in the chat as plain text

- Commands in chats start with a dot, such as `.calc 2+3`. In the bot chat they start with `/`.
- The feature behind it may be off. `/features` shows what is on.
- A command that needs a [key](/features/keys) is hidden until the key is stored.

## A planned message did not arrive

- Planned messages are checked once a minute, so they can be a little late.
- Telegram lets a bot write only to people who wrote in the last 24 hours. Otherwise you get the text to send yourself.
- Run `npx tgcloud tasks` on your computer. It should list the schedule `tick`. If not, run `npm run deploy`.

## Errors about missing tables

Run `npx tgcloud migrate`.

## The bot receives nothing at all

```sh
npx tgcloud webhook
```

If it shows a mismatch, `npx tgcloud webhook sync` repairs it.

## The Mini App is old or missing

Run `npm run deploy`. A plain `npx tgcloud push` uploads the last build and does not make a new one.

## Still stuck?

Ask in the support group [@TelemateSupport](https://t.me/TelemateSupport). Say what you did, what happened, and what `/status` shows.

::: warning Keep your secrets private
Everyone in the group can read what you post. Never share your bot token, access token, service keys, `config.js` or an export. Hide names and messages in screenshots.
:::
