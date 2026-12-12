import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { jokeApiClient } from "../adapters/joke-api-client.mjs";
// shortcut: application imports its own presenter, an exception AGENTS.md allows until ports replace it
import { getJokePresenter } from "../presentation/get-joke-presenter.mjs";

// /joke [category]: a random safe joke, from any category or the one named (spec 03, FR-2)
export const getJokeUseCase = {
  // JokeAPI's categories are words of Latin letters; a dot or a comma would change the request path or ask for several categories
  categoryPattern: /^[a-z]+$/i,

  // category: the first word after the command or undefined; extra: the words after the category or undefined
  async execute({ chatId, category, extra }) {
    await telegramApiClient.sendMessage(chatId, await this.composeReply({ category, extra }));
  },

  async composeReply({ category, extra }) {
    // the category is one word (FR-2.5)
    if (extra !== undefined) return getJokePresenter.notUnderstood();
    // no such category can exist, so the service is not asked (spec 03, FR-2: unknown category)
    if (category !== undefined && !this.categoryPattern.test(category)) return getJokePresenter.noJokes(category);

    let joke;
    try {
      joke = await jokeApiClient.getJoke(category);
    } catch (error) {
      // without a category the service asks for Any, where "no jokes" can only mean it is broken
      if (error.code === "NO_JOKES" && category !== undefined) return getJokePresenter.noJokes(category);
      console.error("JokeAPI failed:", error.message);
      return getJokePresenter.jokesUnavailable();
    }
    return getJokePresenter.joke(joke);
  },
};
