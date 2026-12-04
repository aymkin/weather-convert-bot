import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestCommandsUseCase } from "./suggest-commands-use-case.mjs";
import { greetUserUseCase } from "./greet-user-use-case.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

test("names the unknown command", () => {
  assert.match(suggestCommandsUseCase.composeReply({ reason: "unknown-command", command: "foo" }), /^Не знаю команду \/foo\./);
});

test("explains that only commands are understood", () => {
  assert.match(suggestCommandsUseCase.composeReply({ reason: "plain-text" }), /^Я понимаю только команды\./);
});

test("explains that stickers and photos are not understood", () => {
  assert.match(suggestCommandsUseCase.composeReply({ reason: "not-text" }), /^Стикеры, фото и голосовые/);
});

test("always ends with the list of commands", () => {
  for (const reason of ["unknown-command", "plain-text", "not-text"]) {
    assert.ok(suggestCommandsUseCase.composeReply({ reason, command: "foo" }).endsWith(greetUserUseCase.commandsHelp));
  }
});

test("sends the hint to the chat", async (t) => {
  const send = t.mock.method(telegramApiClient, "sendMessage", async () => ({ ok: true }));

  await suggestCommandsUseCase.execute({ chatId: 42, reason: "plain-text" });

  assert.equal(send.mock.calls[0].arguments[0], 42);
});
