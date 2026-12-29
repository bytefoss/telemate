---
description: "Export your TeleMate settings, people, orders and bookings, restore a backup, and delete the data of one person or everyone."
---

# Export, import and delete

## Export

Send `/export` and tap a file, or open **Settings**, **Backup and export** in the Mini App. The files arrive in your bot chat.

<Shot name="bot-export" alt="The list of files you can export" />

| File | Contains |
|---|---|
| Settings and saved answers | A backup. Keep it private |
| Current mode, to share | Your settings as a mode for others. It contains the texts you wrote, so read it first |
| People, forms and orders, bookings, statistics | Tables (CSV) for Excel or Google Sheets |

[Service keys](/features/keys) are never included.

## Import

Send a backup or mode file to your bot. It shows what the file would change, and nothing happens until you tap **Import**.

<Shot name="bot-import" alt="The bot lists what a file contains, with an Import button" caption="Here someone imports a mode. A backup looks the same." />

Settings and saved answers with the same name are replaced. Everything else stays.

## See and delete stored data

| Command | What it does |
|---|---|
| `/privacy` | Shows what is stored, and which features use a service |
| `/privacy @asha` | Deletes everything about one person |
| `/privacy delete everything` | Deletes everything except your connection |

The last two ask first and can't be undone.

<Shot name="bot-privacy" alt="The answer to /privacy" />

[What is stored and for how long](/reference/privacy)
