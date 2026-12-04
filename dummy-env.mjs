// Dummy values for the tests: node --import ./dummy-env.mjs --test
// The modules check these variables when they are imported. Real values are overwritten on purpose:
// no test may reach Telegram or another API, even when a real secret sits in the shell
process.env.TELEGRAM_TOKEN = "test-telegram-token";
process.env.WEBHOOK_SECRET = "test-webhook-secret";
process.env.WEATHER_API_KEY = "test-weather-key";
