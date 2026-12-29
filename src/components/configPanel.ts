import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
} from "discord.js";
import type { ModuleToggles } from "../database/repositories/guildRepository.js";
import { MODULES } from "../services/moduleRegistry.js";

/**
 * Hub do /config em Components V2.
 * Identidade da Kurova: preto, limpo, sem cor de destaque no container.
 * Selecionar um módulo no menu alterna ligado/desligado e a tela atualiza no lugar.
 */
export function buildConfigHub(toggles: ModuleToggles): ContainerBuilder {
  const lines = MODULES.map(
    (m) => `${toggles[m.id] ? "🟢" : "⚫"} **${m.name}** — ${m.description}`,
  ).join("\n");

  const select = new StringSelectMenuBuilder()
    .setCustomId("config:toggle")
    .setPlaceholder("Selecione um módulo para ligar ou desligar")
    .addOptions(
      MODULES.map((m) => ({
        label: m.name,
        description: toggles[m.id] ? "Ligado — selecionar desliga" : "Desligado — selecionar liga",
        value: m.id,
      })),
    );

  const open = new StringSelectMenuBuilder()
    .setCustomId("config:open")
    .setPlaceholder("Configurar um módulo")
    .addOptions([
      { label: "Boas-vindas", description: "Canal e mensagem de entrada", value: "welcome" },
      { label: "Despedidas", description: "Canal e mensagem de saída", value: "goodbye" },
      { label: "Autorole", description: "Cargo automático ao entrar", value: "autorole" },
      { label: "Logs", description: "Canal e eventos registrados", value: "logs" },
      { label: "Moderação", description: "Cargo de moderação opcional", value: "moderation" },
      { label: "Sugestões", description: "Canal de sugestões com votação", value: "suggestions" },
      { label: "Níveis", description: "XP, cooldown e anúncio de level up", value: "levels" },
      { label: "Tickets", description: "Categoria, suporte e painel", value: "tickets" },
    ]);

  const back = new ButtonBuilder()
    .setCustomId("config:hub")
    .setLabel("Voltar ao início")
    .setStyle(ButtonStyle.Secondary);

  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent("## Configurações\n-# Módulos deste servidor. As alterações salvam automaticamente."),
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select))
    .addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(open))
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(back));
}

import { ChannelSelectMenuBuilder, ChannelType, RoleSelectMenuBuilder } from "discord.js";
import type { AutoroleConfig, GreetingConfig, LogsConfig } from "../database/repositories/moduleConfigRepository.js";
import type { ModerationConfig } from "../database/repositories/moderationRepository.js";
import type { SuggestionsConfig } from "../database/repositories/suggestionRepository.js";
import type { LevelsConfig, LevelRoleRecord } from "../database/repositories/levelsRepository.js";
import type { TicketsConfig } from "../database/repositories/ticketRepository.js";
import { LOG_EVENTS } from "../services/logService.js";

export const CONFIGURABLE = ["welcome", "goodbye", "autorole", "logs", "moderation", "suggestions", "levels", "tickets"] as const;
export type ConfigurableModule = (typeof CONFIGURABLE)[number];
export function isConfigurable(v: string): v is ConfigurableModule {
  return (CONFIGURABLE as readonly string[]).includes(v);
}

function shell(title: string, subtitle: string, body: string): ContainerBuilder {
  return new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}\n-# ${subtitle}`))
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(body))
    .addSeparatorComponents(new SeparatorBuilder());
}
function backRow(): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("config:hub").setLabel("Voltar").setStyle(ButtonStyle.Secondary),
  );
}
function channelRow(module: string, current: string | null) {
  const select = new ChannelSelectMenuBuilder()
    .setCustomId(`config:channel:${module}`)
    .setPlaceholder(current ? "Trocar canal" : "Escolher canal")
    .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement);
  if (current) select.setDefaultChannels(current);
  return new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(select);
}

