import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
// shortcut: application imports its own presenter, an exception AGENTS.md allows until ports replace it
import { unrecognizedMessagePresenter } from "../presentation/unrecognized-message-presenter.mjs";

// Anything that is not a command the bot knows: plain text, an unknown command, a sticker or a photo.
// The user never meets silence and learns the commands (spec 01 FR-4, specs 02–05 FR-4)
export const unrecognizedMessageUseCase = {
  async execute({ chatId }) {
    await telegramApiClient.sendMessage(chatId, unrecognizedMessagePresenter.commandList());
  },
};
