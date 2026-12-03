import { test } from "node:test";
import assert from "node:assert/strict";
import { telegramCommandParser } from "./telegram-command-parser.mjs";

const cases = [
  ["/start", { command: "start", args: "" }],
  ["/Start", { command: "start", args: "" }],
  ["/weather Минск", { command: "weather", args: "Минск" }],
  ["/weather@my_bot   New   York ", { command: "weather", args: "New York" }],
  ["/convert\n100\nEUR", { command: "convert", args: "100 EUR" }],
  ["/погода Минск", { command: "погода", args: "Минск" }],
  ["привет", null],
  ["/", null],
  ["/ start", null],
  ["", null],
  [undefined, null],
];

for (const [text, expected] of cases) {
  test(`parse(${JSON.stringify(text)})`, () => {
    assert.deepEqual(telegramCommandParser.parse(text), expected);
  });
}
