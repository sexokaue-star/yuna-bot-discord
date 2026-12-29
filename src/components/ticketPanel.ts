import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder,
  SeparatorBuilder, TextDisplayBuilder,
} from "discord.js";
import { DEFAULT_PANEL_MESSAGE } from "../services/ticketService.js";

/** Painel público de abertura de ticket. Preto, limpo, sem accent. */
export function buildTicketPanel(message: string | null): ContainerBuilder {
  return new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `## Atendimento\n${message?.trim() || DEFAULT_PANEL_MESSAGE}`,
    ))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId("ticket:abrir").setLabel("Abrir ticket").setStyle(ButtonStyle.Secondary),
    ));
}

/** Primeira mensagem dentro do canal do ticket. */
export function buildTicketWelcome(userId: string, staffRoleId: string | null): ContainerBuilder {
  return new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `## Ticket de <@${userId}>\nDescreva o que você precisa. ${staffRoleId ? `A equipe <@&${staffRoleId}> já foi avisada.` : "A equipe responde aqui."}`,
    ))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId("ticket:assumir").setLabel("Assumir").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("ticket:fechar").setLabel("Fechar ticket").setStyle(ButtonStyle.Secondary),
    ));
}
