import { timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { echoMessageUseCase } from "../application/echo-message-use-case.mjs";
import { reportFailureUseCase } from "../application/report-failure-use-case.mjs";

const secret = process.env.WEBHOOK_SECRET;
if (!secret) {
  throw new Error("WEBHOOK_SECRET is not set: run `mise run dev <step>`, fnox reads it from 1Password (see the root fnox.toml)");
}
const expectedSecret = Buffer.from(secret);

// constant-time comparison: the response time must not reveal how many characters matched
function isTelegramSecret(header) {
  const given = Buffer.from(header ?? "");
  return given.length === expectedSecret.length && timingSafeEqual(given, expectedSecret);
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

  // only new messages get a reply; edits, reactions and the like are acknowledged and skipped
  const message = update.message;
  if (message) {
    try {
      await echoMessageUseCase.execute({ chatId: message.chat.id, text: message.text, messageId: message.message_id });
    } catch (error) {
      // a bug or an unreachable API must not become a 500: Telegram would deliver this update again and again
      console.error(`Update ${update.update_id} failed:`, error);
      await reportFailureUseCase.execute({ chatId: message.chat.id });
    }
  }

  // any 2xx tells Telegram the update is delivered; anything else makes it retry later
  return c.json({});
});
