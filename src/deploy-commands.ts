import "dotenv/config";
import { REST, Routes } from "discord.js";
import { loadEnv } from "./config/env.js";
import { loadCommands } from "./handlers/commandLoader.js";
import { logger } from "./utils/logger.js";

const env = loadEnv();
const commands = [...loadCommands().values()].map((c) => c.data.toJSON());

const rest = new REST().setToken(env.discordToken);
await rest.put(Routes.applicationCommands(env.clientId), { body: commands });
logger.info(`${commands.length} comando(s) registrados globalmente.`);
