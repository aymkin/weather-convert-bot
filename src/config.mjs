// The only place that reads process.env: every value the app needs, checked once at start.
// Locally mise puts the variables into the environment (`mise run dev` here, or `mise run dev 12` in the course repo,
// where fnox reads the secrets from 1Password); on Render they come from the service's environment.
const required = ["TELEGRAM_TOKEN", "WEBHOOK_SECRET", "WEATHER_API_KEY"];

const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  throw new Error(`Missing environment variables: ${missing.join(", ")}. Copy .env.example to .env and fill it in, or set them on the host`);
}

export const config = {
  telegramToken: process.env.TELEGRAM_TOKEN,
  // Telegram sends it back in X-Telegram-Bot-Api-Secret-Token with every webhook request
  webhookSecret: process.env.WEBHOOK_SECRET,
  weatherApiKey: process.env.WEATHER_API_KEY,
  // Render sets PORT itself; an empty value from .env counts as unset, since Number("") would be port 0
  port: Number(process.env.PORT || 3002),
  // the address Telegram sends updates to: a tunnel locally, the service's own address on Render;
  // without one the server runs but registers no webhook
  publicUrl: process.env.TUNNEL_URL || process.env.RENDER_EXTERNAL_URL,
};
