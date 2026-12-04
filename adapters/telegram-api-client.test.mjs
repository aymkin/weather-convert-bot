import { test } from "node:test";
import assert from "node:assert/strict";
import { telegramApiClient } from "./telegram-api-client.mjs";

test("sends a message with a POST to the Bot API", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => Response.json({ ok: true, result: {} }));

  const data = await telegramApiClient.sendMessage(42, "hi");

  assert.equal(data.ok, true);
  const [url, init] = fetchMock.mock.calls[0].arguments;
  assert.ok(url.endsWith("/sendMessage"));
  assert.deepEqual(JSON.parse(init.body), { chat_id: 42, text: "hi" });
});

test("a network error never quotes the URL with the token", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("fetch failed", { cause: Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND" }) });
  });

  await assert.rejects(telegramApiClient.sendMessage(42, "hi"), (error) => {
    assert.equal(error.message, "Telegram sendMessage failed: ENOTFOUND");
    assert.ok(!error.message.includes(process.env.TELEGRAM_TOKEN));
    return true;
  });
});

test("logs a refusal from Telegram and returns it", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => Response.json({ ok: false, description: "Forbidden: bot was blocked by the user" }, { status: 403 }));

  const data = await telegramApiClient.sendMessage(42, "hi");

  assert.equal(data.ok, false);
  assert.match(log.mock.calls[0].arguments.join(" "), /blocked/);
});
