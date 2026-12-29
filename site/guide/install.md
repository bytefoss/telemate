---
description: "Install TeleMate step by step on your own Telegram bot. It runs on Telegram Serverless, so you need a computer for the setup but no server."
---

# Install it

You put TeleMate on a bot of your own. You need a computer for the installation. After that, a phone is enough.

## What you need

- A Telegram account. [Telegram Premium is not required](https://core.telegram.org/api/bots/connected-business-bots).
- [Node.js](https://nodejs.org) 22.15 or newer. To check, run `node --version` in a terminal.
- [Git](https://git-scm.com), to download the code and later updates.

## 1. Create your bot

1. In Telegram, open [@BotFather](https://t.me/BotFather) and create a new bot. Choose any name. Its username must end in `bot`.
2. Open the settings of the new bot in BotFather.
3. Turn on **Secretary Mode**. It allows the bot to be connected to an account.
4. Turn on **Serverless**. It gives the bot a place to run.

## 2. Download TeleMate

Open a terminal in the folder where you want to keep the code and run:

```sh
git clone https://github.com/bytefoss/telemate.git
cd telemate
npm install
npm run setup
```

`npm run setup` creates your own config file, `tgcloud/lib/config.js`. Git ignores this file, so your settings are never published with the code.

## 3. Link the code to your bot

```sh
npx tgcloud login
```

The command asks for an access token. In BotFather, open your bot, then **Serverless**, then **CLI Access**, and copy the token from there. This is not the bot's API token.

::: danger Keep this token secret
Whoever has it can change your bot and read its database. Don't send it to anyone and don't show it in a screenshot.
:::

## 4. Deploy and create the database

```sh
npm run deploy
npx tgcloud migrate
```

The first command builds the Mini App and uploads everything. At the end it prints the address of your Mini App, so keep it for step 6. The second command creates the database tables. It shows what it will do and asks you first.

## 5. Tell TeleMate who you are

1. Send your bot `/start`. It answers with your Telegram ID, which is a number.
2. Open `tgcloud/lib/config.js` and put the number in `ownerIds`:

   ```js
   ownerIds: [123456789],
   ```

3. Deploy again:

   ```sh
   npm run deploy
   ```

4. Send `/start` once more and choose a mode. You can switch later.

Only the people in `ownerIds` can connect or control the bot.

## 6. Add the Mini App button

In BotFather, open your bot's settings and set the address from step 4 as its menu button or Mini App. An **Open** button then appears in your bot chat.

## 7. Connect the bot to your account

The bot is ready but can't see your chats yet. [Connect your account](/guide/connect)
