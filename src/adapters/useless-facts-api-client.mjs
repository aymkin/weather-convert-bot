// Useless Facts: random true facts in English, free and without a key
export const uselessFactsApiClient = {
  baseUrl: "https://uselessfacts.jsph.pl/api/v2",
  language: "en",
  timeoutMs: 5_000,

  // the text of a random fact; throws an error when the service fails
  async getRandomFact() {
    let response;
    try {
      response = await fetch(`${this.baseUrl}/facts/random?${new URLSearchParams({ language: this.language })}`, {
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new Error(`Useless Facts is unreachable: ${error.cause?.code ?? error.name}`);
    }
    if (!response.ok) throw new Error(`Useless Facts answered ${response.status}`);

    // an outage or a proxy may answer with a page that is not JSON, and a 200 does not promise the text (spec 05, NFR-2)
    const data = await response.json().catch(() => null);
    if (typeof data?.text !== "string" || !data.text.trim()) throw new Error("Useless Facts sent no fact");
    return data.text;
  },
};
