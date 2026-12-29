import type { Client } from 'discord.js';

export function onReady(client: Client<true>): void {
  console.log(`Kurova online como ${client.user.tag} em ${client.guilds.cache.size} servidor(es).`);
  console.log('0 comando(s) registrados.');
}
