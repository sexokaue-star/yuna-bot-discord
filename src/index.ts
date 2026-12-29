import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from './config/env.js';
import { loadCommands, loadComponents, loadEvents } from './handlers/loader.js';
import { KurovaClient } from './structures/client.js';
import { startHealthServer } from './utils/healthServer.js';
import { logger } from './utils/logger.js';

const here = dirname(fileURLToPath(import.meta.url));
const env = loadEnv();
const client = new KurovaClient();

await loadCommands(client, join(here, 'commands'));
await loadComponents(client, join(here, 'components'));
await loadEvents(client, join(here, 'events'));

startHealthServer(env.port);
await client.login(env.token);
logger.info('Login feito.');
