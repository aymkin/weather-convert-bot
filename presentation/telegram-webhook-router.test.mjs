import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { telegramWebhookRouter } from "./telegram-webhook-router.mjs";
import { greetUserUseCase } from "../application/greet-user-use-case.mjs";
import { suggestCommandsUseCase } from "../application/suggest-commands-use-case.mjs";
import { showWeatherUseCase } from "../application/show-weather-use-case.mjs";
import { convertCurrencyUseCase } from "../application/convert-currency-use-case.mjs";
import { showHolidaysUseCase } from "../application/show-holidays-use-case.mjs";
import { reportFailureUseCase } from "../application/report-failure-use-case.mjs";

const chatId = 42;
let useCases;

function postUpdate(update, secret = process.env.WEBHOOK_SECRET) {
  return telegramWebhookRouter.request("/webhook", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": secret },
    body: JSON.stringify(update),
  });
}

// a message from Alex in a private chat; the given fields are added or replace the defaults
function messageUpdate(fields) {
  return {
    update_id: 1,
    message: { message_id: 7, date: 0, chat: { id: chatId, type: "private" }, from: { id: chatId, is_bot: false, first_name: "Alex" }, ...fields },
  };
}

function inputsOf(useCase) {
  return useCase.mock.calls.map((call) => call.arguments[0]);
}

// every use case becomes a recorder, so no test reaches Telegram; the router logs each update, so console.log is muted
beforeEach((t) => {
  t.mock.method(console, "log", () => {});
  useCases = {
    greet: t.mock.method(greetUserUseCase, "execute", async () => {}),
    suggest: t.mock.method(suggestCommandsUseCase, "execute", async () => {}),
    weather: t.mock.method(showWeatherUseCase, "execute", async () => {}),
    convert: t.mock.method(convertCurrencyUseCase, "execute", async () => {}),
    holidays: t.mock.method(showHolidaysUseCase, "execute", async () => {}),
    report: t.mock.method(reportFailureUseCase, "execute", async () => {}),
  };
});

test("rejects a request without the right secret", async () => {
  const response = await postUpdate(messageUpdate({ text: "/start" }), "wrong-secret");

  assert.equal(response.status, 401);
  assert.equal(useCases.greet.mock.callCount(), 0);
});

test("answers 400 to a body that is not JSON", async () => {
  const response = await telegramWebhookRouter.request("/webhook", {
    method: "POST",
    headers: { "X-Telegram-Bot-Api-Secret-Token": process.env.WEBHOOK_SECRET },
    body: "",
  });

  assert.equal(response.status, 400);
});

const routes = [
  ["/start", "greet", { chatId, firstName: "Alex" }],
  ["/Help@my_bot", "greet", { chatId, firstName: "Alex" }],
  ["/weather Минск", "weather", { chatId, city: "Минск" }],
  ["/weather@my_bot New   York", "weather", { chatId, city: "New York" }],
  ["/weather", "weather", { chatId, city: "" }],
  ["/convert 100 eur", "convert", { chatId, amount: "100", currency: "eur" }],
  ["/convert 100 EUR please", "convert", { chatId, amount: "100", currency: "EUR" }],
  ["/convert", "convert", { chatId, amount: "", currency: "" }],
  ["/holidays NL", "holidays", { chatId, countryCode: "NL" }],
  ["/holidays", "holidays", { chatId, countryCode: "" }],
  ["/foo", "suggest", { chatId, reason: "unknown-command", command: "foo" }],
  ["/погода Минск", "suggest", { chatId, reason: "unknown-command", command: "погода" }],
  ["привет", "suggest", { chatId, reason: "plain-text" }],
];

for (const [text, useCase, input] of routes) {
  test(`routes ${JSON.stringify(text)} to ${useCase}`, async () => {
    const response = await postUpdate(messageUpdate({ text }));

    assert.equal(response.status, 200);
    assert.deepEqual(inputsOf(useCases[useCase]), [input]);
  });
}

test("hints on a sticker in a private chat", async () => {
  await postUpdate(messageUpdate({ sticker: { file_id: "x" } }));

  assert.deepEqual(inputsOf(useCases.suggest), [{ chatId, reason: "not-text" }]);
});

test("stays quiet on plain text in a group", async () => {
  const response = await postUpdate(messageUpdate({ text: "привет", chat: { id: chatId, type: "group" } }));

  assert.equal(response.status, 200);
  assert.equal(useCases.suggest.mock.callCount(), 0);
});

test("answers an edited message like a new one", async () => {
  const response = await postUpdate({ update_id: 2, edited_message: messageUpdate({ text: "/weather Амстердам" }).message });

  assert.equal(response.status, 200);
  assert.deepEqual(inputsOf(useCases.weather), [{ chatId, city: "Амстердам" }]);
});

test("acknowledges an update without a message and does nothing", async () => {
  // Telegram sends my_chat_member when the user blocks or unblocks the bot
  const response = await postUpdate({ update_id: 3, my_chat_member: { chat: { id: chatId, type: "private" } } });

  assert.equal(response.status, 200);
  for (const useCase of Object.values(useCases)) assert.equal(useCase.mock.callCount(), 0);
});

test("answers 200 and apologises when handling a message fails", async (t) => {
  t.mock.method(console, "error", () => {});
  useCases.greet.mock.mockImplementation(async () => {
    throw new Error("boom");
  });

  const response = await postUpdate(messageUpdate({ text: "/start" }));

  assert.equal(response.status, 200);
  assert.deepEqual(inputsOf(useCases.report), [{ chatId }]);
});
