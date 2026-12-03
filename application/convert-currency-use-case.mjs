import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { frankfurterApiClient } from "../adapters/frankfurter-api-client.mjs";

export const convertCurrencyUseCase = {
  targetCurrency: "USD",
  maxAmount: 1e12,
  usage: "Напишите сумму и код валюты, например: /convert 100 EUR",

  // amount and currency arrive as the raw words the user typed; every mistake gets its own explanation
  async composeReply({ amount, currency }) {
    if (!amount || !currency) return this.usage;
    if (!/^\d+([.,]\d+)?$/.test(amount)) return `Не понял сумму «${amount}». Напишите число, например 100 или 99,5.`;

    const value = Number(amount.replace(",", "."));
    if (value <= 0) return "Сумма должна быть больше нуля.";
    if (value > this.maxAmount) return "Слишком большая сумма: я перевожу не больше триллиона.";
    if (!/^[a-z]{3}$/i.test(currency)) return `«${currency}» — не код валюты. Нужны три латинские буквы, например EUR, GBP или JPY.`;

    const code = currency.toUpperCase();
    // Frankfurter answers 422 for USD to USD, and there is nothing to convert anyway
    if (code === this.targetCurrency) return `${this.format(value)} ${code} — это уже доллары США 🙂`;

    let quote;
    try {
      quote = await frankfurterApiClient.getLatestRate(code, this.targetCurrency);
    } catch (error) {
      console.error("Frankfurter failed:", error.message);
      return "Сервис курсов валют сейчас недоступен. Попробуйте чуть позже.";
    }
    if (!quote) return `Курсы беру у Европейского центрального банка, а у него нет курса ${code}. Попробуйте EUR, GBP, JPY или CNY.`;

    return [
      `${this.format(value)} ${code} = ${this.format(value * quote.rate)} ${this.targetCurrency}`,
      `Курс ЕЦБ на ${quote.date}: 1 ${code} = ${quote.rate} ${this.targetCurrency}`,
    ].join("\n");
  },

  // at most two decimals, without trailing zeros: 100, 108.56, 0.5
  format(number) {
    return String(Number(number.toFixed(2)));
  },

  async execute(input) {
    await telegramApiClient.sendMessage(input.chatId, await this.composeReply(input));
  },
};
