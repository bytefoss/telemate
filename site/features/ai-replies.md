---
description: "Let AI answer Telegram questions from the facts you give it. Start with suggestions that you approve, using your own key."
---

# AI replies

Answers questions when no rule, form or saved answer fits. It uses your own account with an AI service, and the facts you give it.

## Two ways

- **Suggested to you first:** you get the answer in your bot chat, with buttons to send it, write another one or dismiss it. This is how it starts.
- **Automatic:** the AI answers by itself and says that the answer is automatic. You can turn that notice off.

## Set it up

1. Get a key from Anthropic, OpenAI or a compatible service. You pay for your use there.
2. Send it to your bot, for example `/key anthropic YOUR_KEY`. [More about keys](/features/keys)
3. Send `/ai` or open **AI replies** in the Mini App. Choose your **AI service**. For OpenAI and compatible services, also enter the **Model**.
4. Fill in **Knowledge** with facts it may use, for example:

   ```
   We are open Monday to Saturday, 9 to 6.
   Cakes start at 500 rupees and need two days of notice.
   We deliver within 10 km of Kochi.
   ```

5. Fill in **Private instructions** with rules people don't see, such as "Never promise a delivery time".
6. Switch the feature on.

::: warning Tell the people you write with
Recent texts of the chat go to the service you chose. If you switch this on, tell people.
:::

## What it won't do

The AI is told to use only your facts, never to promise or book anything, and to say when it doesn't know. You then get the question, and in automatic mode the person hears that you will reply. An answer that repeats your private instructions is held back.

It can still be wrong, like any AI. Start with suggestions and read a few before you let it answer alone.

## Good to know

- It reads the last 15 messages and makes up to 100 requests a day.
- Recent texts stay in your database for 3 days.
- [Statistics](/features/statistics) lists the questions it couldn't answer.

## Settings

Change these in the bot chat with `/features`, or in the Mini App under **Settings**, **Features**.

<!--@include: ../.settings/ai.md-->
