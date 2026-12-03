import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

export const greetUserUseCase = {
  // the one list of commands: /start shows it, and suggestCommandsUseCase repeats it after a hint
  commandsHelp: ["/help — этот список команд"].join("\n"),

  composeReply({ firstName }) {
    const greeting = firstName ? `Привет, ${firstName}!` : "Привет!";
    return `${greeting} Вот что я умею:\n\n${this.commandsHelp}`;
  },

  async execute(input) {
    await telegramApiClient.sendMessage(input.chatId, await this.composeReply(input));
  },
};
