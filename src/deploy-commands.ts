import 'dotenv/config';
import { REST, Routes } from 'discord.js';

// Registra lista vazia para apagar todos os comandos globais antigos.
const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;
if (!token || !clientId) {
  console.error('DISCORD_TOKEN/CLIENT_ID não definidos.');
  process.exit(1);
}
const rest = new REST().setToken(token);
await rest.put(Routes.applicationCommands(clientId), { body: [] });
console.log('Comandos globais apagados: 0 registrados.');
