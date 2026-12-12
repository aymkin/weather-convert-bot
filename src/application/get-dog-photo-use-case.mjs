import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { dogCeoApiClient } from "../adapters/dog-ceo-api-client.mjs";
// shortcut: application imports its own presenter, an exception AGENTS.md allows until ports replace it
import { getDogPhotoPresenter } from "../presentation/get-dog-photo-presenter.mjs";

// /dog: a random dog photo as a picture without a caption, or a text when it cannot be had (spec 04, FR-2)
export const getDogPhotoUseCase = {
  async execute({ chatId }) {
    let url;
    try {
      url = await dogCeoApiClient.getRandomImageUrl();
    } catch (error) {
      console.error("Dog CEO failed:", error.message);
      await telegramApiClient.sendMessage(chatId, getDogPhotoPresenter.photoUnavailable());
      return;
    }

    if (!(await this.photoDelivered(chatId, url))) {
      await telegramApiClient.sendMessage(chatId, getDogPhotoPresenter.photoNotSent());
    }
  },

  // true when Telegram took the photo; a refusal (ok: false) and a failed call both mean it did not
  async photoDelivered(chatId, url) {
    try {
      return (await telegramApiClient.sendPhoto(chatId, url)).ok === true;
    } catch (error) {
      console.error("sendPhoto failed:", error.message);
      return false;
    }
  },
};
