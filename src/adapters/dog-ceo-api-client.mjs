// Dog CEO: random dog photos, free and without a key
export const dogCeoApiClient = {
  baseUrl: "https://dog.ceo/api",
  timeoutMs: 5_000,

  // the https address of a random dog photo; throws an error when the service fails
  async getRandomImageUrl() {
    let response;
    try {
      response = await fetch(`${this.baseUrl}/breeds/image/random`, { signal: AbortSignal.timeout(this.timeoutMs) });
    } catch (error) {
      throw new Error(`Dog CEO is unreachable: ${error.cause?.code ?? error.name}`);
    }
    if (!response.ok) throw new Error(`Dog CEO answered ${response.status}`);

    // an outage or a proxy may answer with a page that is not JSON
    const data = await response.json().catch(() => null);
    // Telegram fetches the photo itself, so the address must be one it can download
    if (data?.status !== "success" || typeof data.message !== "string" || !data.message.startsWith("https://")) {
      throw new Error("Dog CEO sent no photo address");
    }
    return data.message;
  },
};
