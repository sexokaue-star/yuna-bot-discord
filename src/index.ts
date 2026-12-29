import "dotenv/config";
import { Client, GatewayIntentBits, Partials } from "discord.js";
import { loadEnv } from "./config/env.js";
import { loadEvents } from "./handlers/eventLoader.js";
import { logger } from "./utils/logger.js";
import { startHealthServer } from "./utils/healthServer.js";

const env = loadEnv();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember],
});

loadEvents(client);
startHealthServer(() => client.isReady());

process.on("unhandledRejection", (error) => logger.error("Rejeição não tratada", error));

await client.login(env.discordToken);
