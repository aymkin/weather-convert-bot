# weather-convert-bot

Telegram bot with `/start`, `/weather`, `/convert` and `/holidays`: the echo bot of course step 07 grown into homework 1. Three layers on Hono, driven by a Telegram webhook.

README.md (in Russian) is the source for running, testing and the environment variables. Its error tables are the spec of every reply to wrong input or a failing service: a changed reply text or a new error case updates them in the same commit.

Inside the course repo, the root mise tasks wrap the README commands and add the secrets from fnox: `mise run dev 08`, `mise run test 08`, `mise run c4 08`.

## Layers

| Folder | Responsibility |
|---|---|
| `presentation/` | How the bot is driven: HTTP server, webhook route, command parser, registering the webhook. Turns a raw Telegram update into plain data |
| `application/` | Use cases: what the bot answers. Each checks its input, calls adapters and composes the reply text |
| `adapters/` | External HTTP APIs: Telegram, WeatherAPI.com, Frankfurter, Nager.Date. They return data; user-facing text lives in use cases |

## Dependency rules

- Imports point down: presentation → application → adapters, plus presentation → adapters for its own input channel (registering the webhook).
- application → application only for shared text: `suggestCommandsUseCase` repeats `greetUserUseCase.commandsHelp`.
- adapters import nothing from the project. `index.mjs` only starts `httpServer`.
- Check: `rg '\.\./presentation' application adapters` and `rg '\.\./application' adapters` print nothing.

## Contracts

- A use case is `<action>UseCase` with `composeReply(input)`, which returns the reply text, and `execute(input)`, which sends it with `telegramApiClient.sendMessage`. Its input is plain data (`{ chatId, city }`), never a raw update.
- Each kind of wrong input gets its own reply that says how to fix it.
- An adapter method returns data on success, `null` when the API answers "no such thing", and throws when the service fails. The use case turns both into a reply and logs the error message.
- Adapter errors name the HTTP status, the API's error code or `error.cause.code`, and leave the URL out: the URLs carry the bot token and the WeatherAPI key.
- Every `fetch` passes `signal: AbortSignal.timeout(this.timeoutMs)`.
- Replies are plain text, sent without `parse_mode`: they echo user input, and stray Markdown or HTML in it would make Telegram reject the message.

## Webhook rules

- The route checks `X-Telegram-Bot-Api-Secret-Token` first, in constant time, before reading the body; a mismatch answers 401.
- An edited message is answered like a new one: Telegram shows the edited text, so the user expects a reply to it.
- Every update gets a 2xx: the ones that need no reply (the user blocking the bot) and the ones whose handling threw. The router catches the error, logs it and calls `reportFailureUseCase`, since a non-2xx makes Telegram deliver the same update again and again.
- In a group the bot answers commands only; hints on plain text and stickers go to private chats.
- The webhook is registered once the port listens; the public address comes from `TUNNEL_URL`.

## Style

- Plain object literals: no classes, DI, entities, interfaces, gateways, controllers or repositories.
- One exported object per file, kebab-case file name, the object named after it: `show-weather-use-case.mjs` → `showWeatherUseCase`.
- Tunable values (timeouts, limits, the target currency) are fields on the object.
- Reply texts in Russian; code, comments and identifiers in English.

## Tests

- `node:test`, a `*.test.mjs` beside each file, no network and no real secrets: modules read the environment on import, and `dummy-env.mjs` overwrites it with fakes (`node --import ./dummy-env.mjs --test`).
- Replace a dependency with `t.mock.method(object, "method", …)` and `fetch` with `t.mock.method(globalThis, "fetch", …)`. That is why code calls an adapter through its object (`weatherApiClient.getCurrentWeather(…)`): a destructured method keeps the original.
- Set the clock with `t.mock.timers.enable({ apis: ["Date"], now })`; production code takes no test-only parameters.
- `assert.rejects(promise, /re/)` matches against `String(error)`, so the pattern starts with `^Error: `.

## Adding a command

1. Adapter method (or a new adapter file), tested for data, `null`, a failing status, a network error and the timeout.
2. Use case in `application/`, tested through `composeReply` for each row of its error table.
3. A `case` in `telegram-webhook-router.mjs` with a route test, and a line in `greetUserUseCase.commandsHelp`.
4. README: the command and its error rows. C4 in `docs/c4/`: a new external system on Context and Container, the use case and the adapter on Component. Re-render with `plantuml -tsvg docs/c4/*.puml`, look at the picture, and commit the SVGs: GitHub shows the SVG, not the `.puml`.

Done when `/start` lists the command, every row of its error table has a test, and README and C4 name it.
