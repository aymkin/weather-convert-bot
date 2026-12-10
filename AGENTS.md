# 12-bot-in-production

Homework 2 (`notes/w02/hw2-bot-in-production.md`), begun as a copy of step 11 and published as branch `week2` of `aymkin/weather-convert-bot`. `src/` implements specs 01 and 02 (`/start`, `/convert`, `/weather` and the reply to anything else): three layers, Telegram webhook on Hono.

Run from the repo root: `mise run dev 12`. With a tunnel: `mise run tunnel`, then `TUNNEL_URL=https://….trycloudflare.com mise run dev 12`; afterwards `mise run webhook-off`.

## Layout

| Path | Holds |
|---|---|
| `src/` | The code: `index.mjs` and one folder per layer |
| `docs/c4/` | C4 diagrams in PlantUML: the approved design of the implemented code. The component level is the overview `03-component.puml` plus one diagram per scenario, `03-component-<scenario>.puml`; scenarios of one shape share a file, as `/start` and the default reply share `simple-replies`. An element has the same alias, name and technology in every file |
| `docs/specs/` | Business specs in Russian: what the bot should do. Change one only on the business's decision, and keep the old wording beside the new one, struck through, with the date, the reason and who decided |
| `docs/use-cases/user/` | Use case diagrams drawn from the specs with the course skill `in-arch-use-case-diagrams`: the user and the bot as one black box, one file per scenario. Another role gets its own folder next to `user/` |

## Layers

| Folder | Responsibility | Object |
|---|---|---|
| `src/presentation/` | How the app is driven and what the user reads: HTTP server, webhook route, registering the webhook, one presenter per scenario | `httpServer`, `telegramWebhookRouter`, `startGreetingPresenter`, `convertCurrencyPresenter`, `getWeatherPresenter`, `unrecognizedMessagePresenter` |
| `src/application/` | Business scenarios: what the input means, which reply goes to whom, and sending it. One object per scenario | `startGreetingUseCase`, `convertCurrencyUseCase`, `getWeatherUseCase`, `unrecognizedMessageUseCase` |
| `src/adapters/` | External systems over HTTP: Telegram Bot API, Frankfurter, WeatherAPI.com. Knows nothing about message meaning | `telegramApiClient`, `frankfurterApiClient`, `weatherApiClient` |

## Parse, validate, present

- The router **parses** Telegram's format into plain data: the command word, the `@botname` suffix, the words after the command, a decimal comma. What does not parse stays `undefined`: `/convert 12,5 eur rub` → `{ chatId, amount: 12.5, from: "eur", to: "rub" }`, while `/convert abc eur rub` gives `amount: undefined`.
- The use case **validates** meaning (a positive finite amount, the shape of a currency code), calls the adapters and picks the presenter method for the reply.
- The presenter **formats**: one method per business result (`converted`, `cityNotFound`), plain data in, a string out, no I/O and no decisions. Every reply text lives in a presenter, so `src/application/` holds no Russian.
- A presenter is named after its use case: `convertCurrencyUseCase` → `convertCurrencyPresenter` in `src/presentation/convert-currency-presenter.mjs`.

## Dependency rules

- Allowed imports: presentation → application → adapters, plus presentation → adapters.
- presentation calls adapters only for its own input channel (registering the webhook); every action, such as replying, goes through a use case.
- application imports from presentation only its own presenter (`convertCurrencyUseCase` → `convertCurrencyPresenter`): a temporary exception, see Planned evolution. A presenter imports nothing.
- adapters import nothing from the project.
- `src/index.mjs` holds no logic: it only starts the presentation layer.

## Webhook rules

- The webhook route checks `X-Telegram-Bot-Api-Secret-Token` first, in constant time, before reading the update; a mismatch answers 401.
- An edit with text (`edited_message.text`) is routed like a new message: users fix a typo by editing the command they sent (spec 01, FR-1.4). An edit without text, such as a moving live location, gets no reply.
- Every update Telegram sends is acknowledged with a 2xx: also the ones that need no reply (the bot blocked, a channel post) and the ones whose handling failed. A non-2xx makes Telegram retry.
- The webhook is registered only after the port listens; the public address comes from `TUNNEL_URL`, never from code.

## Style

- Plain object literals. No classes, DI, entities, interfaces, gateways, controllers or repository abstractions.
- One object per file, kebab-case file names.
- A use case is named after its scenario file in `docs/use-cases/user/` (`uc-get-weather.puml` → `getWeatherUseCase`) and has `execute(input)`.
- A use case receives the plain data the router parsed (`{ chatId, amount, from, to }`), never a raw Telegram update or unparsed text.
- Tunable values (timeouts, URLs, ports) are fields on the object, not magic constants.

## Adding a feature

- New external call → method on an adapter (or a new adapter file).
- New scenario or a change to bot behaviour → a use case in `src/application/` and its presenter in `src/presentation/`.
- New command → a router case that parses its arguments, plus a use case and a presenter; the greeting and the default reply list it too (spec 02, FR-3 and FR-4).
- New kind of incoming update → routing in `src/presentation/`.

## Planned evolution

The course replaces the presenter exception with ports: a use case gets its reply channel from outside instead of importing `telegramApiClient` and its presenter, and `chatId` becomes a channel-neutral `recipientId`. Until the course gets there, the rules above hold.
