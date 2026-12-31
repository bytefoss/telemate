---
description: "How to update TeleMate to a newer version, disconnect it from your Telegram account, or remove it with all its data."
---

# Update or remove it

## Update

In the project folder, run these four commands:

```sh
git pull
npm install
npm run deploy
npx tgcloud migrate
```

New versions are announced in [@TelemateUpdates](https://t.me/TelemateUpdates).

Your settings, people and saved answers stay. The last command changes the database only if the new version needs it, and asks you first.

## Pause it

Send `/pause` to stop all automatic replies, or `/pause 2h` for two hours. `/resume` starts them again. Urgent alerts still arrive.

## Disconnect it

In Telegram Settings, under **Chat Automation** or **Chatbots**, remove the bot. It can no longer see your chats. Its database stays, so you can connect it again later.

## Remove everything

1. If you use the [automatic profile](/features/automatic-profile), send `/revert` to get your own name and bio back.
2. Send `/export` if you want to keep your data.
3. Send `/privacy delete everything`. It deletes all stored data except the connection, and asks first.
4. Disconnect the bot in Telegram Settings.
5. Delete the bot in [@BotFather](https://t.me/BotFather) if you no longer need it.

These steps don't delete the copies in a [message log](/features/message-log) chat. Delete that chat yourself.
