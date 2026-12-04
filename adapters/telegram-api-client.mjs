const token = process.env.TELEGRAM_TOKEN;
if (!token) {
  throw new Error("TELEGRAM_TOKEN is not set: the bot token from BotFather (see README)");
}

export const telegramApiClient = {
  baseUrl: "https://api.telegram.org",
  timeoutMs: 10_000,

  async call(method, params) {
    let response;
    try {
      response = await fetch(`${this.baseUrl}/bot${token}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      // the URL holds the bot token, so an error that leaves this adapter names only the method and the cause
      throw new Error(`Telegram ${method} failed: ${error.cause?.code ?? error.name}`);
    }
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
};
