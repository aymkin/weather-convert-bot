# 12-bot-in-production

Homework 2 (`notes/w02/hw2-bot-in-production.md`), begun as a copy of step 11 and published as branch `week2` of `aymkin/weather-convert-bot`. `src/` implements specs 01–06 (`/start`, `/convert`, `/weather`, `/joke`, `/dog`, `/fact`, the reply to anything else and the command menu) and `GET /health`: three layers, Telegram webhook on Hono.

Run from the course repo root: `mise run dev 12`, which gets the secrets from 1Password through fnox. With a tunnel: `mise run tunnel`, then `TUNNEL_URL=https://….trycloudflare.com mise run dev 12`; afterwards `mise run webhook-off`. Outside the course repo (the published `week2`), `mise run dev` in this folder reads the secrets from `.env`, a copy of `.env.example` filled with your own dev bot's values.

## Layout

| Path | Holds |
|---|---|
| `src/` | The code: `index.mjs`, `config.mjs` and one folder per layer |
| `mise.toml` | Node version, `.env` loading and the `dev` and `start` tasks for running this folder on its own |
| `render.yaml` | Render Blueprint of the production web service: build and start commands, `/health` check, a build filter so a docs-only push does not redeploy, the variables with their values and the production bot's secrets as `sync: false` (their values live only in Render) |
| `.env.example` | The secrets the app reads, without values; `.env` and `.env.local` stay out of git |
| `docs/c4/` | C4 diagrams in PlantUML: the approved design of the implemented code. The component level is the overview `03-component.puml` plus one diagram per scenario, `03-component-<scenario>.puml`; scenarios of one shape share a file, as `/start` and the default reply share `simple-replies`. Deployment has two diagrams: `04-deployment-local.puml` (a laptop and a tunnel) and `04-deployment-production.puml` (Render). An element has the same alias, name and technology in every file |
| `docs/specs/` | Business specs in Russian: what the bot should do. Change one only on the business's decision, and keep the old wording beside the new one, struck through, with the date, the reason and who decided |
| `docs/use-cases/user/` | Use case diagrams drawn from the specs with the course skill `in-arch-use-case-diagrams`: the user and the bot as one black box, one file per scenario. Another role gets its own folder next to `user/` |

## Layers

| Folder | Responsibility | Object |
|---|---|---|
| `src/presentation/` | How the app is driven and what the user reads: HTTP server, `GET /health`, webhook route, registering the webhook and the command menu, one presenter per scenario | `httpServer`, `telegramWebhookRouter`, `commandMenuPresenter`, `startGreetingPresenter`, `convertCurrencyPresenter`, `getWeatherPresenter`, `getJokePresenter`, `getDogPhotoPresenter`, `getFactPresenter`, `unrecognizedMessagePresenter` |
| `src/application/` | Business scenarios: what the input means, which reply goes to whom, and sending it. One object per scenario | `startGreetingUseCase`, `convertCurrencyUseCase`, `getWeatherUseCase`, `getJokeUseCase`, `getDogPhotoUseCase`, `getFactUseCase`, `unrecognizedMessageUseCase` |
| `src/adapters/` | External systems over HTTP: Telegram Bot API, Frankfurter, WeatherAPI.com, JokeAPI, Dog CEO, Useless Facts. Knows nothing about message meaning | `telegramApiClient`, `frankfurterApiClient`, `weatherApiClient`, `jokeApiClient`, `dogCeoApiClient`, `uselessFactsApiClient` |

## Parse, validate, present

- The router **parses** Telegram's format into plain data: the command word, the `@botname` suffix, the words after the command, a decimal comma. What does not parse stays `undefined`: `/convert 12,5 eur rub` → `{ chatId, amount: 12.5, from: "eur", to: "rub" }`, while `/convert abc eur rub` gives `amount: undefined`.
- The use case **validates** meaning (a positive finite amount, the shape of a currency code), calls the adapters and picks the presenter method for the reply.
- The presenter **formats**: one method per business result (`converted`, `cityNotFound`), plain data in, a string out, no I/O and no decisions. Every reply text lives in a presenter, so `src/application/` holds no Russian.
- A reply that is not text is sent by the use case too: `getDogPhotoUseCase` passes the image URL to `telegramApiClient.sendPhoto(chatId, url)`, and when Telegram refuses it (`ok: false` or a failed call) it sends the presenter's text instead (spec 04). The presenter holds only texts; a photo has no caption.
- A presenter is named after its use case: `convertCurrencyUseCase` → `convertCurrencyPresenter` in `src/presentation/convert-currency-presenter.mjs`.

