---
description: "Show a small catalogue with prices in your Telegram chats, take orders with buttons and tell customers about the status."
---

# Catalogue and orders

Shows your items as buttons and takes orders in the chat.

::: warning No payments
TeleMate takes no payments and doesn't count your stock. It collects the order, and you arrange the rest.
:::

## What people see

1. They send a word such as `catalogue`, `order` or `price list`.
2. They open an item, with its price, description and photo.
3. They tap **Order**, give the amount and an optional note, and confirm.

<div class="shot-row">
<Shot name="chat-catalogue" alt="A visitor opens the catalogue and sees three items with prices" />
<Shot name="chat-order" alt="The visitor orders and confirms" />
</div>

## Add your items

In the Mini App, open **Settings**, **Features**, **Catalogue and orders**, **Add item**. Each item has a name and, if you want, a price, a [formatted description](/features/rich-messages) and the web address of a photo.

<Shot app name="app-items" alt="The editor for catalogue items in the Mini App" />

## Handle orders

A new order arrives in your bot chat. Tap a status to set it: accepted, ready, done or declined. The person is told if they wrote in the last 24 hours.

<Shot name="bot-order" alt="A new order in the bot chat with status buttons" />

- `/orders` lists all orders, newest first.
- `.catalogue` sends the catalogue in a chat.
- You can change the statuses to your own words.
- `/export` gives you all orders as a table.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/orders.md-->
