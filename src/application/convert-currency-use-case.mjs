import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { frankfurterApiClient } from "../adapters/frankfurter-api-client.mjs";
// shortcut: application imports its own presenter, an exception AGENTS.md allows until ports replace it
import { convertCurrencyPresenter } from "../presentation/convert-currency-presenter.mjs";

// /convert <amount> <from> <to>: the amount at the service's rate, with the rate and its date (spec 01, FR-3)
export const convertCurrencyUseCase = {
  // ISO 4217 codes have three letters, and the crypto tickers Frankfurter also quotes up to four (USDT, AVAX);
  // whether a code exists is the service's call
  currencyPattern: /^[a-z]{3,4}$/i,

  // amount, from and to come parsed by the router, each undefined when it did not parse
  async execute({ chatId, amount, from, to }) {
    await telegramApiClient.sendMessage(chatId, await this.composeReply({ amount, from, to }));
  },

  async composeReply({ amount, from, to }) {
    if (!this.isValid({ amount, from, to })) return convertCurrencyPresenter.invalidRequest();

    // codes are case-insensitive (FR-3): upper-cased once, for the service and for the reply
    const [fromCode, toCode] = [from.toUpperCase(), to.toUpperCase()];
    // the same currency on both sides is asked too: the service answers with the rate 1 (FR-3.3) and still checks the code
    let quote;
    try {
      quote = await frankfurterApiClient.getRate(fromCode, toCode);
    } catch (error) {
      if (error.code === "UNKNOWN_CURRENCY") return convertCurrencyPresenter.unknownCurrency(error.currencies);
      console.error("Frankfurter failed:", error.message);
      return convertCurrencyPresenter.ratesUnavailable();
    }

    const { rate, date } = quote;
    return convertCurrencyPresenter.converted({ amount, from: fromCode, to: toCode, result: amount * rate, rate, date });
  },

  // zero is no amount, and a number of three hundred digits overflows to Infinity
  isValid({ amount, from, to }) {
    return Number.isFinite(amount) && amount > 0 && [from, to].every((code) => this.currencyPattern.test(code ?? ""));
  },
};
