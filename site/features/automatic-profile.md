---
description: "Keep your Telegram name or bio up to date from a template, with the time, your away status or your current song."
---

# Automatic profile

Keeps your name or bio current from a template, for example with the time, your away status or your current song.

::: warning
Everyone can see your profile. Think about what your status says.
:::

## Set it up

1. Allow the bot to edit your name, bio and photo in Telegram Settings.
2. Open **Automatic profile** in `/features` or the Mini App.
3. Write a template for your first name, your bio, or both:

   ```
   {status} | {next}
   ```

4. Switch it on.

| Variable | Becomes |
|---|---|
| `{name}` | Your own first name |
| `{date}`, `{time}` | Now, in your timezone |
| `{status}` | The reason you gave with `/afk` |
| `{next}` | Your own texts, one after another |
| `{song}` | Your current song on Last.fm. Needs a [key](/features/keys) and a Last.fm Pro account, for personal use only |

The profile changes every 60 minutes, or as often as every 15.

## Rotate photos

Send a photo to your bot and reply to it with `/profilephoto`. You can add up to 20. `/profilephoto off` removes them all from the rotation.

## Get your own profile back

```
/revert
```

This switches the feature off and restores your own name and bio.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/profile.md-->
