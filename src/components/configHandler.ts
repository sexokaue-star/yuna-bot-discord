import {
  MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle,
  ActionRowBuilder, type ContainerBuilder,
} from "discord.js";
import { autoroleService, greetingService, guildService, levelService, logService, moderationService, suggestionService, ticketService } from "../modules/shared.js";
import { DEFAULT_GOODBYE, DEFAULT_WELCOME } from "../services/greetingService.js";
import { DEFAULT_PANEL_MESSAGE } from "../services/ticketService.js";
import type { ComponentHandler } from "../structures/types.js";
import { UserError } from "../utils/errors.js";
import { requireAdmin } from "../utils/permissions.js";
import {
  buildAutorolePage, buildConfigHub, buildGreetingPage, buildLevelsPage, buildLogsPage,
  buildModerationPage, buildSuggestionsPage, buildTicketsPage, isConfigurable,
} from "./configPanel.js";

/** Interações do painel /config, roteadas pelo prefixo "config". */
export const configComponentHandler: ComponentHandler = {
  prefix: "config",
  async execute(interaction, parts) {
    if (!interaction.inGuild() || !interaction.guild) {
      throw new UserError("Use o painel dentro de um servidor.");
    }
    requireAdmin(interaction.member as never);
    const guildId = interaction.guild.id;
    const guilds = guildService();
    const greetings = greetingService();
    const action = parts[0] ?? "hub";
    const target = parts[1] ?? "";

    const pageFor = async (module: string): Promise<ContainerBuilder> => {
      const toggles = await guilds.getToggles(guildId);
      if (module === "welcome" || module === "goodbye") {
        return buildGreetingPage(module, toggles[module], await greetings.getConfig(module, guildId));
      }
      if (module === "autorole") return buildAutorolePage(toggles.autorole, await autoroleService().getConfig(guildId));
      if (module === "logs") return buildLogsPage(toggles.logs, await logService().getConfig(guildId));
      if (module === "moderation") return buildModerationPage(toggles.moderation, await moderationService().getConfig(guildId));
      if (module === "suggestions") return buildSuggestionsPage(toggles.suggestions, await suggestionService().getConfig(guildId));
      if (module === "levels") {
        const service = levelService();
        return buildLevelsPage(toggles.levels, await service.getConfig(guildId), await service.listLevelRoles(guildId));
      }
      if (module === "tickets") return buildTicketsPage(toggles.tickets, await ticketService().getConfig(guildId));
      return buildConfigHub(toggles);
    };
    const show = async (container: ContainerBuilder) => {
      if (interaction.isModalSubmit()) {
        await interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
      } else {
        await interaction.update({ components: [container], flags: MessageFlags.IsComponentsV2 });
      }
    };

    if (action === "toggle" && interaction.isStringSelectMenu()) {
      const moduleId = interaction.values[0];
      if (!moduleId) throw new UserError("Nenhum módulo selecionado.");
      await show(buildConfigHub(await guilds.toggleModule(guildId, moduleId)));
      return;
    }
    if (action === "open" && interaction.isStringSelectMenu()) {
      const moduleId = interaction.values[0] ?? "";
      if (!isConfigurable(moduleId)) throw new UserError("Esse módulo ainda não tem página de configuração.");
      await show(await pageFor(moduleId));
      return;
    }
    if (action === "channel" && interaction.isChannelSelectMenu()) {
      const channelId = interaction.values[0] ?? null;
      if (target === "welcome" || target === "goodbye") await greetings.setChannel(target, guildId, channelId);
      else if (target === "logs") await logService().setChannel(guildId, channelId);
      else if (target === "suggestions") await suggestionService().setChannel(guildId, channelId);
      else if (target === "levels") await levelService().setConfig(guildId, { announceChannelId: channelId });
      else throw new UserError("Canal inválido para este módulo.");
      await show(await pageFor(target));
      return;
    }
    if (action === "category" && interaction.isChannelSelectMenu()) {
      await ticketService().setConfig(guildId, { categoryId: interaction.values[0] ?? null });
      await show(await pageFor("tickets"));
      return;
    }
    if (action === "role" && interaction.isRoleSelectMenu()) {
      if (target === "moderation") {
        await moderationService().setModRole(guildId, interaction.values[0] ?? null);
        await show(await pageFor("moderation"));
      } else if (target === "tickets") {
        await ticketService().setConfig(guildId, { staffRoleId: interaction.values[0] ?? null });
        await show(await pageFor("tickets"));
      } else {
        await autoroleService().setRole(guildId, interaction.values[0] ?? null);
        await show(await pageFor("autorole"));
      }
      return;
    }
    if (action === "logevent" && interaction.isStringSelectMenu()) {
      const event = interaction.values[0];
      if (!event) throw new UserError("Nenhum evento selecionado.");
      await logService().toggleEvent(guildId, event);
      await show(await pageFor("logs"));
      return;
    }
    if (action === "editmsg" && interaction.isButton() && (target === "welcome" || target === "goodbye")) {
      const config = await greetings.getConfig(target, guildId);
      const input = new TextInputBuilder()
        .setCustomId("message")
        .setLabel("Mensagem ({user} {server} {memberCount})")
        .setStyle(TextInputStyle.Paragraph)
        .setMaxLength(1000)
        .setValue(config.message ?? (target === "welcome" ? DEFAULT_WELCOME : DEFAULT_GOODBYE));
      const modal = new ModalBuilder()
        .setCustomId(`config:msg:${target}`)
        .setTitle(target === "welcome" ? "Mensagem de boas-vindas" : "Mensagem de despedida")
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
      await interaction.showModal(modal);
      return;
    }
    if (action === "msg" && interaction.isModalSubmit() && (target === "welcome" || target === "goodbye")) {
      await greetings.setMessage(target, guildId, interaction.fields.getTextInputValue("message"));
      await show(await pageFor(target));
      return;
    }
    if (action === "editxp" && interaction.isButton()) {
      const config = await levelService().getConfig(guildId);
      const xp = new TextInputBuilder().setCustomId("xp").setLabel("XP base por mensagem (ganho = base até base+10)")
        .setStyle(TextInputStyle.Short).setMaxLength(4).setValue(String(config.xpPerMessage));
      const cooldown = new TextInputBuilder().setCustomId("cooldown").setLabel("Cooldown em segundos")
        .setStyle(TextInputStyle.Short).setMaxLength(5).setValue(String(config.cooldownSeconds));
      const modal = new ModalBuilder().setCustomId("config:xp").setTitle("XP e cooldown")
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(xp),
          new ActionRowBuilder<TextInputBuilder>().addComponents(cooldown),
        );
      await interaction.showModal(modal);
      return;
    }
    if (action === "xp" && interaction.isModalSubmit()) {
      const xp = Number(interaction.fields.getTextInputValue("xp"));
      const cooldown = Number(interaction.fields.getTextInputValue("cooldown"));
      if (!Number.isInteger(xp) || xp < 1 || xp > 1000) throw new UserError("XP base precisa ser um inteiro de 1 a 1000.");
      if (!Number.isInteger(cooldown) || cooldown < 0 || cooldown > 3600) throw new UserError("Cooldown precisa ser um inteiro de 0 a 3600 segundos.");
      await levelService().setConfig(guildId, { xpPerMessage: xp, cooldownSeconds: cooldown });
      await show(await pageFor("levels"));
      return;
    }
    if (action === "editpanelmsg" && interaction.isButton()) {
      const config = await ticketService().getConfig(guildId);
      const input = new TextInputBuilder().setCustomId("message").setLabel("Mensagem do painel de tickets")
        .setStyle(TextInputStyle.Paragraph).setMaxLength(1000)
        .setValue(config.panelMessage ?? DEFAULT_PANEL_MESSAGE);
      const modal = new ModalBuilder().setCustomId("config:panelmsg").setTitle("Mensagem do painel")
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
      await interaction.showModal(modal);
      return;
    }
    if (action === "panelmsg" && interaction.isModalSubmit()) {
      const message = interaction.fields.getTextInputValue("message").trim();
      await ticketService().setConfig(guildId, { panelMessage: message || null });
      await show(await pageFor("tickets"));
      return;
    }
    // "hub" (voltar) ou ação desconhecida: re-renderiza o hub.
    await show(buildConfigHub(await guilds.getToggles(guildId)));
  },
};
