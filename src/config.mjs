// The only place that reads process.env, split in two:
// - secrets give access (tokens, keys): never in git, never logged, required, so a missing one stops the start;
// - variables only tune the run for its environment (port, public address): safe to log, each has a fallback.
// Locally the secrets come from .env (`mise run dev` here) or from 1Password through fnox (`mise run dev 12` in the course repo);
// on Render from the service's secret settings. Every environment has its own bot, so its own secrets.
const secretNames = ["TELEGRAM_TOKEN", "WEBHOOK_SECRET", "WEATHER_API_KEY"];

const missing = secretNames.filter((name) => !process.env[name]);
if (missing.length) {
  throw new Error(`Missing secrets: ${missing.join(", ")}. Copy .env.example to .env and fill it in, or set them on the host`);
}

export const config = {
  secrets: {
    telegramToken: process.env.TELEGRAM_TOKEN,
    // Telegram sends it back in X-Telegram-Bot-Api-Secret-Token with every webhook request
    webhookSecret: process.env.WEBHOOK_SECRET,
    weatherApiKey: process.env.WEATHER_API_KEY,
  },
  variables: {
    // Render sets PORT itself; an empty value counts as unset, since Number("") would be port 0
    port: Number(process.env.PORT || 3002),
    // the address Telegram sends updates to: a tunnel locally, the service's own address on Render;
    // without one the server runs but registers no webhook
    publicUrl: process.env.TUNNEL_URL || process.env.RENDER_EXTERNAL_URL,
  },
};
