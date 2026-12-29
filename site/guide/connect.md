---
description: "Connect the TeleMate bot to your Telegram account with Chat Automation, choose its chats, and see what each permission is used for."
---

# Connect your account

Connecting is what lets your bot read and answer your private chats. You can disconnect it at any time.

## Add the bot

1. Open **Telegram Settings**.
2. Look for **Chat Automation** or **Chatbots**. In Telegram Desktop it is under **My Account**, **Edit Info**. The name and place differ between apps.
3. Enter the username of your bot and add it.
4. Choose the chats it may use. You can start with all private chats, or leave some out.
5. Choose its permissions. The table below shows what each one is for.

Your bot then writes "TeleMate is connected to your account."

<Shot name="telegram-connect" alt="Telegram Settings with the connected bot, its chats and its permissions" caption="The page in Telegram Desktop. On phones it looks a little different." />

## Permissions

Give only what you use. TeleMate checks a permission right before it needs it. If one is missing, it skips the action and tells you.

| Permission in Telegram | Used for |
|---|---|
| Read Messages | Seeing what people write. Everything needs it |
| Reply to Messages | All replies and commands. Without it, TeleMate only listens |
| Delete Sent Messages | `.del`, `.purge`, `.sdm`, and removing your command messages |
| Delete Received Messages | `.del` and `.purge` for messages of the other person |
| Mark Messages as Read | `.read` |
| Manage Profile: name, bio, photo, username | [Automatic profile](/features/automatic-profile) and some [account tools](/features/account-tools) |
| Manage Gifts and Stars | `/gifts` and `/stars` |
| Manage Stories | `/story`, `/editstory` and `/stories` |

For a start, the ones under **Manage Messages** are enough.

## Check it

Send `/status` to your bot. It shows the connection, whether automatic replies are on, your mode, and mistakes in your config file.

<Shot name="bot-status" alt="The answer to /status with the connection, automatic replies and mode" />

[Your first five minutes](/guide/first-steps)
