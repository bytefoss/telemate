---
description: "Type a dot and a word in any private Telegram chat, and TeleMate does the rest. How commands work and who can use them."
---

# Using commands

Type a dot and a word in any private chat, and TeleMate does something for you. Only your own commands work. The other person can't use them.

<Shot name="chat-command" alt="A command in a chat is replaced by its result" caption="You type .calc and your message turns into the result." />

## Two ways to type them

| Where | Starts with | Example |
|---|---|---|
| In a chat | `.` | `.get bank` |
| In your bot chat | `/` | `/get @asha bank` |

In the bot chat, add the username when the command is about a person.

::: warning The other person may briefly see a command
It is edited or removed right after you send it, but they may catch it. If that matters, use the bot chat.
:::

Commands that only concern you, such as `.tag` or `.memo`, answer in your bot chat.

## Help

`/help` lists every command that is on. `/help afk` explains one, with an example.

<Shot name="bot-help" alt="The answer to /help" />

## Control TeleMate

| Command | What it does |
|---|---|
| `pause`, `pause 2h` | Stops automatic replies: `.pause` in this chat, `/pause` everywhere |
| `resume` | Starts them again |
| `/status` | Shows the connection, what is on, and mistakes in the config file |
| `/settings`, `/features`, `/mode` | Change settings, features and the mode |
| `/cancel` | Stops editing a setting |

## Change how commands work

- **Command prefix:** use `!` or another symbol instead of the dot.
- **Where results appear:** replace your command message, delete it and send the result, or answer only in the bot chat.
- **Other names for commands:** `.away` already means `.afk`.
- **Your own commands:** a short word that sends a text, for example `.upi` for your payment details.

<!--@include: ../.settings/group-commands.md-->

[All commands](/reference/commands)
