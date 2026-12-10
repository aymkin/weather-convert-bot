// Reply texts of /convert (spec 01, FR-3): plain data in, a string out
export const convertCurrencyPresenter = {
  formatHint: "Формат: /convert <сумма> <из валюты> <в валюту>\nНапример: /convert 100 USD EUR",
  // the result: at most four decimals, thousands grouped, 1,152.375 (FR-3.1)
  resultFormat: new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }),
  // the amount and the rate keep all their digits, thousands grouped and never as 1e-7
  exactFormat: new Intl.NumberFormat("en-US", { maximumFractionDigits: 20 }),

  // the date is the rate's own: on weekends and holidays it is older than today (FR-3.2)
  converted({ amount, from, to, result, rate, date }) {
    return [
      `💱 ${this.exactFormat.format(amount)} ${from} = ${this.resultFormat.format(result)} ${to}`,
      `Курс на ${date}: 1 ${from} = ${this.exactFormat.format(rate)} ${to}`,
    ].join("\n");
  },

  invalidRequest() {
    return `🤔 Не понял запрос.\n${this.formatHint}`;
  },

  // currencies: the codes the service rejected, ["XXX"]
  unknownCurrency(currencies) {
    return `❌ Не знаю такую валюту (${currencies.join(", ")}).\n${this.formatHint}`;
  },

  ratesUnavailable() {
    return "⚠️ Сервис курсов сейчас недоступен, попробуй позже.";
  },
};
