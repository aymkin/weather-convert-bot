import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";
import { telegramWebhookRouter } from "./telegram-webhook-router.mjs";

export const httpServer = {
  port: Number(process.env.PORT ?? 3002),
  // the public address changes with every tunnel start, so it comes from the environment
  tunnelUrl: process.env.TUNNEL_URL,

  start() {
    const app = new Hono();
    app.route("/telegram", telegramWebhookRouter);
    app.notFound((c) => c.text("Not Found", 404));

    serve({ fetch: app.fetch, port: this.port }, async (info) => {
      console.log(`Server is running on http://localhost:${info.port}`);
      await this.registerWebhook();
    });
  },

  // presentation owns the public address and hands it to the adapter; registered only once the port listens
  async registerWebhook() {
    if (!this.tunnelUrl) {
      console.log("TUNNEL_URL is not set, so no webhook is registered: start a tunnel and pass its https address in TUNNEL_URL (see README)");
      return;
    }

    try {
      const result = await telegramApiClient.setWebhook(`${this.tunnelUrl.replace(/\/+$/, "")}/telegram/webhook`, process.env.WEBHOOK_SECRET);
      console.log("setWebhook:", result);
    } catch (error) {
      console.error("setWebhook failed:", error.message);
    }
  },
};
