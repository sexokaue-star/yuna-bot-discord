import {
  MessageFlags, PermissionFlagsBits, SlashCommandBuilder,
  type ChatInputCommandInteraction, type Guild, type GuildMember, type User,
} from "discord.js";
import { guildService, moderationService, writeModerationLog } from "../../modules/shared.js";
import {
  checkPunishment, formatDuration, splitClearable, MAX_CLEAR, MAX_TIMEOUT_MINUTES,
} from "../../services/moderationService.js";
import type { Command } from "../../structures/types.js";
import { UserError } from "../../utils/errors.js";

const REASON_MAX = 512;

function reasonOf(interaction: ChatInputCommandInteraction): string {
  return interaction.options.getString("motivo")?.trim().slice(0, REASON_MAX) || "Sem motivo informado";
}
function auditReason(interaction: ChatInputCommandInteraction, reason: string): string {
  return `${reason} — por ${interaction.user.username}`.slice(0, REASON_MAX);
}

interface Context { guild: Guild; actor: GuildMember; me: GuildMember; }

async function context(interaction: ChatInputCommandInteraction): Promise<Context> {
  if (!interaction.inGuild() || !interaction.guild) {
    throw new UserError("Use este comando dentro de um servidor.");
  }
  const guild = interaction.guild;
  await guildService().registerGuild(guild.id, guild.name);
  const actor = interaction.member as GuildMember;
  const me = guild.members.me ?? (await guild.members.fetchMe());
  return { guild, actor, me };
}

/** Permissão do Discord OU cargo de moderação configurado no /config. */
async function actorAllowed(ctx: Context, permission: bigint): Promise<boolean> {
  if (ctx.actor.permissions.has(permission)) return true;
  const config = await moderationService().getConfig(ctx.guild.id);
  return Boolean(config.modRoleId && ctx.actor.roles.cache.has(config.modRoleId));
}

async function guardMember(
  ctx: Context, target: GuildMember, permission: bigint,
): Promise<void> {
  const check = checkPunishment({
    actorId: ctx.actor.id, targetId: target.id, botId: ctx.me.id, ownerId: ctx.guild.ownerId,
    actorHasPermission: await actorAllowed(ctx, permission),
    botHasPermission: ctx.me.permissions.has(permission),
    actorHighestRolePosition: ctx.actor.roles.highest.position,
    targetHighestRolePosition: target.roles.highest.position,
    botHighestRolePosition: ctx.me.roles.highest.position,
  });
  if (!check.ok) throw new UserError(check.reason ?? "Não foi possível.");
}

async function tryDm(user: User, content: string): Promise<boolean> {
  return user.send(content).then(() => true).catch(() => false);
}

async function finish(
  interaction: ChatInputCommandInteraction, ctx: Context,
  title: string, lines: string[], reply: string,
): Promise<void> {
  await writeModerationLog(ctx.guild, title, lines);
  await interaction.reply({ content: reply, flags: MessageFlags.Ephemeral });
}

function memberOption(builder: SlashCommandBuilder): SlashCommandBuilder {
  return builder
    .addUserOption((o) => o.setName("usuario").setDescription("Quem vai receber a punição.").setRequired(true))
    .addStringOption((o) => o.setName("motivo").setDescription("Motivo (opcional).").setMaxLength(REASON_MAX)) as SlashCommandBuilder;
}

async function targetMember(interaction: ChatInputCommandInteraction, ctx: Context): Promise<GuildMember> {
  const user = interaction.options.getUser("usuario", true);
  const member = await ctx.guild.members.fetch(user.id).catch(() => null);
  if (!member) throw new UserError("Essa pessoa não é membro deste servidor.");
  return member;
}

export const banCommand: Command = {
  module: "moderation",
  data: memberOption(new SlashCommandBuilder().setName("ban").setDescription("Bane um membro do servidor."))
    .addIntegerOption((o) => o.setName("apagar_dias").setDescription("Dias de mensagens para apagar (0 a 7).").setMinValue(0).setMaxValue(7)),
  async execute(interaction) {
    const ctx = await context(interaction);
    const target = await targetMember(interaction, ctx);
    await guardMember(ctx, target, PermissionFlagsBits.BanMembers);
    const reason = reasonOf(interaction);
    const deleteDays = interaction.options.getInteger("apagar_dias") ?? 0;
    const dm = await tryDm(target.user, `Você foi banido de **${ctx.guild.name}**. Motivo: ${reason}`);
    await target.ban({ reason: auditReason(interaction, reason), deleteMessageSeconds: deleteDays * 86400 });
    await finish(interaction, ctx, "Membro banido",
      [`Usuário: <@${target.id}> (\`${target.id}\`)`, `Por: <@${ctx.actor.id}>`, `Motivo: ${reason}`],
      `<@${target.id}> banido. Motivo: ${reason}${dm ? "" : " (não consegui avisar por DM)"}`);
  },
};

