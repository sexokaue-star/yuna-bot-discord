import 'dotenv/config';
import { Client, GatewayIntentBits } from 'discord.js';
import { startHealthServer } from './utils/healthServer.js';
import { onReady } from './events/ready.js';

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error('DISCORD_TOKEN não definido.');
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once('ready', onReady);

startHealthServer();
await client.login(token);
