import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { levelService } from "../../modules/shared.js";
import { levelFromTotalXp } from "../../services/levelService.js";
import type { Command } from "../../structures/types.js";
import { UserError } from "../../utils/errors.js";
import { requireAdmin } from "../../utils/permissions.js";

const rankCommand: Command = {
  module: "levels",
  data: new SlashCommandBuilder().setName("rank").setDescription("Mostra nível, XP e posição no servidor.")
    .addUserOption((o) => o.setName("usuario").setDescription("Quem consultar. Padrão: você.")),
  async execute(interaction) {
    if (!interaction.inGuild() || !interaction.guild) throw new UserError("Use este comando dentro de um servidor.");
    const user = interaction.options.getUser("usuario") ?? interaction.user;
    if (user.bot) throw new UserError("Bots não ganham XP.");
    const info = await levelService().rank(interaction.guild.id, user.id);
    await interaction.reply({
      content: [
        `**${user.username}** — nível **${info.level}** · posição **#${info.position}**`,
        `XP: **${info.xpInLevel}** de ${info.xpForNextLevel} para o próximo nível (total ${info.totalXp})`,
        `-# Mensagens que renderam XP: ${info.messages}`,
      ].join("\n"),
      allowedMentions: { parse: [] },
    });
  },
};

const topCommand: Command = {
  module: "levels",
  data: new SlashCommandBuilder().setName("leaderboard").setDescription("Veja o ranking de níveis do servidor"),
  async execute(interaction) {
    if (!interaction.inGuild() || !interaction.guild) throw new UserError("Use este comando dentro de um servidor.");
    const rows = await levelService().top(interaction.guild.id, 10);
    if (!rows.length) {
      await interaction.reply({ content: "Ninguém tem XP ainda neste servidor.", flags: MessageFlags.Ephemeral });
      return;
    }
    const lines = rows.map((m, i) =>
      `**${i + 1}.** <@${m.userId}> — nível ${levelFromTotalXp(m.totalXp)} · ${m.totalXp} XP`);
    await interaction.reply({
      content: `## Ranking de XP\n${lines.join("\n")}`,
      allowedMentions: { parse: [] },
    });
  },
};

const nivelCargoCommand: Command = {
  module: "levels",
  data: new SlashCommandBuilder().setName("nivel-cargo")
    .setDescription("Cargos entregues ao atingir um nível.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((s) => s.setName("adicionar").setDescription("Define o cargo de um nível.")
      .addIntegerOption((o) => o.setName("nivel").setDescription("Nível necessário.").setRequired(true).setMinValue(1).setMaxValue(200))
      .addRoleOption((o) => o.setName("cargo").setDescription("Cargo entregue.").setRequired(true)))
    .addSubcommand((s) => s.setName("remover").setDescription("Remove o cargo de um nível.")
      .addIntegerOption((o) => o.setName("nivel").setDescription("Nível.").setRequired(true).setMinValue(1).setMaxValue(200)))
    .addSubcommand((s) => s.setName("listar").setDescription("Lista os cargos por nível.")),
  async execute(interaction) {
    if (!interaction.inGuild() || !interaction.guild) throw new UserError("Use este comando dentro de um servidor.");
    requireAdmin(interaction.member as never);
    const service = levelService();
    const sub = interaction.options.getSubcommand();
    if (sub === "adicionar") {
      const level = interaction.options.getInteger("nivel", true);
      const role = interaction.options.getRole("cargo", true);
      if (role.managed) throw new UserError("Esse cargo é gerenciado por uma integração e não pode ser entregue.");
      const me = interaction.guild.members.me;
      if (me && me.roles.highest.position <= role.position) {
        throw new UserError("O cargo do bot precisa estar acima desse cargo na hierarquia.");
      }
      await service.setLevelRole(interaction.guild.id, level, role.id);
      await interaction.reply({
        content: `Quem atingir o nível **${level}** recebe <@&${role.id}>.`,
        flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] },
      });
      return;
    }
    if (sub === "remover") {
      const level = interaction.options.getInteger("nivel", true);
      const removed = await service.removeLevelRole(interaction.guild.id, level);
      await interaction.reply({
        content: removed ? `Cargo do nível **${level}** removido.` : `Não havia cargo no nível **${level}**.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const roles = await service.listLevelRoles(interaction.guild.id);
    await interaction.reply({
      content: roles.length
        ? roles.map((r) => `Nível **${r.level}** → <@&${r.roleId}>`).join("\n")
        : "Nenhum cargo por nível definido. Use /nivel-cargo adicionar.",
      flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] },
    });
  },
};

export const levelCommands: Command[] = [rankCommand, topCommand, nivelCargoCommand];
