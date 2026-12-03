import { test } from "node:test";
import assert from "node:assert/strict";
import { reportFailureUseCase } from "./report-failure-use-case.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

test("sends the apology to the chat", async (t) => {
  const send = t.mock.method(telegramApiClient, "sendMessage", async () => ({ ok: true }));

  await reportFailureUseCase.execute({ chatId: 42 });

  assert.deepEqual(send.mock.calls[0].arguments, [42, reportFailureUseCase.text]);
});

test("never throws, even when Telegram is unreachable", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(telegramApiClient, "sendMessage", async () => {
    throw new Error("fetch failed");
  });

  await assert.doesNotReject(reportFailureUseCase.execute({ chatId: 42 }));
});
