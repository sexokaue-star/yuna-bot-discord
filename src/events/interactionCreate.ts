import { MessageFlags, type Interaction } from "discord.js";
import { configComponentHandler } from "../components/configHandler.js";
import { suggestionComponentHandler } from "../components/suggestionHandler.js";
import { ticketComponentHandler } from "../components/ticketHandler.js";
import { legacyComponentHandler } from "../components/legacyHandler.js";
import { db, ensureUser } from "../database/repositories/legacyRepository.js";
import { MISSIONS, dailyMissions, dayRecife } from "../services/legacyService.js";
import { PermissionFlagsBits } from "discord.js";
import { loadCommands } from "../handlers/commandLoader.js";
import { guildService } from "../modules/shared.js";
import { MODULES } from "../services/moduleRegistry.js";
import { UserError } from "../utils/errors.js";
import { ComponentRouter } from "../handlers/componentRouter.js";
import { handleError } from "../utils/errors.js";

const commands = loadCommands();
const components = new ComponentRouter();
components.register(configComponentHandler);
components.register(suggestionComponentHandler);
components.register(ticketComponentHandler);
components.register(legacyComponentHandler);

export async function onInteractionCreate(interaction: Interaction): Promise<void> {
  try {
    if (interaction.isChatInputCommand()) {
      const command = commands.get(interaction.commandName);
      if (!command) return;
      // Módulo desligado bloqueia o comando — exceto /config, que é
      // justamente onde o administrador religa o módulo.
      if (interaction.inGuild() && interaction.guild && command.data.name !== "config") {
        await guildService().registerGuild(interaction.guild.id, interaction.guild.name);
        const toggles = await guildService().getToggles(interaction.guild.id);
        if (!toggles[command.module]) {
          const name = MODULES.find((m) => m.id === command.module)?.name ?? command.module;
          throw new UserError(`O módulo ${name} está desligado neste servidor. Um administrador liga em /config.`);
        }
      }
      // /cblock: comando só em canal permitido (admin e /cblock//config ignoram).
      if (interaction.inGuild() && interaction.guild && !["cblock", "config"].includes(command.data.name)
        && !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
        const cfg = await db().cblockConfig.findUnique({ where: { guildId: interaction.guild.id } }).catch(() => null);
        if (cfg?.enabled && cfg.channelIds.length > 0 && !cfg.channelIds.includes(interaction.channelId)
          && !cfg.memberIds.includes(interaction.user.id)) {
          throw new UserError(`Comandos só funcionam em ${cfg.channelIds.map((id) => `<#${id}>`).join(", ")} neste servidor.`);
        }
      }
      await command.execute(interaction);
      // Progresso de missão diária (pós-comando, sem erro).
      try {
        const mission = MISSIONS.find((m) => m.command === command.data.name);
        if (mission && dailyMissions(interaction.user.id, dayRecife()).some((m) => m.id === mission.id)) {
          await ensureUser(interaction.user.id);
          await db().missionProgress.upsert({
            where: { userId_day_missionId: { userId: interaction.user.id, day: dayRecife(), missionId: mission.id } },
            update: { progress: { increment: 1 } },
            create: { userId: interaction.user.id, day: dayRecife(), missionId: mission.id, progress: 1 },
          });
        }
      } catch { /* missão nunca quebra o comando */ }
      return;
    }
    if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isChannelSelectMenu() || interaction.isRoleSelectMenu() || interaction.isModalSubmit()) {
      await components.route(interaction);
    }
  } catch (error) {
    const message = handleError(error, `interação ${interaction.id}`);
    if (interaction.isRepliable()) {
      const payload = { content: message, flags: MessageFlags.Ephemeral as const };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(payload).catch(() => undefined);
      } else {
        await interaction.reply(payload).catch(() => undefined);
      }
    }
  }
}
