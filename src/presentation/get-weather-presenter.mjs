// Reply texts of /weather (spec 02, FR-2): plain data in, a string out
export const getWeatherPresenter = {
  formatHint: "Формат: /weather <город>\nНапример: /weather Минск",

  // the weather as the service described it: 3°C, -0.4°C and the local time as it came
  weather({ city, country, localTime, condition, temperatureC, feelsLikeC, windKph, humidity }) {
    return [
      `🌤 ${city}, ${country} (${localTime})`,
      `${condition}, ${temperatureC}°C (ощущается как ${feelsLikeC}°C)`,
      `Ветер ${windKph} км/ч, влажность ${humidity}%`,
    ].join("\n");
  },

  cityMissing() {
    return `🤔 Не указан город.\n${this.formatHint}`;
  },

  // the city as typed, so the user sees the typo
  cityNotFound(city) {
    return `❌ Не нашёл город «${city}».\n${this.formatHint}`;
  },

  weatherUnavailable() {
    return "⚠️ Сервис погоды сейчас недоступен, попробуй позже.";
  },
};
