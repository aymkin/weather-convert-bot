import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { uselessFactsApiClient } from "../adapters/useless-facts-api-client.mjs";
// shortcut: application imports its own presenter, an exception AGENTS.md allows until ports replace it
import { getFactPresenter } from "../presentation/get-fact-presenter.mjs";

// /fact: a random true fact, in English as the service has it (spec 05, FR-2)
export const getFactUseCase = {
  async execute({ chatId }) {
    await telegramApiClient.sendMessage(chatId, await this.composeReply());
  },

  async composeReply() {
    let fact;
    try {
      fact = await uselessFactsApiClient.getRandomFact();
    } catch (error) {
      console.error("Useless Facts failed:", error.message);
      return getFactPresenter.factsUnavailable();
    }
    return getFactPresenter.fact(fact);
  },
};
