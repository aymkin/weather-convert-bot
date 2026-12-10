// The /start greeting (spec 01 FR-2, spec 02 FR-3): what the bot can do and an example of every command
export const startGreetingPresenter = {
  examples: ["/convert 100 USD EUR", "/weather Минск"],

  // firstName is missing when the profile has none: the greeting then goes without it (spec 01, FR-2.1)
  greeting(firstName) {
    const hello = firstName ? `👋 Привет, ${firstName}!` : "👋 Привет!";
    return [`${hello} Я умею конвертировать валюты и показывать погоду.`, "Попробуй, например:", ...this.examples].join("\n");
  },
};
