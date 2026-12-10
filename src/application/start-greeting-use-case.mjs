import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
// shortcut: application imports its own presenter, an exception AGENTS.md allows until ports replace it
import { startGreetingPresenter } from "../presentation/start-greeting-presenter.mjs";

// /start: greets the user by the name from the profile (spec 01 FR-2, specs 02–05 FR-3)
export const startGreetingUseCase = {
  // firstName is undefined when the profile has none
  async execute({ chatId, firstName }) {
    await telegramApiClient.sendMessage(chatId, startGreetingPresenter.greeting(firstName));
  },
};
