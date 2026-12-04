import { test } from "node:test";
import assert from "node:assert/strict";
import { weatherApiClient } from "./weather-api-client.mjs";

// a trimmed copy of the real answer for "Минск" with lang=ru on 3 Dec 2026
const minsk = {
  location: { name: "Минск", region: "Minsk", country: "Беларусь" },
  current: { temp_c: -0.3, feelslike_c: -5.0, condition: { text: "Слабый ледяной дождь" }, humidity: 97, wind_kph: 16.6 },
};

// an object becomes a JSON body, a string stays plain text, as an HTML error page from a proxy would
function answer(status, body) {
  return async () => (typeof body === "string" ? new Response(body, { status }) : Response.json(body, { status }));
}

test("returns the current weather in neutral fields", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", answer(200, minsk));

  assert.deepEqual(await weatherApiClient.getCurrentWeather("Минск", "ru"), {
    city: "Минск",
    country: "Беларусь",
    temperatureC: -0.3,
    feelsLikeC: -5,
    condition: "Слабый ледяной дождь",
    humidity: 97,
    windKph: 16.6,
  });
  const url = new URL(fetchMock.mock.calls[0].arguments[0]);
  assert.equal(url.pathname, "/v1/current.json");
  assert.equal(url.searchParams.get("q"), "Минск");
  assert.equal(url.searchParams.get("lang"), "ru");
  assert.equal(url.searchParams.get("key"), process.env.WEATHER_API_KEY);
});

test("returns null when no place matches (400, code 1006)", async (t) => {
  t.mock.method(globalThis, "fetch", answer(400, { error: { code: 1006, message: "No matching location found." } }));

  assert.equal(await weatherApiClient.getCurrentWeather("qwzxqwzx", "ru"), null);
});

// any other refusal means the bot or the service is broken, not that the user mistyped a city;
// assert.rejects matches a RegExp against String(error), hence the "Error: " prefix
const failures = [
  [400, { error: { code: 1003 } }, /^Error: WeatherAPI answered 400, code 1003$/],
  [400, { error: { code: 9999 } }, /^Error: WeatherAPI answered 400, code 9999$/],
  [401, { error: { code: 2006 } }, /^Error: WeatherAPI answered 401, code 2006$/],
  [403, { error: { code: 2007 } }, /^Error: WeatherAPI answered 403, code 2007$/],
  [429, { error: { code: 2012 } }, /^Error: WeatherAPI answered 429, code 2012$/],
  [502, "<html>Bad Gateway</html>", /^Error: WeatherAPI answered 502$/],
];

for (const [status, body, expected] of failures) {
  const what = typeof body === "string" ? "a page that is not JSON" : `code ${body.error.code}`;
  test(`throws when WeatherAPI answers ${status} with ${what}`, async (t) => {
    t.mock.method(globalThis, "fetch", answer(status, body));

    await assert.rejects(weatherApiClient.getCurrentWeather("Минск", "ru"), expected);
  });
}

test("throws when a 200 answer holds no weather", async (t) => {
  t.mock.method(globalThis, "fetch", answer(200, {}));

  await assert.rejects(weatherApiClient.getCurrentWeather("Минск", "ru"), /no current weather/);
});

test("a network error never quotes the URL with the key", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    throw new TypeError(`fetch failed: ${url}`, { cause: Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND" }) });
  });

  await assert.rejects(weatherApiClient.getCurrentWeather("Минск", "ru"), (error) => {
    assert.equal(error.message, "WeatherAPI is unreachable: ENOTFOUND");
    assert.ok(!error.message.includes(process.env.WEATHER_API_KEY));
    return true;
  });
});

test("gives up when WeatherAPI is slower than timeoutMs", async (t) => {
  const original = weatherApiClient.timeoutMs;
  weatherApiClient.timeoutMs = 10;
  t.after(() => {
    weatherApiClient.timeoutMs = original;
  });
  // a server that never answers: only the abort signal ends the request
  t.mock.method(globalThis, "fetch", (url, init) => new Promise((resolve, reject) => init.signal.addEventListener("abort", () => reject(init.signal.reason))));

  await assert.rejects(weatherApiClient.getCurrentWeather("Минск", "ru"), /^Error: WeatherAPI is unreachable: TimeoutError$/);
});
