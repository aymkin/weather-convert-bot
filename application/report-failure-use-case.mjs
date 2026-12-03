import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// The router's last resort when handling an update fails: the user gets an apology instead of silence
export const reportFailureUseCase = {
  text: "Что-то пошло не так. Попробуйте ещё раз чуть позже.",

  // never throws: it already runs inside the router's catch, so if even this message fails, only the log is left
  async execute({ chatId }) {
    try {
      await telegramApiClient.sendMessage(chatId, this.text);
    } catch (error) {
      console.error("Could not report the failure to the user:", error.message);
    }
  },
};
