const key = process.env.WEATHER_API_KEY;
if (!key) {
  throw new Error("WEATHER_API_KEY is not set: the key from weatherapi.com (see README)");
}

// WeatherAPI.com: current weather for a place name in any language
export const weatherApiClient = {
  baseUrl: "https://api.weatherapi.com/v1",
  timeoutMs: 5_000,
  // WeatherAPI answers 400 to several mistakes; only this code in the body means "no such place"
  locationNotFoundCode: 1006,

  // { city, country, temperatureC, feelsLikeC, condition, humidity, windKph }; null when no place matches; throws when the service fails
  async getCurrentWeather(city, lang) {
    let response;
    try {
      response = await fetch(`${this.baseUrl}/current.json?${new URLSearchParams({ key, q: city, lang })}`, {
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      // the URL holds the key, so an error that leaves this adapter names only the cause
      throw new Error(`WeatherAPI is unreachable: ${error.cause?.code ?? error.name}`);
    }

    // a refusal carries { error: { code, message } }; a proxy or an outage may send no JSON at all
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const code = data?.error?.code;
      if (response.status === 400 && code === this.locationNotFoundCode) return null;
      throw new Error(`WeatherAPI answered ${response.status}${code ? `, code ${code}` : ""}`);
    }
    if (!data?.location || !data?.current) throw new Error("WeatherAPI sent no current weather");

    return {
      city: data.location.name,
      country: data.location.country,
      temperatureC: data.current.temp_c,
      feelsLikeC: data.current.feelslike_c,
      condition: data.current.condition?.text,
      humidity: data.current.humidity,
      windKph: data.current.wind_kph,
    };
  },
};
