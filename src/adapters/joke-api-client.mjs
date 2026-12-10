// JokeAPI: random jokes in English, free and without a key
export const jokeApiClient = {
  baseUrl: "https://v2.jokeapi.dev",
  // the category asked for when the user names none
  anyCategory: "Any",
  timeoutMs: 5_000,

  // { text } for a joke of one part, { setup, delivery } for a joke of two; only safe jokes are asked for (spec 03, FR-2.3).
  // Throws an error with code "NO_JOKES" when the category is unknown or has no safe jokes,
  // and an error without a code when the service fails
  async getJoke(category) {
    let response;
    try {
      response = await fetch(`${this.baseUrl}/joke/${encodeURIComponent(category ?? this.anyCategory)}?safe-mode`, {
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new Error(`JokeAPI is unreachable: ${error.cause?.code ?? error.name}`);
    }

    // an outage or a proxy may answer with a page that is not JSON
    const data = await response.json().catch(() => null);

    // an unknown category and a category without safe jokes both come as 400 with error: true in the body
    if (response.status === 400 && data?.error === true) {
      throw this.noJokes();
    }
    if (!response.ok) throw new Error(`JokeAPI answered ${response.status}`);

    // a 200 does not promise the fields, and a missing one would reach the user as "undefined"
    if (data?.type === "single" && typeof data.joke === "string") return { text: data.joke };
    if (data?.type === "twopart" && typeof data.setup === "string" && typeof data.delivery === "string") {
      return { setup: data.setup, delivery: data.delivery };
    }
    throw new Error("JokeAPI sent no joke");
  },

  noJokes() {
    return Object.assign(new Error("JokeAPI has no jokes in this category"), { code: "NO_JOKES" });
  },
};
