// Reply texts of /fact (spec 05, FR-2): plain data in, a string out
export const getFactPresenter = {
  // the fact as the service sent it, in English
  fact(text) {
    return `💡 ${text}`;
  },

  factsUnavailable() {
    return "⚠️ Сервис фактов сейчас недоступен, попробуй позже.";
  },
};
