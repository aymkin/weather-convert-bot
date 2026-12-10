// The /start greeting (spec 01 FR-2, specs 02–05 FR-3): what the bot can do and an example of every command
export const startGreetingPresenter = {
  examples: ["/convert 100 USD EUR", "/weather Минск", "/joke programming", "/dog", "/fact"],

  // firstName is missing when the profile has none: the greeting then goes without it (spec 01, FR-2.1)
  greeting(firstName) {
    const hello = firstName ? `👋 Привет, ${firstName}!` : "👋 Привет!";
    return [
      `${hello} Я умею конвертировать валюты, показывать погоду, шутить, присылать фото собак и рассказывать факты.`,
      "Попробуй, например:",
      ...this.examples,
    ].join("\n");
  },
};
