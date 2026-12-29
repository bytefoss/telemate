---
description: "The TeleMate config file explained: the one required setting, and how the file and settings made in Telegram work together."
---

# The config file

`tgcloud/lib/config.js` holds settings in a file. Only `ownerIds` is required, because everything else can be changed from Telegram.

Use the file if you like to keep your settings in one place on your computer. Settings you change in Telegram win over it.

## Example

```js
export const config = {
  ownerIds: [123456789],
  mode: 'business',
  business_name: 'Asha Bakes',
  timezone: 'Asia/Kolkata',

  hours: {
    week: 'mon-sat 09:00-18:00',
  },
  keywords: {
    rules: [
      {
        match: 'contains',
        words: ['price', 'cost'],
        reply: {
          text: 'Hi {first_name}, our price list:',
          buttons: [[{ text: 'Open', url: 'https://example.com/prices' }]],
        },
      },
    ],
  },
  orders: {
    items: [{ name: 'Cake', price: '₹500', description: 'Chocolate, 1 kg' }],
  },
};
```

## Names of settings

The settings tables in this guide show a name such as `away.text`. In the file, that is `text` inside `away`:

```js
away: { text: 'Back soon!' },
```

A text can also be `{ html: '…' }`, for [formatted messages](/features/rich-messages#use-html).

The file `config.example.js` in the project explains every option in a comment.

## After a change

```sh
npm run check
npm run deploy
```

The first command finds mistakes. `/status` in the bot chat shows them too.

::: danger
Never write tokens or keys into this file. [Store keys in the bot chat](/features/keys).
:::
