# 07-hono-bot-3-layers

Echo bot from step 03 with the same three layers, driven by a Telegram webhook on Hono instead of polling.
Only `presentation/` changed against step 03; `application/` is identical, `adapters/` gained `setWebhook`.

Run from the repo root: `mise run dev 07`. With a tunnel: `mise run tunnel`, then `TUNNEL_URL=https://….trycloudflare.com mise run dev 07`; afterwards `mise run webhook-off`.

## Layers

| Folder | Responsibility | Object |
|---|---|---|
| `presentation/` | How the app is driven: HTTP server, webhook route, registering the webhook. Maps raw Telegram updates to plain data | `httpServer`, `telegramWebhookRouter` |
| `application/` | Business scenarios: what the bot does in reply. One object per scenario | `echoMessageUseCase` |
| `adapters/` | External systems: Telegram Bot API over HTTP. Knows nothing about message meaning | `telegramApiClient` |

## Dependency rules

- Allowed imports: presentation → application → adapters, plus presentation → adapters.
- presentation calls adapters only for its own input channel (registering the webhook); every action, such as replying, goes through a use case.
- application never imports presentation. adapters import nothing from the project.
- `index.mjs` holds no logic: it only starts the presentation layer.

## Webhook rules

- The webhook route checks `X-Telegram-Bot-Api-Secret-Token` first, in constant time, before reading the update; a mismatch answers 401.
- Every update Telegram sends is acknowledged with a 2xx, also the ones that need no reply (edits, reactions); a non-2xx makes Telegram retry.
- The webhook is registered only after the port listens; the public address comes from `TUNNEL_URL`, never from code.

## Style

- Plain object literals. No classes, DI, entities, interfaces, gateways, controllers or repository abstractions.
- One object per file, kebab-case file names.
- A use case is named `<action>UseCase` and has `execute(input)`.
- A use case receives plain data (`{ chatId, text, messageId }`), never a raw Telegram update.
- Tunable values (prefix, delays, ports) are fields on the object, not magic constants.

## Adding a feature

- New external call → method on an adapter (or a new adapter file).
- New scenario or a change to bot behaviour → a use case in `application/`.
- New kind of incoming update → routing in `presentation/`.
