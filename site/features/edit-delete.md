---
description: "Correct a word, delete one message or clean up many at once in a Telegram chat with short TeleMate commands."
---

# Edit and delete

Clean up a chat with a short command. All of these work only in the chat itself.

| Command | What it does |
|---|---|
| `.del` as a reply | Deletes the message you reply to |
| `.purge` as a reply | Deletes everything from that message until now, on both sides |
| `.purgeme 5` | Deletes your last 5 messages |
| `.sed teh/the` as a reply | Corrects your own message |

When more than one message would go, your bot asks first.

<Shot name="bot-purge" alt="The bot asks before it deletes several messages" />

## What it needs

`.del`, `.purge` and `.purgeme` need the permissions **Delete Sent Messages** and, for messages of the other person, **Delete Received Messages** in Telegram Settings. `.sed` only needs **Reply to Messages**.

## Limits

- TeleMate knows messages from the last 2 days, and only since it was connected.
- It deletes up to 100 messages at once.
- Deleted messages are gone for both of you, and this can't be undone.