export function buildGreetingPage(kind: "welcome" | "goodbye", enabled: boolean, config: GreetingConfig): ContainerBuilder {
  const name = kind === "welcome" ? "Boas-vindas" : "Despedidas";
  const body = [
    `Estado: **${enabled ? "ligado" : "desligado"}** (liga/desliga no menu principal)`,
    `Canal: ${config.channelId ? `<#${config.channelId}>` : "não definido"}`,
    `Mensagem: ${config.message ? `\`${config.message.slice(0, 200)}\`` : "padrão"}`,
    "-# Variáveis: {user} {username} {server} {memberCount}",
  ].join("\n");
  return shell(name, kind === "welcome" ? "Mensagem quando alguém entra." : "Mensagem quando alguém sai.", body)
    .addActionRowComponents(channelRow(kind, config.channelId))
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(`config:editmsg:${kind}`).setLabel("Editar mensagem").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("config:hub").setLabel("Voltar").setStyle(ButtonStyle.Secondary),
    ));
}

export function buildAutorolePage(enabled: boolean, config: AutoroleConfig): ContainerBuilder {
  const body = [
    `Estado: **${enabled ? "ligado" : "desligado"}** (liga/desliga no menu principal)`,
    `Cargo: ${config.roleId ? `<@&${config.roleId}>` : "não definido"}`,
    "-# O cargo do bot precisa estar acima desse cargo na hierarquia.",
  ].join("\n");
  const select = new RoleSelectMenuBuilder().setCustomId("config:role:autorole").setPlaceholder("Escolher cargo");
  if (config.roleId) select.setDefaultRoles(config.roleId);
  return shell("Autorole", "Cargo automático ao entrar.", body)
    .addActionRowComponents(new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(select))
    .addActionRowComponents(backRow());
}

export function buildLogsPage(enabled: boolean, config: LogsConfig): ContainerBuilder {
  const body = [
    `Estado: **${enabled ? "ligado" : "desligado"}** (liga/desliga no menu principal)`,
    `Canal: ${config.channelId ? `<#${config.channelId}>` : "não definido"}`,
    ...LOG_EVENTS.map((e) => `${config.events.includes(e.id) ? "🟢" : "⚫"} ${e.name}`),
  ].join("\n");
  const select = new StringSelectMenuBuilder()
    .setCustomId("config:logevent")
    .setPlaceholder("Selecione um evento para ligar ou desligar")
    .addOptions(LOG_EVENTS.map((e) => ({
      label: e.name, value: e.id,
      description: config.events.includes(e.id) ? "Ligado — selecionar desliga" : "Desligado — selecionar liga",
    })));
  return shell("Logs", "Registro de eventos do servidor.", body)
    .addActionRowComponents(channelRow("logs", config.channelId))
    .addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select))
    .addActionRowComponents(backRow());
}

export function buildModerationPage(enabled: boolean, config: ModerationConfig): ContainerBuilder {
  const body = [
    `Estado: **${enabled ? "ligado" : "desligado"}** (liga/desliga no menu principal)`,
    `Cargo de moderação: ${config.modRoleId ? `<@&${config.modRoleId}>` : "não definido"}`,
    "-# Quem tem esse cargo também pode usar /ban, /kick, /timeout, /warn e /clear, além de quem já tem as permissões do Discord. A hierarquia de cargos continua valendo.",
  ].join("\n");
  const select = new RoleSelectMenuBuilder().setCustomId("config:role:moderation").setPlaceholder("Escolher cargo de moderação");
  if (config.modRoleId) select.setDefaultRoles(config.modRoleId);
  return shell("Moderação", "Punições e controle do servidor.", body)
    .addActionRowComponents(new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(select))
    .addActionRowComponents(backRow());
}

export function buildSuggestionsPage(enabled: boolean, config: SuggestionsConfig): ContainerBuilder {
  const body = [
    `Estado: **${enabled ? "ligado" : "desligado"}** (liga/desliga no menu principal)`,
    `Canal: ${config.channelId ? `<#${config.channelId}>` : "não definido"}`,
    "-# /sugerir envia a sugestão para esse canal com botões de votação.",
  ].join("\n");
  return shell("Sugestões", "Sugestões dos membros com votação.", body)
    .addActionRowComponents(channelRow("suggestions", config.channelId))
    .addActionRowComponents(backRow());
}

export function buildLevelsPage(enabled: boolean, config: LevelsConfig, roles: LevelRoleRecord[]): ContainerBuilder {
  const body = [
    `Estado: **${enabled ? "ligado" : "desligado"}** (liga/desliga no menu principal)`,
    `XP por mensagem: **${config.xpPerMessage}–${config.xpPerMessage + 10}** · cooldown: **${config.cooldownSeconds}s**`,
    `Anúncio de level up: ${config.announceChannelId ? `<#${config.announceChannelId}>` : "no canal onde a pessoa falou"}`,
    roles.length
      ? "Cargos por nível:\n" + roles.map((r) => `Nível **${r.level}** → <@&${r.roleId}>`).join("\n")
      : "Cargos por nível: nenhum (defina com /nivel-cargo adicionar)",
  ].join("\n");
  return shell("Níveis", "XP e nível por mensagem.", body)
    .addActionRowComponents(channelRow("levels", config.announceChannelId))
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId("config:editxp").setLabel("Editar XP e cooldown").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("config:hub").setLabel("Voltar").setStyle(ButtonStyle.Secondary),
    ));
}

export function buildTicketsPage(enabled: boolean, config: TicketsConfig): ContainerBuilder {
  const body = [
    `Estado: **${enabled ? "ligado" : "desligado"}** (liga/desliga no menu principal)`,
    `Categoria dos tickets: ${config.categoryId ? `<#${config.categoryId}>` : "sem categoria"}`,
    `Cargo de suporte: ${config.staffRoleId ? `<@&${config.staffRoleId}>` : "não definido (só administradores)"}`,
    `Painel publicado em: ${config.panelChannelId ? `<#${config.panelChannelId}>` : "ainda não (use /painel-ticket)"}`,
    `Mensagem do painel: ${config.panelMessage ? `\`${config.panelMessage.slice(0, 200)}\`` : "padrão"}`,
    "-# Um ticket aberto por pessoa. Ao fechar, o transcript vai para o canal de logs, se definido.",
  ].join("\n");
  const category = new ChannelSelectMenuBuilder()
    .setCustomId("config:category:tickets")
    .setPlaceholder(config.categoryId ? "Trocar categoria" : "Escolher categoria")
    .addChannelTypes(ChannelType.GuildCategory);
  if (config.categoryId) category.setDefaultChannels(config.categoryId);
  const role = new RoleSelectMenuBuilder().setCustomId("config:role:tickets").setPlaceholder("Escolher cargo de suporte");
  if (config.staffRoleId) role.setDefaultRoles(config.staffRoleId);
  return shell("Tickets", "Atendimento privado com a equipe.", body)
    .addActionRowComponents(new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(category))
    .addActionRowComponents(new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(role))
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId("config:editpanelmsg").setLabel("Editar mensagem do painel").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("config:hub").setLabel("Voltar").setStyle(ButtonStyle.Secondary),
    ));
}
