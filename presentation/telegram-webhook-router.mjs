import { timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { telegramCommandParser } from "./telegram-command-parser.mjs";
import { greetUserUseCase } from "../application/greet-user-use-case.mjs";
import { suggestCommandsUseCase } from "../application/suggest-commands-use-case.mjs";
import { showWeatherUseCase } from "../application/show-weather-use-case.mjs";
import { convertCurrencyUseCase } from "../application/convert-currency-use-case.mjs";
import { showHolidaysUseCase } from "../application/show-holidays-use-case.mjs";
import { reportFailureUseCase } from "../application/report-failure-use-case.mjs";

const secret = process.env.WEBHOOK_SECRET;
if (!secret) {
  throw new Error("WEBHOOK_SECRET is not set: the secret Telegram sends with every webhook request (see README)");
}
const expectedSecret = Buffer.from(secret);

// constant-time comparison: the response time must not reveal how many characters matched
function isTelegramSecret(header) {
  const given = Buffer.from(header ?? "");
  return given.length === expectedSecret.length && timingSafeEqual(given, expectedSecret);
}

// Maps a Telegram message to plain data and hands it to the use case of its command
async function handleMessage(message) {
  const chatId = message.chat.id;
  const parsed = telegramCommandParser.parse(message.text);

  if (!parsed) {
    // a group also delivers chatter and service messages: hint only in a private chat, so the bot never spams a group
    if (message.chat.type !== "private") return;
    return suggestCommandsUseCase.execute({ chatId, reason: message.text ? "plain-text" : "not-text" });
  }

  switch (parsed.command) {
    case "start":
    case "help":
      return greetUserUseCase.execute({ chatId, firstName: message.from?.first_name });
    case "weather":
      return showWeatherUseCase.execute({ chatId, city: parsed.args });
    case "convert": {
      // "100 EUR" → the first two words as typed; checking them is the use case's job
      const [amount = "", currency = ""] = parsed.args ? parsed.args.split(" ") : [];
      return convertCurrencyUseCase.execute({ chatId, amount, currency });
    }
    case "holidays":
      return showHolidaysUseCase.execute({ chatId, countryCode: parsed.args });
    default:
      return suggestCommandsUseCase.execute({ chatId, reason: "unknown-command", command: parsed.command });
  }
}

// mounted under /telegram in httpServer, so this route is POST /telegram/webhook
export const telegramWebhookRouter = new Hono();

telegramWebhookRouter.post("/webhook", async (c) => {
  // the address is public, so anyone can POST here: check the secret before reading the update
  if (!isTelegramSecret(c.req.header("X-Telegram-Bot-Api-Secret-Token"))) {
    return c.json({ message: "Unauthorized" }, 401);
  }

  // Telegram always sends JSON; a body that is not JSON is the sender's mistake, and repeating it will not help: 400, not 500
  const update = await c.req.json().catch(() => null);
  if (!update) {
    return c.json({ message: "Bad Request" }, 400);
  }
  console.log(JSON.stringify(update, null, 2));

  // an edited message gets a reply like a new one: Telegram shows the edited text, so the user expects an answer to it;
  // other updates, such as the user blocking the bot, are acknowledged and skipped
  const message = update.message ?? update.edited_message;
  if (message) {
    try {
      await handleMessage(message);
    } catch (error) {
      // a bug or an unreachable API must not become a 500: Telegram would deliver this update again and again
      console.error(`Update ${update.update_id} failed:`, error);
      await reportFailureUseCase.execute({ chatId: message.chat.id });
    }
  }

  // any 2xx tells Telegram the update is delivered; anything else makes it retry later
  return c.json({});
});
