import { test } from "node:test";
import assert from "node:assert/strict";
import { frankfurterApiClient } from "./frankfurter-api-client.mjs";

function answer(status, body) {
  return async () => Response.json(body, { status });
}

test("returns the rate and its date", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", answer(200, { amount: 1, base: "EUR", date: "2026-12-02", rates: { USD: 1.0856 } }));

  assert.deepEqual(await frankfurterApiClient.getLatestRate("EUR", "USD"), { rate: 1.0856, date: "2026-12-02" });
  assert.match(fetchMock.mock.calls[0].arguments[0], /\/latest\?base=EUR&symbols=USD$/);
});

test("returns null for a currency Frankfurter does not know (404)", async (t) => {
  t.mock.method(globalThis, "fetch", answer(404, { message: "not found" }));

  assert.equal(await frankfurterApiClient.getLatestRate("RUB", "USD"), null);
});

test("returns null for a pair it cannot quote (422)", async (t) => {
  t.mock.method(globalThis, "fetch", answer(422, { message: "bad currency pair" }));

  assert.equal(await frankfurterApiClient.getLatestRate("USD", "USD"), null);
});

test("throws when the service fails", async (t) => {
  t.mock.method(globalThis, "fetch", answer(503, { message: "unavailable" }));

  await assert.rejects(frankfurterApiClient.getLatestRate("EUR", "USD"), /Frankfurter answered 503/);
});

test("throws when the network fails", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("fetch failed", { cause: Object.assign(new Error("socket hang up"), { code: "ECONNRESET" }) });
  });

  await assert.rejects(frankfurterApiClient.getLatestRate("EUR", "USD"), /Frankfurter is unreachable: ECONNRESET/);
});

test("throws when the answer has no rate", async (t) => {
  t.mock.method(globalThis, "fetch", answer(200, { rates: {} }));

  await assert.rejects(frankfurterApiClient.getLatestRate("EUR", "USD"), /no USD rate/);
});
