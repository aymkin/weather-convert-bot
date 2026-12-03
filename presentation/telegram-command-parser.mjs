// Turns the text of a Telegram message into a command and its arguments:
// "/weather@my_bot  New York" → { command: "weather", args: "New York" }; text that is not a command → null
export const telegramCommandParser = {
  pattern: /^\/([^\s@]+)(?:@\S+)?(?:\s+([\s\S]*))?$/,

  parse(text) {
    const match = this.pattern.exec((text ?? "").trim());
    if (!match) return null;
    // shortcut: "@bot_name" is dropped unchecked; with the group privacy mode on, commands for other bots never reach this bot
    return { command: match[1].toLowerCase(), args: (match[2] ?? "").trim().replace(/\s+/g, " ") };
  },
};
