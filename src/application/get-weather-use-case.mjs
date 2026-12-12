import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { weatherApiClient } from "../adapters/weather-api-client.mjs";
// shortcut: application imports its own presenter, an exception AGENTS.md allows until ports replace it
import { getWeatherPresenter } from "../presentation/get-weather-presenter.mjs";

// /weather <city>: the current weather in the city, described in Russian (spec 02, FR-2)
export const getWeatherUseCase = {
  // city: every word after the command, "New York", or undefined when there is none
  async execute({ chatId, city }) {
    await telegramApiClient.sendMessage(chatId, await this.composeReply(city));
  },

  async composeReply(city) {
    if (!city) return getWeatherPresenter.cityMissing();

    let weather;
    try {
      weather = await weatherApiClient.getCurrentWeather(city);
    } catch (error) {
      if (error.code === "CITY_NOT_FOUND") return getWeatherPresenter.cityNotFound(city);
      // any other failure, a wrong key included, gets one phrase without details (AC-6)
      console.error("WeatherAPI failed:", error.message);
      return getWeatherPresenter.weatherUnavailable();
    }
    return getWeatherPresenter.weather(weather);
  },
};