export const kickCommand: Command = {
  module: "moderation",
  data: memberOption(new SlashCommandBuilder().setName("kick").setDescription("Expulsa um membro do servidor.")),
  async execute(interaction) {
    const ctx = await context(interaction);
    const target = await targetMember(interaction, ctx);
    await guardMember(ctx, target, PermissionFlagsBits.KickMembers);
    const reason = reasonOf(interaction);
    const dm = await tryDm(target.user, `Você foi expulso de **${ctx.guild.name}**. Motivo: ${reason}`);
    await target.kick(auditReason(interaction, reason));
    await finish(interaction, ctx, "Membro expulso",
      [`Usuário: <@${target.id}> (\`${target.id}\`)`, `Por: <@${ctx.actor.id}>`, `Motivo: ${reason}`],
      `<@${target.id}> expulso. Motivo: ${reason}${dm ? "" : " (não consegui avisar por DM)"}`);
  },
};

export const timeoutCommand: Command = {
  module: "moderation",
  data: new SlashCommandBuilder().setName("timeout").setDescription("Deixa um membro de castigo por um tempo.")
    .addUserOption((o) => o.setName("usuario").setDescription("Quem vai ficar de castigo.").setRequired(true))
    .addIntegerOption((o) => o.setName("minutos").setDescription("Duração em minutos (máx. 28 dias).").setRequired(true).setMinValue(1).setMaxValue(MAX_TIMEOUT_MINUTES))
    .addStringOption((o) => o.setName("motivo").setDescription("Motivo (opcional).").setMaxLength(REASON_MAX)),
  async execute(interaction) {
    const ctx = await context(interaction);
    const target = await targetMember(interaction, ctx);
    await guardMember(ctx, target, PermissionFlagsBits.ModerateMembers);
    const minutes = interaction.options.getInteger("minutos", true);
    const reason = reasonOf(interaction);
    await target.timeout(minutes * 60_000, auditReason(interaction, reason));
    const dm = await tryDm(target.user, `Você ficou de castigo em **${ctx.guild.name}** por ${formatDuration(minutes)}. Motivo: ${reason}`);
    await finish(interaction, ctx, "Castigo aplicado",
      [`Usuário: <@${target.id}> (\`${target.id}\`)`, `Por: <@${ctx.actor.id}>`, `Duração: ${formatDuration(minutes)}`, `Motivo: ${reason}`],
      `<@${target.id}> de castigo por ${formatDuration(minutes)}. Motivo: ${reason}${dm ? "" : " (não consegui avisar por DM)"}`);
  },
};

export const unbanCommand: Command = {
  module: "moderation",
  data: new SlashCommandBuilder().setName("unban").setDescription("Remove o banimento de um usuário.")
    .addStringOption((o) => o.setName("id").setDescription("ID do usuário banido.").setRequired(true))
    .addStringOption((o) => o.setName("motivo").setDescription("Motivo (opcional).").setMaxLength(REASON_MAX)),
  async execute(interaction) {
    const ctx = await context(interaction);
    const userId = interaction.options.getString("id", true).trim();
    if (!/^\d{17,20}$/.test(userId)) throw new UserError("ID inválido. Copie o ID numérico do usuário.");
    const check = checkPunishment({
      actorId: ctx.actor.id, targetId: userId, botId: ctx.me.id, ownerId: ctx.guild.ownerId,
      actorHasPermission: await actorAllowed(ctx, PermissionFlagsBits.BanMembers),
      botHasPermission: ctx.me.permissions.has(PermissionFlagsBits.BanMembers),
      actorHighestRolePosition: 0, targetHighestRolePosition: 0, botHighestRolePosition: 0,
      targetIsMember: false,
    });
    if (!check.ok) throw new UserError(check.reason ?? "Não foi possível.");
    const ban = await ctx.guild.bans.fetch(userId).catch(() => null);
    if (!ban) throw new UserError("Esse usuário não está banido neste servidor.");
    const reason = reasonOf(interaction);
    await ctx.guild.members.unban(userId, auditReason(interaction, reason));
    await finish(interaction, ctx, "Banimento removido",
      [`Usuário: <@${userId}> (\`${userId}\`)`, `Por: <@${ctx.actor.id}>`, `Motivo: ${reason}`],
      `Banimento de <@${userId}> removido.`);
  },
};

