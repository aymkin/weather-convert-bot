// The reply to anything that is not a command (spec 01 FR-4, spec 02 FR-4): the user learns the commands
export const unrecognizedMessagePresenter = {
  // "Рад буду помочь, выбери команду" is mandatory
  commandList() {
    return [
      "Рад буду помочь, выбери команду:",
      "/convert <сумма> <из валюты> <в валюту> — конвертация, например /convert 100 USD EUR",
      "/weather <город> — погода сейчас, например /weather Минск",
    ].join("\n");
  },
};
