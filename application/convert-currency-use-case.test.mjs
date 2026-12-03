import { test } from "node:test";
import assert from "node:assert/strict";
import { convertCurrencyUseCase } from "./convert-currency-use-case.mjs";
import { frankfurterApiClient } from "../adapters/frankfurter-api-client.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

const eurQuote = { rate: 1.0856, date: "2026-12-02" };

function reply(amount, currency) {
  return convertCurrencyUseCase.composeReply({ amount, currency });
}

test("converts the amount at the ECB rate and names the date", async (t) => {
  const rates = t.mock.method(frankfurterApiClient, "getLatestRate", async () => eurQuote);

  assert.equal(await reply("100", "eur"), "100 EUR = 108.56 USD\nКурс ЕЦБ на 2026-12-02: 1 EUR = 1.0856 USD");
  assert.deepEqual(rates.mock.calls[0].arguments, ["EUR", "USD"]);
});

test("accepts a decimal comma", async (t) => {
  t.mock.method(frankfurterApiClient, "getLatestRate", async () => ({ rate: 1.2, date: "2026-12-02" }));

  assert.match(await reply("99,5", "gbp"), /^99\.5 GBP = 119\.4 USD/);
});

test("explains the format when a word is missing", async () => {
  assert.equal(await reply("", ""), convertCurrencyUseCase.usage);
  assert.equal(await reply("100", ""), convertCurrencyUseCase.usage);
});

const mistakes = [
  ["abc", "EUR", /^Не понял сумму «abc»/],
  ["1,000.50", "EUR", /^Не понял сумму/],
  ["-5", "EUR", /^Не понял сумму/],
  ["0", "EUR", /больше нуля/],
  ["2000000000000", "EUR", /Слишком большая сумма/],
  ["100", "€", /не код валюты/],
  ["100", "euro", /не код валюты/],
];

for (const [amount, currency, expected] of mistakes) {
  test(`explains the mistake in "${amount} ${currency}" without asking Frankfurter`, async (t) => {
    const rates = t.mock.method(frankfurterApiClient, "getLatestRate", async () => eurQuote);

    assert.match(await reply(amount, currency), expected);
    assert.equal(rates.mock.callCount(), 0);
  });
}

test("does not ask Frankfurter to convert dollars into dollars", async (t) => {
  const rates = t.mock.method(frankfurterApiClient, "getLatestRate", async () => eurQuote);

  assert.match(await reply("100", "usd"), /^100 USD — это уже доллары/);
  assert.equal(rates.mock.callCount(), 0);
});

test("names a currency the ECB does not quote", async (t) => {
  t.mock.method(frankfurterApiClient, "getLatestRate", async () => null);

  assert.match(await reply("100", "RUB"), /нет курса RUB/);
});

test("apologises when the rates service fails", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(frankfurterApiClient, "getLatestRate", async () => {
    throw new Error("Frankfurter answered 503");
  });

  assert.match(await reply("100", "EUR"), /Сервис курсов валют сейчас недоступен/);
});

test("sends the reply to the chat", async (t) => {
  t.mock.method(frankfurterApiClient, "getLatestRate", async () => eurQuote);
  const send = t.mock.method(telegramApiClient, "sendMessage", async () => ({ ok: true }));

  await convertCurrencyUseCase.execute({ chatId: 42, amount: "100", currency: "EUR" });

  assert.equal(send.mock.calls[0].arguments[0], 42);
  assert.match(send.mock.calls[0].arguments[1], /^100 EUR = 108\.56 USD/);
});
