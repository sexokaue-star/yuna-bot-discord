import { Client, Collection, GatewayIntentBits, type ChatInputCommandInteraction, type SlashCommandBuilder, type SlashCommandOptionsOnlyBuilder } from 'discord.js';

export interface Command {
  data: SlashCommandBuilder | SlashCommandOptionsOnlyBuilder;
  execute: (interaction: ChatInputCommandInteraction, client: KurovaClient) => Promise<void>;
}

export interface ComponentHandler {
  /** Prefixo do customId, ex.: "ticket:" casa "ticket:abrir". */
  prefix: string;
  execute: (interaction: any, client: KurovaClient) => Promise<void>;
}

export interface BotEvent {
  name: string;
  once?: boolean;
  execute: (client: KurovaClient, ...args: any[]) => Promise<void> | void;
}

// Intents: Guilds (servidores/canais), GuildMembers (boas-vindas/autorole),
// GuildMessages + MessageContent (moderação anti-link/palavras e XP).
// GuildMembers e MessageContent são privilegiadas e já estavam ligadas no
// portal para as versões anteriores da Kurova.
export class KurovaClient extends Client {
  readonly commands = new Collection<string, Command>();
  readonly components = new Collection<string, ComponentHandler>();

  constructor() {
    super({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });
  }
}