## Dependency rules

- Allowed imports: presentation → application → adapters, plus presentation → adapters.
- presentation calls adapters only for its own input channel (registering the webhook, setting the command menu); every action, such as replying, goes through a use case.
- application imports from presentation only its own presenter (`convertCurrencyUseCase` → `convertCurrencyPresenter`): a temporary exception, see Planned evolution. A presenter imports nothing.
- adapters import nothing from the project.
- `src/index.mjs` holds no logic: it only starts the presentation layer.
- `src/config.mjs` is the only file that reads `process.env`: any layer may import `config` from it, and it imports nothing. It keeps two groups apart:
  - `config.secrets` (`TELEGRAM_TOKEN`, `WEBHOOK_SECRET`, `WEATHER_API_KEY`) give access: never in git, never in a log line, required. A new secret goes into `config.secrets` and `.env.example` together, and on Render into `render.yaml` with `sync: false`.
  - `config.variables` (`PORT`, `TUNNEL_URL` or `RENDER_EXTERNAL_URL`) only tune the run for its environment: safe to log, set by the host or on the command line, not in `.env`. The public address is required; `PORT` defaults to 3002.
  - At import `config.mjs` checks every value, presence and format, and throws one error listing every problem by the environment variable's name, never quoting a value. A new secret or variable gets its rule there.

## Adapter rules

- An adapter tells a business result from an outage by the body, not by the status alone, and throws an error with a `code` for the business result: JokeAPI answers an unknown category, or one without safe jokes, with HTTP 400 and `error: true`, which is `NO_JOKES` (spec 03); any other non-2xx, a body that is not JSON or lacks the fields, or the timeout is an error without a code, which the use case turns into "service unavailable".
- A value from the user goes into a URL through `encodeURIComponent` or `URLSearchParams`, never pasted in raw.
- Every call has `timeoutMs` (5 s for the content services, 10 s for Telegram).

## HTTP rules

- `GET /health` answers 200 `{"status":"ok"}` from `httpServer`: no secret check, no outside call and no configuration value in the body. It only shows the process is up; the course mentor and the host check it.

## Webhook rules

- The webhook route checks `X-Telegram-Bot-Api-Secret-Token` first, in constant time, before reading the update; a mismatch answers 401.
- An edit with text (`edited_message.text`) is routed like a new message: users fix a typo by editing the command they sent (spec 01, FR-1.4). An edit without text, such as a moving live location, gets no reply.
- A service message (`group_chat_created`, `new_chat_members`, `pinned_message` and the like in `serviceMessageFields`) gets no reply: Telegram wrote it, not a person (spec 01, FR-1.4, 10 Dec).
- Every update Telegram sends is acknowledged with a 2xx: also the ones that need no reply (the bot blocked, a channel post) and the ones whose handling failed. A non-2xx makes Telegram retry.
- After the port listens `httpServer` sets the command menu with `setMyCommands` at every start (spec 06); a failure is only logged.
- The webhook is registered only after the port listens; the public address is `config.variables.publicUrl`, `TUNNEL_URL` locally or Render's `RENDER_EXTERNAL_URL`, never from code. Every environment has its own bot, so its own secrets: a local run talks only to the dev bot, Render only to the production bot, and neither touches the other's webhook.

## Style

- Plain object literals. No classes, DI, entities, interfaces, gateways, controllers or repository abstractions.
- One object per file, kebab-case file names.
- A use case is named after its scenario file in `docs/use-cases/user/` (`uc-get-weather.puml` → `getWeatherUseCase`) and has `execute(input)`.
- A use case receives the plain data the router parsed (`{ chatId, amount, from, to }`), never a raw Telegram update or unparsed text.
- Tunable values (timeouts, URLs, ports) are fields on the object, not magic constants.

## Adding a feature

- New external call → method on an adapter (or a new adapter file).
- New scenario or a change to bot behaviour → a use case in `src/application/` and its presenter in `src/presentation/`.
- New command → a router case that parses its arguments, plus a use case and a presenter; the greeting and the default reply list it too (spec 02, FR-3 and FR-4), and so does `commandMenuPresenter` (spec 06, FR-2).
- New kind of incoming update → routing in `src/presentation/`.

## Planned evolution

The course replaces the presenter exception with ports: a use case gets its reply channel from outside instead of importing `telegramApiClient` and its presenter, and `chatId` becomes a channel-neutral `recipientId`. Until the course gets there, the rules above hold.
