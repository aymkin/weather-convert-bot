import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

export const echoMessageUseCase = {
  prefix: "Ха-ха-ха, я за тобой повторяю:",

  async execute({ chatId, text, messageId }) {
    if (text) {
      await telegramApiClient.sendMessage(chatId, `${this.prefix} ${text}`);
      return;
    }
    // photo, voice, sticker…: announce it, then send back an exact copy
    await telegramApiClient.sendMessage(chatId, this.prefix);
    await telegramApiClient.copyMessage(chatId, chatId, messageId);
  },
};
