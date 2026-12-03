import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { telegramWebhookRouter } from "./telegram-webhook-router.mjs";
import { echoMessageUseCase } from "../application/echo-message-use-case.mjs";
import { reportFailureUseCase } from "../application/report-failure-use-case.mjs";

const chatId = 42;

function postUpdate(update, secret = process.env.WEBHOOK_SECRET) {
  return telegramWebhookRouter.request("/webhook", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": secret },
    body: JSON.stringify(update),
  });
}

function messageUpdate(text) {
  return {
    update_id: 1,
    message: { message_id: 7, date: 0, chat: { id: chatId, type: "private" }, from: { id: chatId, is_bot: false, first_name: "Alex" }, text },
  };
}

// the router logs every update; keep the test output readable
beforeEach((t) => t.mock.method(console, "log", () => {}));

test("rejects a request without the right secret", async (t) => {
  const echo = t.mock.method(echoMessageUseCase, "execute", async () => {});

  const response = await postUpdate(messageUpdate("hi"), "wrong-secret");

  assert.equal(response.status, 401);
  assert.equal(echo.mock.callCount(), 0);
});

test("answers 400 to a body that is not JSON", async (t) => {
  const echo = t.mock.method(echoMessageUseCase, "execute", async () => {});

  const response = await telegramWebhookRouter.request("/webhook", {
    method: "POST",
    headers: { "X-Telegram-Bot-Api-Secret-Token": process.env.WEBHOOK_SECRET },
    body: "",
  });

  assert.equal(response.status, 400);
  assert.equal(echo.mock.callCount(), 0);
});

test("answers 200 and apologises when handling a message fails", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(echoMessageUseCase, "execute", async () => {
    throw new Error("boom");
  });
  const report = t.mock.method(reportFailureUseCase, "execute", async () => {});

  const response = await postUpdate(messageUpdate("hi"));

  assert.equal(response.status, 200);
  assert.deepEqual(report.mock.calls[0].arguments, [{ chatId }]);
});

test("acknowledges an update without a message and does nothing", async (t) => {
  const echo = t.mock.method(echoMessageUseCase, "execute", async () => {});

  const response = await postUpdate({ update_id: 2, edited_message: messageUpdate("hi").message });

  assert.equal(response.status, 200);
  assert.equal(echo.mock.callCount(), 0);
});
