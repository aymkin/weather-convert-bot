const token = process.env.TELEGRAM_TOKEN;
if (!token) {
  throw new Error("TELEGRAM_TOKEN is not set: run `mise run start <step>`, fnox reads it from 1Password (see the root fnox.toml)");
}

export const telegramApiClient = {
  async call(method, params) {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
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

  copyMessage(chatId, fromChatId, messageId) {
    return this.call("copyMessage", { chat_id: chatId, from_chat_id: fromChatId, message_id: messageId });
  },
};