export const clearCommand: Command = {
  module: "moderation",
  data: new SlashCommandBuilder().setName("clear").setDescription("Apaga mensagens recentes do canal.")
    .addIntegerOption((o) => o.setName("quantidade").setDescription(`Quantas mensagens apagar (1 a ${MAX_CLEAR}).`).setRequired(true).setMinValue(1).setMaxValue(MAX_CLEAR)),
  async execute(interaction) {
    const ctx = await context(interaction);
    if (!interaction.channel?.isTextBased() || interaction.channel.isDMBased()) {
      throw new UserError("Use em um canal de texto do servidor.");
    }
    // clear não pune ninguém: só as permissões importam.
    if (!(await actorAllowed(ctx, PermissionFlagsBits.ManageMessages))) {
      throw new UserError("Você não tem permissão para isso.");
    }
    if (!ctx.me.permissions.has(PermissionFlagsBits.ManageMessages)) {
      throw new UserError("Eu não tenho permissão para isso neste servidor.");
    }
    const amount = interaction.options.getInteger("quantidade", true);
    const fetched = await interaction.channel.messages.fetch({ limit: amount });
    const { clearable, tooOld } = splitClearable([...fetched.values()], Date.now());
    let deleted = 0;
    if (clearable.length === 1) {
      await clearable[0]!.delete().catch(() => undefined);
      deleted = 1;
    } else if (clearable.length > 1) {
      const result = await interaction.channel.bulkDelete(clearable, false);
      deleted = result.size;
    }
    const skipped = tooOld.length;
    await finish(interaction, ctx, "Mensagens apagadas",
      [`Canal: <#${interaction.channel.id}>`, `Por: <@${ctx.actor.id}>`, `Apagadas: ${deleted}${skipped ? ` · antigas demais (14+ dias): ${skipped}` : ""}`],
      `${deleted} mensagem(ns) apagada(s).${skipped ? ` ${skipped} tinha(m) mais de 14 dias e o Discord não deixa apagar em massa.` : ""}`);
  },
};

export const warnCommand: Command = {
  module: "moderation",
  data: memberOption(new SlashCommandBuilder().setName("warn").setDescription("Aplica um aviso a um membro.")),
  async execute(interaction) {
    const ctx = await context(interaction);
    const target = await targetMember(interaction, ctx);
    await guardMember(ctx, target, PermissionFlagsBits.ModerateMembers);
    const reason = reasonOf(interaction);
    const service = moderationService();
    await service.addWarn(ctx.guild.id, target.id, ctx.actor.id, reason);
    const total = await service.countWarns(ctx.guild.id, target.id);
    const dm = await tryDm(target.user, `Você recebeu um aviso em **${ctx.guild.name}**. Motivo: ${reason} (total de avisos: ${total})`);
    await finish(interaction, ctx, "Aviso aplicado",
      [`Usuário: <@${target.id}> (\`${target.id}\`)`, `Por: <@${ctx.actor.id}>`, `Motivo: ${reason}`, `Total de avisos: ${total}`],
      `<@${target.id}> avisado. Total de avisos: ${total}.${dm ? "" : " (não consegui avisar por DM)"}`);
  },
};

export const avisosCommand: Command = {
  module: "moderation",
  data: new SlashCommandBuilder().setName("avisos").setDescription("Mostra o histórico de avisos de um membro.")
    .addUserOption((o) => o.setName("usuario").setDescription("De quem ver os avisos.").setRequired(true)),
  async execute(interaction) {
    const ctx = await context(interaction);
    if (!(await actorAllowed(ctx, PermissionFlagsBits.ModerateMembers))) {
      throw new UserError("Você não tem permissão para isso.");
    }
    const user = interaction.options.getUser("usuario", true);
    const service = moderationService();
    const [warns, total] = await Promise.all([
      service.listWarns(ctx.guild.id, user.id, 10),
      service.countWarns(ctx.guild.id, user.id),
    ]);
    if (!total) {
      await interaction.reply({ content: `<@${user.id}> não tem avisos neste servidor.`, flags: MessageFlags.Ephemeral });
      return;
    }
    const lines = warns.map((w) => {
      const when = Math.floor(w.createdAt.getTime() / 1000);
      return `• <t:${when}:D> — ${w.reason ?? "Sem motivo informado"} (por <@${w.moderatorId}>)`;
    });
    await interaction.reply({
      content: `**Avisos de <@${user.id}>** — total: ${total}${total > warns.length ? ` (mostrando os ${warns.length} mais recentes)` : ""}\n${lines.join("\n")}`.slice(0, 1900),
      flags: MessageFlags.Ephemeral,
    });
  },
};

export const moderationCommands: Command[] = [
  banCommand, kickCommand, timeoutCommand, unbanCommand, clearCommand, warnCommand, avisosCommand,
];
