import type {
  ButtonInteraction,
  ChatInputCommandInteraction,
  ModalSubmitInteraction,
  SlashCommandBuilder,
  SlashCommandOptionsOnlyBuilder,
  SlashCommandSubcommandsOnlyBuilder,
  StringSelectMenuInteraction,
  ChannelSelectMenuInteraction,
  RoleSelectMenuInteraction,
} from "discord.js";

export type ModuleId =
  | "moderation" | "welcome" | "goodbye" | "logs" | "tickets"
  | "autorole" | "levels" | "economy" | "utility" | "suggestions";

export interface ModuleDef {
  id: ModuleId;
  name: string;
  description: string;
}

export interface Command {
  data: SlashCommandBuilder | SlashCommandOptionsOnlyBuilder | SlashCommandSubcommandsOnlyBuilder;
  module: ModuleId;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
}

export type ComponentInteraction =
  | ButtonInteraction
  | StringSelectMenuInteraction
  | ChannelSelectMenuInteraction
  | RoleSelectMenuInteraction
  | ModalSubmitInteraction;

/** Handler de componente, roteado pelo prefixo do customId (antes do primeiro ":"). */
export interface ComponentHandler {
  prefix: string;
  execute: (interaction: ComponentInteraction, parts: string[]) => Promise<void>;
}

/** Navegação de painel: cada tela sabe voltar para a anterior. */
export interface PanelScreen {
  id: string;
  parentId: string | null;
}
