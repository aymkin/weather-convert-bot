const key = process.env.WEATHER_API_KEY;
if (!key) {
  throw new Error("WEATHER_API_KEY is not set: run `mise run start <step>`, fnox reads it from 1Password (see the root fnox.toml)");
}

// WeatherAPI.com: current weather for a place name in any language
export const weatherApiClient = {
  baseUrl: "https://api.weatherapi.com/v1",
  // the language of the condition text, "Пасмурно"
  lang: "ru",
  timeoutMs: 5_000,
  // WeatherAPI answers 400 to several mistakes; only this code in the body means "no such place"
  locationNotFoundCode: 1006,

  // { city, country, localTime, condition, temperatureC, feelsLikeC, windKph, humidity }.
  // Throws an error with code "CITY_NOT_FOUND" when no place matches, and an error without a code when the service fails.
  // No error quotes the request URL: it holds the key
  async getCurrentWeather(city) {
    // q also takes prefixed queries (iata:DXB, metar:EGLL, id:2801268), and q=auto:ip answers with the weather
    // where the bot itself runs: a name with a colon is no city, so it never reaches WeatherAPI
    if (city.includes(":")) throw this.cityNotFound();

    let response;
    try {
      response = await fetch(`${this.baseUrl}/current.json?${new URLSearchParams({ key, q: city, lang: this.lang })}`, {
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new Error(`WeatherAPI is unreachable: ${error.cause?.code ?? error.name}`);
    }

    // a refusal carries { error: { code, message } }; an outage or a proxy may answer with a page that is not JSON
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const code = data?.error?.code;
      if (response.status === 400 && code === this.locationNotFoundCode) throw this.cityNotFound();
      throw new Error(`WeatherAPI answered ${response.status}${code ? `, code ${code}` : ""}`);
    }

    const weather = {
      city: data?.location?.name,
      country: data?.location?.country,
      localTime: data?.location?.localtime,
      condition: data?.current?.condition?.text,
      temperatureC: data?.current?.temp_c,
      feelsLikeC: data?.current?.feelslike_c,
      windKph: data?.current?.wind_kph,
      humidity: data?.current?.humidity,
    };
    // a 200 does not promise the fields, and a missing one would reach the user as "undefined"
    if (Object.values(weather).some((value) => value === undefined || value === null)) {
      throw new Error("WeatherAPI sent no current weather");
    }
    return weather;
  },

  cityNotFound() {
    return Object.assign(new Error("WeatherAPI found no such place"), { code: "CITY_NOT_FOUND" });
  },
};
