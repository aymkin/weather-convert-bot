// The command menu Telegram shows when the user types "/" (spec 06, FR-1.1): every command of the bot, in this order
export const commandMenuPresenter = {
  // Telegram's limits: a command is 1–32 characters of a-z, 0-9 and _, without the slash; a description is 1–256 characters
  commands() {
    return [
      { command: "start", description: "приветствие и что умеет бот" },
      { command: "convert", description: "конвертация валют: /convert 100 USD EUR" },
      { command: "weather", description: "погода сейчас: /weather Минск" },
      { command: "joke", description: "шутка, можно с категорией: /joke programming" },
      { command: "dog", description: "случайное фото собаки" },
      { command: "fact", description: "случайный факт" },
    ];
  },
};
