import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { weatherApiClient } from "../adapters/weather-api-client.mjs";

export const showWeatherUseCase = {
  lang: "ru",
  maxCityLength: 100,
  usage: "Напишите город, например: /weather Амстердам",

  // city arrives as the words the user typed after the command
  async composeReply({ city }) {
    if (!city) return this.usage;
    if (city.length > this.maxCityLength) return `Слишком длинное название: не больше ${this.maxCityLength} символов. ${this.usage}`;
    // letters only: WeatherAPI also takes coordinates, postcodes and "auto:ip", and auto:ip would reveal where the bot runs
    // the reply quotes the name, so a time pasted along with it ("Амстердам16:35") shows up
    if (!/^[\p{L}\p{M}\s.,'’-]+$/u.test(city)) return `Название города пишется буквами, а в «${city}» есть цифры или другие символы. ${this.usage}`;

    let weather;
    try {
      weather = await weatherApiClient.getCurrentWeather(city, this.lang);
    } catch (error) {
      console.error("WeatherAPI failed:", error.message);
      return "Сервис погоды сейчас недоступен. Попробуйте чуть позже.";
    }
    if (!weather) {
      // WeatherAPI matches the start of a name and forgives no typo, and a foreign town has several Russian spellings:
      // "Хильверсум" finds nothing where "Хилверсюм" and "Hilversum" do, so the Latin name from a map is the safe bet
      return /\p{Script=Cyrillic}/u.test(city)
        ? `Не нашёл город «${city}». Проверьте название или напишите его латиницей, например: /weather Amsterdam`
        : `Не нашёл город «${city}». Проверьте название, например: /weather Амстердам`;
    }

    return [
      `${weather.city}, ${weather.country}`,
      `${weather.condition}, ${this.formatTemperature(weather.temperatureC)}, ощущается как ${this.formatTemperature(weather.feelsLikeC)}`,
      `Влажность ${weather.humidity}%, ${this.formatWind(weather.windKph)}`,
    ].join("\n");
  },

  // whole degrees with a sign, as in a forecast: +8 °C, −5 °C, 0 °C
  formatTemperature(celsius) {
    const degrees = Math.round(celsius);
    const sign = degrees > 0 ? "+" : degrees < 0 ? "−" : "";
    return `${sign}${Math.abs(degrees)} °C`;
  },

  // WeatherAPI gives km/h; Russian forecasts give the wind in metres per second
  formatWind(kph) {
    const metresPerSecond = Math.round(kph / 3.6);
    return metresPerSecond === 0 ? "штиль" : `ветер ${metresPerSecond} м/с`;
  },

  async execute(input) {
    await telegramApiClient.sendMessage(input.chatId, await this.composeReply(input));
  },
};
