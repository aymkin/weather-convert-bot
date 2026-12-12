// Reply texts of /joke (spec 03, FR-2): plain data in, a string out
export const getJokePresenter = {
  formatHint: "Формат: /joke или /joke <категория>\nНапример: /joke programming",

  // the joke as the service sent it, in English: { text } of one part, or { setup, delivery } split by an empty line
  joke({ text, setup, delivery }) {
    return text === undefined ? `😄 ${setup}\n\n${delivery}` : `😄 ${text}`;
  },

  notUnderstood() {
    return `🤔 Не понял запрос.\n${this.formatHint}`;
  },

  // the category as typed, so the user sees the typo
  noJokes(category) {
    return `❌ Не нашёл шуток в категории «${category}».\n${this.formatHint}`;
  },

  jokesUnavailable() {
    return "⚠️ Сервис шуток сейчас недоступен, попробуй позже.";
  },
};
