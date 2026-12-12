import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { config } from "../config.mjs";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { telegramWebhookRouter } from "./telegram-webhook-router.mjs";
import { commandMenuPresenter } from "./command-menu-presenter.mjs";

export const httpServer = {
  port: config.variables.port,
  // all interfaces: Render routes traffic to 0.0.0.0, and localhost still works for the tunnel
  hostname: "0.0.0.0",
  // a tunnel's address changes with every start, and Render's comes from the host, so it is configuration, not code
  publicUrl: config.variables.publicUrl,

  start() {
    const app = new Hono();
    // only shows the process is up: no secret, no outside call, no configuration in the body
    app.get("/health", (c) => c.json({ status: "ok" }));
    app.route("/telegram", telegramWebhookRouter);
    app.notFound((c) => c.text("Not Found", 404));

    serve({ fetch: app.fetch, port: this.port, hostname: this.hostname }, async (info) => {
      console.log(`Server is running on port ${info.port}`);
      await this.registerWebhook();
      await this.registerCommandMenu();
    });
  },

  // presentation owns the public address and hands it to the adapter; registered only once the port listens
  async registerWebhook() {
    if (!this.publicUrl) {
      console.log("No public address (TUNNEL_URL or RENDER_EXTERNAL_URL), so no webhook is registered: TUNNEL_URL=https://….trycloudflare.com mise run dev");
      return;
    }

    try {
      const result = await telegramApiClient.setWebhook(`${this.publicUrl.replace(/\/+$/, "")}/telegram/webhook`, config.secrets.webhookSecret);
      console.log("setWebhook:", result);
    } catch (error) {
      console.error("setWebhook failed:", error.message);
    }
  },

  // the menu of spec 06 is set at every start, so each environment's bot shows the commands of the code it runs;
  // a failure only goes to the log: the bot still answers commands typed by hand
  async registerCommandMenu() {
    try {
      const result = await telegramApiClient.setMyCommands(commandMenuPresenter.commands());
      console.log("setMyCommands:", result);
    } catch (error) {
      console.error("setMyCommands failed:", error.message);
    }
  },
};
