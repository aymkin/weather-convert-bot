import { test } from "node:test";
import assert from "node:assert/strict";
import { showWeatherUseCase } from "./show-weather-use-case.mjs";
import { weatherApiClient } from "../adapters/weather-api-client.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// what weatherApiClient returned for "Минск" on 3 Dec 2026
const minsk = { city: "Минск", country: "Беларусь", temperatureC: -0.3, feelsLikeC: -5, condition: "Слабый ледяной дождь", humidity: 97, windKph: 16.6 };

function reply(city) {
  return showWeatherUseCase.composeReply({ city });
}

test("describes the weather in Russian: whole degrees, wind in m/s", async (t) => {
  const weather = t.mock.method(weatherApiClient, "getCurrentWeather", async () => minsk);

  assert.equal(await reply("Минск"), "Минск, Беларусь\nСлабый ледяной дождь, 0 °C, ощущается как −5 °C\nВлажность 97%, ветер 5 м/с");
  assert.deepEqual(weather.mock.calls[0].arguments, ["Минск", "ru"]);
});

test("puts a plus before warm temperatures and says when there is no wind", async (t) => {
  t.mock.method(weatherApiClient, "getCurrentWeather", async () => ({ ...minsk, temperatureC: 8.1, feelsLikeC: 6.3, windKph: 1 }));

  assert.match(await reply("Амстердам"), /, \+8 °C, ощущается как \+6 °C\nВлажность 97%, штиль$/);
});

const mistakes = [
  ["", /^Напишите город/],
  ["а".repeat(101), /^Слишком длинное название/],
  ["Амстердам16:35", /^Название города пишется буквами, а в «Амстердам16:35» есть цифры или другие символы\. Напишите город/],
  ["auto:ip", /^Название города пишется буквами, а в «auto:ip»/],
  ["52.37,4.89", /^Название города пишется буквами, а в «52\.37,4\.89»/],
];

for (const [city, expected] of mistakes) {
  test(`explains the mistake in ${JSON.stringify(city.slice(0, 12))} without asking WeatherAPI`, async (t) => {
    const weather = t.mock.method(weatherApiClient, "getCurrentWeather", async () => minsk);

    assert.match(await reply(city), expected);
    assert.equal(weather.mock.callCount(), 0);
  });
}

test("accepts names with hyphens, apostrophes, dots and accents", async (t) => {
  const weather = t.mock.method(weatherApiClient, "getCurrentWeather", async () => minsk);

  for (const city of ["Нью-Йорк", "N'Djamena", "St. Louis", "Saint-Étienne"]) {
    assert.match(await reply(city), /^Минск, Беларусь/);
  }
  assert.equal(weather.mock.callCount(), 4);
});

test("says when no place matches the name", async (t) => {
  t.mock.method(weatherApiClient, "getCurrentWeather", async () => null);

  assert.equal(await reply("Qwzx"), "Не нашёл город «Qwzx». Проверьте название, например: /weather Амстердам");
});

test("suggests the Latin name when a Russian spelling matches no place", async (t) => {
  t.mock.method(weatherApiClient, "getCurrentWeather", async () => null);

  assert.equal(await reply("Хильверсум"), "Не нашёл город «Хильверсум». Проверьте название или напишите его латиницей, например: /weather Amsterdam");
});

test("apologises when the weather service fails", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(weatherApiClient, "getCurrentWeather", async () => {
    throw new Error("WeatherAPI answered 401, code 2006");
  });

  assert.match(await reply("Минск"), /^Сервис погоды сейчас недоступен/);
});

test("sends the reply to the chat", async (t) => {
  t.mock.method(weatherApiClient, "getCurrentWeather", async () => minsk);
  const send = t.mock.method(telegramApiClient, "sendMessage", async () => ({ ok: true }));

  await showWeatherUseCase.execute({ chatId: 42, city: "Минск" });

  assert.equal(send.mock.calls[0].arguments[0], 42);
  assert.match(send.mock.calls[0].arguments[1], /^Минск, Беларусь\n/);
});
