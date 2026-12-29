import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from './config/env.js';
import { loadCommands, loadComponents, loadEvents } from './handlers/loader.js';
import { KurovaClient } from './structures/client.js';
import { startDashboard } from './services/dashboard.js';
import { initDatabase, ensureSchema } from './database/index.js';
import { logger } from './utils/logger.js';

const here = dirname(fileURLToPath(import.meta.url));
const env = loadEnv();
const client = new KurovaClient();

await loadCommands(client, join(here, 'commands'));
await loadComponents(client, join(here, 'components'));
await loadEvents(client, join(here, 'events'));

initDatabase(env.databaseUrl);
await ensureSchema().catch((e)=>logger.error('Banco:',e));
startDashboard(env, client);
if (env.noLogin) { logger.info('KUROVA_NO_LOGIN=1: site no ar sem login do bot (troca de serviço).'); } else { await client.login(env.token); logger.info('Login feito.'); }
