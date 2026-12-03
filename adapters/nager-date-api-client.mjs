// Nager.Date: public holidays of about 200 countries, free, no API key
export const nagerDateApiClient = {
  baseUrl: "https://date.nager.at/api/v3",
  timeoutMs: 5_000,

  // one year of a country's holidays in date order, as Nager.Date sends them;
  // null when it has none for the country; throws when the service fails
  async getPublicHolidays(year, countryCode) {
    let response;
    try {
      response = await fetch(`${this.baseUrl}/PublicHolidays/${year}/${encodeURIComponent(countryCode)}`, {
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new Error(`Nager.Date is unreachable: ${error.cause?.code ?? error.name}`);
    }

    // 404: a code it does not know (UK, XX); 204 with no body: a real country it has no data for (IN, AQ)
    if (response.status === 404 || response.status === 204) return null;
    if (!response.ok) throw new Error(`Nager.Date answered ${response.status}`);

    const data = await response.json().catch(() => null);
    if (!Array.isArray(data)) throw new Error("Nager.Date sent no list of holidays");
    // counties: ISO 3166-2 codes of the regions that have the day off; null when the whole country has it
    return data.map((holiday) => ({
      date: holiday.date,
      name: holiday.name,
      localName: holiday.localName,
      regions: holiday.counties ?? [],
    }));
  },
};
