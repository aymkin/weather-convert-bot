// The only place that reads process.env, split in two:
// - secrets give access (tokens, keys): never in git, never logged;
// - variables only tune the run for its environment (port, public address): safe to log.
// Locally the secrets come from .env (`mise run dev` here) or from 1Password through fnox (`mise run dev 12` in the course repo);
// on Render from the service's secret settings. Every environment has its own bot, so its own secrets.
export const config = {
  secrets: {
    telegramToken: process.env.TELEGRAM_TOKEN?.trim(),
    // Telegram sends it back in X-Telegram-Bot-Api-Secret-Token with every webhook request
    webhookSecret: process.env.WEBHOOK_SECRET?.trim(),
    // Free key after registration: https://www.weatherapi.com/my/
    weatherApiKey: process.env.WEATHER_API_KEY?.trim(),
  },
  variables: {
    // Render sets PORT itself; locally the default
    port: Number(process.env.PORT?.trim() || 3002),
    // the address Telegram sends updates to: a tunnel locally, the service's own address on Render
    publicUrl: process.env.TUNNEL_URL?.trim() || process.env.RENDER_EXTERNAL_URL?.trim(),
  },
};

// Every value is checked at start, and all problems are reported at once: a bot that starts without one of them
// cannot get or answer messages. A message names the environment variable and never quotes its value.
const rules = [
  ["TELEGRAM_TOKEN", config.secrets.telegramToken, /^\d+:[A-Za-z0-9_-]{35}$/, "must look like 123456789:<35 characters> from BotFather"],
  ["WEBHOOK_SECRET", config.secrets.webhookSecret, /^[A-Za-z0-9_-]{1,256}$/, "must be 1–256 characters of A-Z, a-z, 0-9, _ and - (Telegram's rule)"],
  ["WEATHER_API_KEY", config.secrets.weatherApiKey, /^[A-Za-z0-9]+$/, "must be letters and digits only"],
];

const problems = rules.flatMap(([name, value, format, hint]) => {
  if (!value) return [`${name} is missing`];
  return format.test(value) ? [] : [`${name} ${hint}`];
});

if (!config.variables.publicUrl) {
  problems.push("TUNNEL_URL or RENDER_EXTERNAL_URL is missing (locally: TUNNEL_URL=https://….trycloudflare.com mise run dev)");
} else if (URL.parse(config.variables.publicUrl)?.protocol !== "https:") {
  problems.push("TUNNEL_URL or RENDER_EXTERNAL_URL must be an https:// address: Telegram sends webhooks only over HTTPS");
}

if (!(Number.isInteger(config.variables.port) && config.variables.port >= 1 && config.variables.port <= 65535)) {
  problems.push("PORT must be an integer 1–65535");
}

if (problems.length > 0) {
  throw new Error(`Invalid environment: ${problems.join("; ")}. Copy .env.example to .env and fill in the secrets, or set them on the host`);
}
