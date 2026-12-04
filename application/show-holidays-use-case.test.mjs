import { test } from "node:test";
import assert from "node:assert/strict";
import { showHolidaysUseCase } from "./show-holidays-use-case.mjs";
import { nagerDateApiClient } from "../adapters/nager-date-api-client.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// what nagerDateApiClient returned on 3 Dec 2026, trimmed to a few holidays a year
const netherlands = {
  2026: [
    { date: "2026-04-27", name: "King's Day", localName: "Koningsdag", regions: [] },
    { date: "2026-12-25", name: "Christmas Day", localName: "Eerste Kerstdag", regions: [] },
    { date: "2026-12-26", name: "St. Stephen's Day", localName: "Tweede Kerstdag", regions: [] },
  ],
  2027: [
    { date: "2027-01-01", name: "New Year's Day", localName: "Nieuwjaarsdag", regions: [] },
    { date: "2027-03-26", name: "Good Friday", localName: "Goede Vrijdag", regions: [] },
  ],
};
const unitedKingdom = {
  2026: [
    { date: "2026-12-25", name: "Christmas Day", localName: "Christmas Day", regions: [] },
    { date: "2026-12-28", name: "St. Stephen's Day", localName: "Boxing Day", regions: [] },
  ],
  2027: [{ date: "2027-01-01", name: "New Year's Day", localName: "New Year's Day", regions: ["GB-ENG", "GB-NIR", "GB-SCT", "GB-WLS"] }],
};

// the use case reads today from the clock, so each test sets the clock to the day it needs
function onDay(t, date) {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(`${date}T10:00:00Z`) });
}

// Nager.Date answers with the given country's holidays of the asked year, or null for a year it lacks
function nagerKnows(t, country) {
  return t.mock.method(nagerDateApiClient, "getPublicHolidays", async (year) => country[year] ?? null);
}

function reply(countryCode) {
  return showHolidaysUseCase.composeReply({ countryCode });
}

test("lists the next three holidays and takes next year's in December", async (t) => {
  onDay(t, "2026-12-03");
  const nager = nagerKnows(t, netherlands);

  assert.equal(
    await reply("NL"),
    [
      "Ближайшие праздники, Нидерланды:",
      "пт, 25 декабря 2026 г. — Christmas Day (Eerste Kerstdag)",
      "сб, 26 декабря 2026 г. — St. Stephen's Day (Tweede Kerstdag)",
      "пт, 1 января 2027 г. — New Year's Day (Nieuwjaarsdag)",
    ].join("\n"),
  );
  assert.deepEqual(
    nager.mock.calls.map((call) => call.arguments),
    [
      [2026, "NL"],
      [2027, "NL"],
    ],
  );
});

test("asks for this year only while it holds three holidays ahead", async (t) => {
  onDay(t, "2026-04-01");
  const nager = nagerKnows(t, netherlands);

  assert.match(await reply("NL"), /^Ближайшие праздники, Нидерланды:\nпн, 27 апреля 2026 г\. — King's Day \(Koningsdag\)\n/);
  assert.equal(nager.mock.callCount(), 1);
});

test("counts a holiday that falls today", async (t) => {
  onDay(t, "2026-12-25");
  nagerKnows(t, netherlands);

  assert.match(await reply("NL"), /:\nпт, 25 декабря 2026 г\. — Christmas Day/);
});

test("names a holiday once when the local name is the same, and lists the regions of a regional one", async (t) => {
  onDay(t, "2026-12-03");
  nagerKnows(t, unitedKingdom);

  assert.deepEqual((await reply("GB")).split("\n"), [
    "Ближайшие праздники, Великобритания:",
    "пт, 25 декабря 2026 г. — Christmas Day",
    "пн, 28 декабря 2026 г. — St. Stephen's Day (Boxing Day)",
    "пт, 1 января 2027 г. — New Year's Day, регионы: GB-ENG, GB-NIR, GB-SCT, GB-WLS",
  ]);
});

const mistakes = [
  ["", /^Напишите код страны/],
  ["Netherlands", /^Код страны — две латинские буквы/],
  ["NLD", /^Код страны — две латинские буквы/],
  ["N1", /^Код страны — две латинские буквы/],
  ["НЛ", /^Код страны — две латинские буквы/],
];

for (const [countryCode, expected] of mistakes) {
  test(`explains the mistake in ${JSON.stringify(countryCode)} without asking Nager.Date`, async (t) => {
    const nager = nagerKnows(t, netherlands);

    assert.match(await reply(countryCode), expected);
    assert.equal(nager.mock.callCount(), 0);
  });
}

test("takes a code in lower case", async (t) => {
  onDay(t, "2026-12-03");
  const nager = nagerKnows(t, netherlands);

  assert.match(await reply("nl"), /^Ближайшие праздники, Нидерланды:/);
  assert.equal(nager.mock.calls[0].arguments[1], "NL");
});

test("says when Nager.Date knows no holidays for the code", async (t) => {
  onDay(t, "2026-12-03");
  nagerKnows(t, {});

  assert.match(await reply("UK"), /^Не знаю праздников для кода UK\. .* GB \(Великобритания\)\.$/);
});

test("says when no holiday lies ahead", async (t) => {
  onDay(t, "2026-12-03");
  t.mock.method(nagerDateApiClient, "getPublicHolidays", async () => []);

  assert.equal(await reply("NL"), "Не нашёл ближайших праздников для кода NL.");
});

test("apologises when the holidays service fails", async (t) => {
  onDay(t, "2026-12-03");
  t.mock.method(console, "error", () => {});
  t.mock.method(nagerDateApiClient, "getPublicHolidays", async () => {
    throw new Error("Nager.Date answered 500");
  });

  assert.match(await reply("NL"), /^Сервис праздников сейчас недоступен/);
});

test("sends the reply to the chat", async (t) => {
  onDay(t, "2026-12-03");
  nagerKnows(t, netherlands);
  const send = t.mock.method(telegramApiClient, "sendMessage", async () => ({ ok: true }));

  await showHolidaysUseCase.execute({ chatId: 42, countryCode: "NL" });

  assert.equal(send.mock.calls[0].arguments[0], 42);
  assert.match(send.mock.calls[0].arguments[1], /^Ближайшие праздники, Нидерланды:\n/);
});
