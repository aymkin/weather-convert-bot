// Frankfurter: exchange rates of fiat currencies and some crypto, free and without a key
export const frankfurterApiClient = {
  baseUrl: "https://api.frankfurter.dev/v2",
  timeoutMs: 5_000,
  // the body of a 422 names every code the service rejected: "invalid currency: XXX" or "invalid currency: XXX,YYY"
  unknownCurrencyPattern: /invalid currency: ([a-z]+(?:,[a-z]+)*)/i,

  // { date, rate }: one unit of `from` in `to` on the latest date the service has.
  // Throws an error with code "UNKNOWN_CURRENCY" and the rejected `currencies` when the service does not know a code,
  // and an error without a code when the service fails
  async getRate(from, to) {
    let response;
    try {
      response = await fetch(`${this.baseUrl}/rate/${encodeURIComponent(from)}/${encodeURIComponent(to)}`, {
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new Error(`Frankfurter is unreachable: ${error.cause?.code ?? error.name}`);
    }

    // an outage or a proxy may answer with a page that is not JSON
    const data = await response.json().catch(() => null);

    const rejected = response.status === 422 && this.unknownCurrencyPattern.exec(data?.message ?? "")?.[1];
    if (rejected) {
      // a pair of the same unknown code, XXX to XXX, is rejected twice
      const currencies = [...new Set(rejected.split(","))];
      throw Object.assign(new Error(`Frankfurter does not know ${currencies.join(", ")}`), { code: "UNKNOWN_CURRENCY", currencies });
    }
    if (!response.ok) throw new Error(`Frankfurter answered ${response.status}`);

    // a 200 does not promise the fields: without a numeric rate and a date there is nothing to answer with
    if (!Number.isFinite(data?.rate) || typeof data.date !== "string") throw new Error("Frankfurter sent no rate");
    return { date: data.date, rate: data.rate };
  },
};
