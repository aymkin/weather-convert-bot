const token = process.env.TELEGRAM_TOKEN;
if (!token) {
  throw new Error("TELEGRAM_TOKEN is not set: run `mise run start <step>`, fnox reads it from 1Password (see the root fnox.toml)");
}

export const telegramApiClient = {
  // a hung Bot API would hold the webhook request open, and Telegram would deliver the same update again
  timeoutMs: 10_000,

  async call(method, params) {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const data = await response.json();
    if (!data.ok) console.error(`${method} failed:`, data.description);
    return data;
  },

  setWebhook(url, secretToken) {
    return this.call("setWebhook", { url, secret_token: secretToken });
  },

  sendMessage(chatId, text) {
    return this.call("sendMessage", { chat_id: chatId, text });
  },

  // Telegram downloads the photo from the address itself; when it cannot, the answer is ok: false
  sendPhoto(chatId, url) {
    return this.call("sendPhoto", { chat_id: chatId, photo: url });
  },
};
