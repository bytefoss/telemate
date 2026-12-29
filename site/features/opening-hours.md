---
description: "Tell people on Telegram when you are closed and when you open again. Set weekly hours, breaks and holidays."
---

# Opening hours

Tells people that you are closed, and when you open again.

## Set your week

Send `/hours` to your bot, or open the feature in the Mini App, and enter your **Weekly hours**:

```
mon-fri 09:00-18:00; sat 10:00-13:00, 14:00-16:00
```

- Separate days with a semicolon, and several times on one day with a comma.
- Days you leave out are closed.
- Hours past midnight work: `fri 18:00-02:00`.

<Shot app name="app-hours" alt="The settings of Opening hours in the Mini App" />

## Add holidays

Enter the dates under **Holidays**. A name is optional:

```
2027-01-26 Republic Day; 2027-08-15
```

On these days you are closed, and the reopening time skips them.

## Good to know

- Each person hears once that you are closed, not after every message.
- `{hours}` puts your weekly hours into any text.
- [Bookings](/features/bookings) use the same hours, unless you give them their own.
- If you are away as well, the [away message](/features/away) comes first.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/hours.md-->
