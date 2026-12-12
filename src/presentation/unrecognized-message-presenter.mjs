// The reply to anything that is not a command (spec 01 FR-4, specs 02–05 FR-4): the user learns the commands
export const unrecognizedMessagePresenter = {
  // "Рад буду помочь, выбери команду" is mandatory; a dash "—" between a command and its description (spec 03, 04 FR-4)
  commandList() {
    return [
      "Рад буду помочь, выбери команду:",
      "/convert <сумма> <из валюты> <в валюту> — конвертация, например /convert 100 USD EUR",
      "/weather <город> — погода сейчас, например /weather Минск",
      "/joke [категория] — шутка, например /joke programming",
      "/dog — случайное фото собаки",
      "/fact — случайный факт",
    ].join("\n");
  },
};
