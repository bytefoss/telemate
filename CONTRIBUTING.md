# Contributing

Thank you for helping. For anything larger than a fix, please open an issue first.

## Start

```sh
npm install
npm run lint
npm test
npm run build
npm run preview
```

None of these needs a bot. The tests use stand-ins for the Telegram SDK, and `npm run preview` shows the Mini App with sample data at http://localhost:5173. The `npx tgcloud` commands `run`, `push` and `migrate` do use your real bot and database.

[AGENTS.md](AGENTS.md) explains the platform and [docs/tgcloud-sdk.md](docs/tgcloud-sdk.md) its SDK.

## Rules

- Plain JavaScript modules in `tgcloud/`, without npm packages. The platform has no timers and no file system.
- Handlers, endpoints and tasks stay thin. The work is in `tgcloud/lib/`.
- Every message to a connected chat goes through `sendAsOwner` in `lib/core/send.js`. It checks the permission and the 24-hour rule.
- Whatever transfers, spends or deletes in bulk goes through `confirm` in `lib/core/confirm.js`.
- Never log message text or keys. Use `logError`.
- Use only documented methods. If something is undocumented, say so in a comment.
- Keep modules readable, with one entry per line in long lists. A virus scanner once mistook a densely written module for malware.
- Every change in behaviour needs a test.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).
- Don't copy code from other userbots. CatUserbot is AGPL-3.0, so please don't open its code while you work on this project.

TeleMate will not get group moderation, mass messages, fake activity, copying of other people's profiles, media downloaders, code execution or plugins loaded from elsewhere.

## Add a feature

1. Describe it in `tgcloud/lib/features/`: ID, settings, commands, and `plan(context)` if it answers people. The comment in `index.js` explains the fields.
2. Add it to the list in `features/index.js`. The order decides who answers first.
3. Add its texts to `locales/en.js`: `feature.<id>.name`, `feature.<id>.about`, `setting.<id>.<name>`.
4. Add it to `config.example.js`, and to `PRIVACY.md` if it stores or sends something.

Menus, help, checks and the Mini App follow from this. For a setting of type `list`, also describe its fields in `app/src/components/list-specs.ts`. The tests tell you what is missing.

## Add a command

1. Write `{ name, run }` in `tgcloud/lib/commands/`. The comment in `index.js` lists the other fields.
2. Add it to `commands` in `index.js`, and its name to the `commands` of its feature.
3. Add `command.<name>` and `example.<name>` to `locales/en.js`, and the name to the README.

If it asks another service, use `lookup` in `lib/services/` and set `slow: true`.

## The guide

The website is in `site/`, made with [VitePress](https://vitepress.dev). It has its own packages:

```sh
cd site
npm install
npm run dev
```

The tables of settings and commands come from the code. After changing a setting or command, run `npm run settings` in `site/`. Pictures are in `site/public/shots/`. Use invented people, and hide usernames, IDs and phone numbers.

## Add a mode

You can make a mode without code: `/mode save <name>`, then `/export`. For a built-in one, add its ID to `MODES` in `lib/settings/ownmodes.js`, its values to `modes: { … }` in the settings it changes, and the texts `choice.<id>` and `people.<id>`.

## Add a language

Copy `locales/ml.js` to a new file, translate the values, and add it to `locales/index.js` and as `choice.<code>` to `locales/en.js`. Only texts that other people see are translated. Keep `{variables}` as they are.

The Malayalam texts still need a check by a native speaker.

## Add an AI provider

A service with an OpenAI-compatible API needs no code: set `provider: 'openai'`, `base_url` and `model`. For another one, add it to `lib/services/ai.js`, to the choices of `ai.provider` in `features/ai.js` and to `KEYED` in `lib/services/secrets.js`. Add tests for a refused key, a rate limit and an empty answer.
