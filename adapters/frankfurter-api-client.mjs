// Frankfurter: free exchange rates of the European Central Bank, no API key
export const frankfurterApiClient = {
  baseUrl: "https://api.frankfurter.dev/v1",
  timeoutMs: 5_000,

  // { rate, date } for one unit of `from` in `to`; null when Frankfurter has no such currency; throws when the service fails
  async getLatestRate(from, to) {
    const url = `${this.baseUrl}/latest?${new URLSearchParams({ base: from, symbols: to })}`;
    let response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(this.timeoutMs) });
    } catch (error) {
      throw new Error(`Frankfurter is unreachable: ${error.cause?.code ?? error.name}`);
    }

    // 404: a currency the ECB does not quote (RUB, BYN, XXX); 422: a pair it cannot quote, such as USD to USD
    if (response.status === 404 || response.status === 422) return null;
    if (!response.ok) throw new Error(`Frankfurter answered ${response.status}`);

    const data = await response.json();
    const rate = data.rates?.[to];
    if (typeof rate !== "number") throw new Error(`Frankfurter sent no ${to} rate`);
    return { rate, date: data.date };
  },
};
