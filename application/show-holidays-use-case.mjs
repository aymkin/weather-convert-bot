import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { nagerDateApiClient } from "../adapters/nager-date-api-client.mjs";

export const showHolidaysUseCase = {
  holidaysToShow: 3,
  usage: "Напишите код страны, например: /holidays NL",
  countryNames: new Intl.DisplayNames(["ru"], { type: "region" }),
  // a holiday is a calendar day, not a moment: formatting it in UTC keeps the server's time zone from moving it
  dateFormat: new Intl.DateTimeFormat("ru", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),

  // countryCode arrives as the words the user typed after the command
  async composeReply({ countryCode }) {
    if (!countryCode) return this.usage;
    if (!/^[a-z]{2}$/i.test(countryCode)) return `Код страны — две латинские буквы. ${this.usage}`;
    const code = countryCode.toUpperCase();

    let holidays;
    try {
      holidays = await this.findUpcoming(code);
    } catch (error) {
      console.error("Nager.Date failed:", error.message);
      return "Сервис праздников сейчас недоступен. Попробуйте чуть позже.";
    }
    if (!holidays) return `Не знаю праздников для кода ${code}. Проверьте код страны по ISO 3166, например NL, DE или GB (Великобритания).`;
    if (holidays.length === 0) return `Не нашёл ближайших праздников для кода ${code}.`;

    return [`Ближайшие праздники, ${this.countryNames.of(code)}:`, ...holidays.map((holiday) => this.formatHoliday(holiday))].join("\n");
  },

  // the next holidays from today on; late in the year this year's list runs short, and next year's continues it
  async findUpcoming(code) {
    // today in UTC: the API's dates carry no time zone; near midnight this can be a few hours off the user's day
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const year = now.getUTCFullYear();

    const thisYear = await nagerDateApiClient.getPublicHolidays(year, code);
    if (!thisYear) return null;
    let upcoming = thisYear.filter((holiday) => holiday.date >= today);
    if (upcoming.length < this.holidaysToShow) {
      upcoming = upcoming.concat((await nagerDateApiClient.getPublicHolidays(year + 1, code)) ?? []);
    }
    return upcoming.slice(0, this.holidaysToShow);
  },

  // "пт, 25 декабря 2026 г. — Christmas Day (Eerste Kerstdag)"; a regional holiday ends with the regions that have it
  formatHoliday({ date, name, localName, regions }) {
    const day = this.dateFormat.format(new Date(`${date}T00:00:00Z`));
    const local = localName && localName !== name ? ` (${localName})` : "";
    const where = regions.length > 0 ? `, регионы: ${regions.join(", ")}` : "";
    return `${day} — ${name}${local}${where}`;
  },

  async execute(input) {
    await telegramApiClient.sendMessage(input.chatId, await this.composeReply(input));
  },
};
