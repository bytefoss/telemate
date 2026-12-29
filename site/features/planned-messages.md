---
description: "Schedule Telegram messages, follow up only if someone stays silent, or send a message that deletes itself after a few minutes."
---

# Planned and temporary messages

Send something later, only if someone stays silent, or only for a few minutes.

## Send later

```
.schedule 18:00 Call me when you are home
```

| You write | It is sent |
|---|---|
| `schedule 18:00 Call me` | At the next 18:00 |
| `schedule 2h Call me` | In two hours |
| `schedule 2027-01-26 09:00 Happy Republic Day` | On that day |
| `schedule daily 09:00 Good morning` | Every day |

<Shot name="bot-schedule" alt="The bot confirms a planned message" />

- To plan a message with headings, tables or pictures, open the person in the Mini App and choose [**Write a message**](/features/rich-messages#write-to-one-person).
- `schedule list` shows what is planned. The Mini App shows it under **Work**.
- `schedule cancel 4` removes number 4.

## Follow up

```
.followup 2h Any news?
```

The message is sent after two hours, but only if the person hasn't written by then.

## Messages that delete themselves

```
.sdm 10m The code is 42
```

The message is deleted after 10 minutes. The longest time is 47 hours. This needs the permission **Delete Sent Messages**.

<Shot name="chat-sdm" alt="A message that deletes itself" caption="It looks like any other message and is gone after 10 minutes." />

::: warning
The person can still read, copy or photograph it before it is gone.
:::

## Good to know

- Times are in your timezone. TeleMate checks once a minute, so a message can be up to a minute late.
- Telegram allows a planned message only if the person wrote in the 24 hours before. Otherwise you get the text to send yourself.
- If a message is more than an hour late, TeleMate asks you to send it yourself, because the text may no longer be right.
