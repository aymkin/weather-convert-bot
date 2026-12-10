import { timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { startGreetingUseCase } from "../application/start-greeting-use-case.mjs";
import { convertCurrencyUseCase } from "../application/convert-currency-use-case.mjs";
import { getWeatherUseCase } from "../application/get-weather-use-case.mjs";
import { getJokeUseCase } from "../application/get-joke-use-case.mjs";
import { getDogPhotoUseCase } from "../application/get-dog-photo-use-case.mjs";
import { getFactUseCase } from "../application/get-fact-use-case.mjs";
import { unrecognizedMessageUseCase } from "../application/unrecognized-message-use-case.mjs";

const secret = process.env.WEBHOOK_SECRET;
if (!secret) {
  throw new Error("WEBHOOK_SECRET is not set: run `mise run dev <step>`, fnox reads it from 1Password (see the root fnox.toml)");
}
const expectedSecret = Buffer.from(secret);

// what Telegram writes into a group on its own: no person sent these, so they get no reply (spec 01, FR-1.4, 10 Dec)
const serviceMessageFields = [
  "group_chat_created",
  "supergroup_chat_created",
  "new_chat_members",
  "left_chat_member",
  "new_chat_title",
  "new_chat_photo",
  "delete_chat_photo",
  "pinned_message",
  "migrate_to_chat_id",
  "migrate_from_chat_id",
  "message_auto_delete_timer_changed",
];

// constant-time comparison: the response time must not reveal how many characters matched
function isTelegramSecret(header) {
  const given = Buffer.from(header ?? "");
  return given.length === expectedSecret.length && timingSafeEqual(given, expectedSecret);
}

// "/Convert@MyBot   12,5  EUR RUB " → { command: "/convert", words: ["12,5", "EUR", "RUB"] }:
// case, the bot's name and extra spaces do not matter (spec 01, FR-1.1 – FR-1.3); a message without text gives no command
function parseCommand(text) {
  const [first, ...words] = (text ?? "").trim().split(/\s+/);
  // shortcut: "@name" is dropped unchecked; with the group privacy mode on, a command for another bot never reaches this one
  return { command: first.toLowerCase().replace(/@.*/, ""), words };
}

// ["12,5", "eur", "rub"] → { amount: 12.5, from: "eur", to: "rub" }: what does not parse stays undefined,
// and whether the values make sense is the use case's call
function parseConvertWords(words) {
  if (words.length !== 3) return {};
  const [amountWord, from, to] = words;
  // a fraction after a dot or a comma: 12.5 and 12,5 (spec 01, FR-3)
  const amount = /^\d+(?:[.,]\d+)?$/.test(amountWord) ? Number(amountWord.replace(",", ".")) : undefined;
  return { amount, from, to };
}

// ["programming"] → { category: "programming", extra: undefined }; ["programming", "please"] → extra: "please",
// which the use case reads as a wrong format (spec 03, FR-2.5); no words leave both undefined
function parseJokeWords(words) {
  const [category, ...rest] = words;
  return { category, extra: rest.length ? rest.join(" ") : undefined };
}

// the first word picks the scenario; a new command is one more case here, plus its use case and presenter (spec 01, NFR-5)
function routeMessage(message) {
  const chatId = message.chat.id;
  const { command, words } = parseCommand(message.text);

  switch (command) {
    case "/start":
      return startGreetingUseCase.execute({ chatId, firstName: message.from?.first_name });
    case "/convert":
      return convertCurrencyUseCase.execute({ chatId, ...parseConvertWords(words) });
    case "/weather":
      // every word is the city, so a name of several words works: "New York" (spec 02, FR-2.1)
      return getWeatherUseCase.execute({ chatId, city: words.join(" ") || undefined });
    case "/joke":
      return getJokeUseCase.execute({ chatId, ...parseJokeWords(words) });
    // /dog and /fact take no arguments: the words after them are ignored (spec 04 and 05, FR-2)
    case "/dog":
      return getDogPhotoUseCase.execute({ chatId });
    case "/fact":
      return getFactUseCase.execute({ chatId });
    default:
      // plain text, an unknown command, a sticker or a photo
      return unrecognizedMessageUseCase.execute({ chatId });
  }
}

// mounted under /telegram in httpServer, so this route is POST /telegram/webhook
export const telegramWebhookRouter = new Hono();

telegramWebhookRouter.post("/webhook", async (c) => {
  // the address is public, so anyone can POST here: check the secret before reading the update
  if (!isTelegramSecret(c.req.header("X-Telegram-Bot-Api-Secret-Token"))) {
    return c.json({ message: "Unauthorized" }, 401);
  }

  // Telegram always sends JSON; a body that is not JSON is logged and acknowledged like any update, so it cannot crash the route
  const update = await c.req.json().catch(() => null);
  if (!update) {
    console.error("Webhook body is not a JSON update");
    return c.json({});
  }
  console.log(JSON.stringify(update, null, 2));

  // an edited text is answered like a new message (spec 01, FR-1.4); an edit without text, such as a moving live location,
  // an update without a message, such as the user blocking the bot, and a service message get no reply
  const message = update.message ?? (update.edited_message?.text ? update.edited_message : undefined);
  if (message && !serviceMessageFields.some((field) => field in message)) {
    try {
      await routeMessage(message);
    } catch (error) {
      // a bug or an unreachable Telegram must not become a 500: Telegram would deliver the same update again and again (spec 01, NFR-1)
      console.error(`Update ${update.update_id} failed:`, error);
    }
  }

  // any 2xx tells Telegram the update is delivered; anything else makes it retry later
  return c.json({});
});
