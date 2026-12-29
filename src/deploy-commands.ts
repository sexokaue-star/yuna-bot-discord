import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REST, Routes } from 'discord.js';
import { loadEnv } from './config/env.js';
import { loadModules } from './handlers/loader.js';
import type { Command } from './structures/client.js';
import { logger } from './utils/logger.js';

const here = dirname(fileURLToPath(import.meta.url));
const env = loadEnv();
if (env.noLogin) { logger.info('KUROVA_NO_LOGIN=1: pulando registro de comandos.'); process.exit(0); }
const commands = await loadModules<Command>(join(here, 'commands'));
const body = commands.filter((c) => c?.data?.name).map((c) => c.data.toJSON());
const rest = new REST().setToken(env.token);
await rest.put(Routes.applicationCommands(env.clientId), { body });
logger.info(`Comandos globais registrados: ${body.length}.`);
