import { test } from "node:test";
import assert from "node:assert/strict";
import { greetUserUseCase } from "./greet-user-use-case.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

test("greets the user by name and lists the commands", () => {
  const reply = greetUserUseCase.composeReply({ firstName: "Alex" });

  assert.match(reply, /^Привет, Alex!/);
  assert.ok(reply.endsWith(greetUserUseCase.commandsHelp));
});

test("greets without a name when Telegram sends none", () => {
  assert.match(greetUserUseCase.composeReply({}), /^Привет! /);
});

test("sends the greeting to the chat", async (t) => {
  const send = t.mock.method(telegramApiClient, "sendMessage", async () => ({ ok: true }));

  await greetUserUseCase.execute({ chatId: 42, firstName: "Alex" });

  assert.deepEqual(send.mock.calls[0].arguments, [42, greetUserUseCase.composeReply({ firstName: "Alex" })]);
});
