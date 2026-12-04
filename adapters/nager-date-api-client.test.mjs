import { test } from "node:test";
import assert from "node:assert/strict";
import { nagerDateApiClient } from "./nager-date-api-client.mjs";

// two entries of the real answer for DE in 2027, trimmed: a nationwide holiday and a regional one
const germany2027 = [
  { date: "2027-01-01", localName: "Neujahr", name: "New Year's Day", countryCode: "DE", global: true, counties: null, types: ["Public"] },
  { date: "2027-01-06", localName: "Heilige Drei Könige", name: "Epiphany", countryCode: "DE", global: false, counties: ["DE-BW", "DE-BY", "DE-ST"], types: ["Public"] },
];

// an object becomes a JSON body; a string stays plain text, as an HTML error page from a proxy would; null sends no body
function answer(status, body) {
  return async () => (body === null || typeof body === "string" ? new Response(body, { status }) : Response.json(body, { status }));
}

test("returns the holidays in neutral fields", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", answer(200, germany2027));

  assert.deepEqual(await nagerDateApiClient.getPublicHolidays(2027, "DE"), [
    { date: "2027-01-01", name: "New Year's Day", localName: "Neujahr", regions: [] },
    { date: "2027-01-06", name: "Epiphany", localName: "Heilige Drei Könige", regions: ["DE-BW", "DE-BY", "DE-ST"] },
  ]);
  assert.equal(new URL(fetchMock.mock.calls[0].arguments[0]).pathname, "/api/v3/PublicHolidays/2027/DE");
});

test("returns null for a code Nager.Date does not know (404)", async (t) => {
  t.mock.method(globalThis, "fetch", answer(404, { title: "Unknown country code", status: 404 }));

  assert.equal(await nagerDateApiClient.getPublicHolidays(2026, "UK"), null);
});

test("returns null for a country it has no data for (204, no body)", async (t) => {
  t.mock.method(globalThis, "fetch", answer(204, null));

  assert.equal(await nagerDateApiClient.getPublicHolidays(2026, "IN"), null);
});

// assert.rejects matches a RegExp against String(error), hence the "Error: " prefix
const failures = [
  ["400 for a year it does not cover", 400, { title: "One or more validation errors occurred.", status: 400 }, /^Error: Nager\.Date answered 400$/],
  ["500 with no body", 500, "", /^Error: Nager\.Date answered 500$/],
  ["502 with a page that is not JSON", 502, "<html>Bad Gateway</html>", /^Error: Nager\.Date answered 502$/],
  ["200 without a list", 200, { title: "not a list" }, /^Error: Nager\.Date sent no list of holidays$/],
];

for (const [what, status, body, expected] of failures) {
  test(`throws when Nager.Date answers ${what}`, async (t) => {
    t.mock.method(globalThis, "fetch", answer(status, body));

    await assert.rejects(nagerDateApiClient.getPublicHolidays(2026, "NL"), expected);
  });
}

test("names only the cause when the network fails", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("fetch failed", { cause: Object.assign(new Error("getaddrinfo ENOTFOUND date.nager.at"), { code: "ENOTFOUND" }) });
  });

  await assert.rejects(nagerDateApiClient.getPublicHolidays(2026, "NL"), /^Error: Nager\.Date is unreachable: ENOTFOUND$/);
});

test("gives up when Nager.Date is slower than timeoutMs", async (t) => {
  const original = nagerDateApiClient.timeoutMs;
  nagerDateApiClient.timeoutMs = 10;
  t.after(() => {
    nagerDateApiClient.timeoutMs = original;
  });
  // a server that never answers: only the abort signal ends the request
  t.mock.method(globalThis, "fetch", (url, init) => new Promise((resolve, reject) => init.signal.addEventListener("abort", () => reject(init.signal.reason))));

  await assert.rejects(nagerDateApiClient.getPublicHolidays(2026, "NL"), /^Error: Nager\.Date is unreachable: TimeoutError$/);
});
