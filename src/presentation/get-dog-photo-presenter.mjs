// Reply texts of /dog (spec 04, FR-2): the photo itself goes without a caption, so only the two failures have texts
export const getDogPhotoPresenter = {
  photoUnavailable() {
    return "⚠️ Сервис с фото собак сейчас недоступен, попробуй позже.";
  },

  photoNotSent() {
    return "⚠️ Не получилось отправить фото, попробуй ещё раз.";
  },
};
