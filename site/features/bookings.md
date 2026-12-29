---
description: "Let people book a free time in your Telegram chat. They choose a service, a day and a time, and you both get a reminder."
---

# Bookings

People choose a service, a day and a free time. You both get a reminder.

<div class="shot-row">
<Shot name="chat-booking" alt="A visitor chose a service and a day and now picks a free time" caption="Their side." />
<Shot name="bot-booking" alt="The bot reports the new booking" caption="Your side." />
</div>

## Set it up

1. Switch **Bookings** on in `/features`. In Personal mode it is under **More features**.
2. Add at least one **service** with its length in minutes. A price is optional.
3. Set your [opening hours](/features/opening-hours), or give bookings their own hours under **Weekly hours, when different**.

<Shot app name="app-services" alt="The editor for services in the Mini App" />

People open the menu with `book`, `booking` or `appointment`. You can send it in a chat with `.book`.

## How it works

- Two people can't book overlapping times, even if they tap at the same moment.
- People see their own bookings and can cancel them.
- You are told about each new and cancelled booking. `/bookings` lists the coming ones, and you can cancel there too.
- You and the person get a reminder 2 hours before. Theirs is only sent if they wrote in the last 24 hours.

At the start, a booking needs 1 hour of notice, can be up to 14 days ahead, and one person can have 3 open bookings.

## Good to know

All services share one calendar, so this suits one person, not a team. TeleMate doesn't connect to other calendars.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/bookings.md-->
