import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { greetUserUseCase } from "./greet-user-use-case.mjs";

// Answers whatever the bot did not understand with a hint and the list of commands, so the user never meets silence
export const suggestCommandsUseCase = {
  // reason names what exactly was not understood: "unknown-command", "plain-text" or "not-text"
  composeReply({ reason, command }) {
    return `${this.hintFor(reason, command)} Вот что я умею:\n\n${greetUserUseCase.commandsHelp}`;
  },

  hintFor(reason, command) {
    switch (reason) {
      case "unknown-command":
        return `Не знаю команду /${command}.`;
      case "not-text":
        return "Стикеры, фото и голосовые я не понимаю, только текстовые команды.";
      default:
        return "Я понимаю только команды.";
    }
  },

  async execute(input) {
    await telegramApiClient.sendMessage(input.chatId, await this.composeReply(input));
  },
};
