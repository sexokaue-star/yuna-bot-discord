import { ChannelType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder, type GuildTextBasedChannel } from "discord.js";
import type { Command } from "../../structures/types.js";
import { UserError } from "../../utils/errors.js";
import { db, ensureUser, adjustCoins } from "../../database/repositories/legacyRepository.js";
import { fmt, replyPanel } from "./ui.js";

const mod = (data: Command["data"], execute: Command["execute"]): Command => ({ module: "moderation", data, execute });
const util = (data: Command["data"], execute: Command["execute"]): Command => ({ module: "utility", data, execute });

function requirePerm(i: Parameters<Command["execute"]>[0], perm: bigint, label: string) {
  if (!i.guild) throw new UserError("Só funciona dentro de um servidor.");
  if (!i.memberPermissions?.has(perm)) throw new UserError(`Você precisa da permissão ${label}.`);
}

async function setLock(i: Parameters<Command["execute"]>[0], lock: boolean) {
  requirePerm(i, PermissionFlagsBits.ManageChannels, "Gerenciar Canais");
  const channel = (i.options.getChannel("canal") ?? i.channel) as GuildTextBasedChannel | null;
  if (!channel || !("permissionOverwrites" in channel)) throw new UserError("Escolha um canal de texto.");
  await channel.permissionOverwrites.edit(i.guild!.roles.everyone, { SendMessages: lock ? false : null });
  await replyPanel(i, lock ? "Lock" : "Unlock", `Canal <#${channel.id}> ${lock ? "trancado para @everyone" : "destrançado"}.`);
}
const lock = mod(new SlashCommandBuilder().setName("lock").setDescription("Tranque um canal para @everyone")
  .addChannelOption((o) => o.setName("canal").setDescription("Canal para trancar (padrão: este canal)").addChannelTypes(ChannelType.GuildText)), (i) => setLock(i, true));
const unlock = mod(new SlashCommandBuilder().setName("unlock").setDescription("Destranque um canal trancado")
  .addChannelOption((o) => o.setName("canal").setDescription("Canal para destrancar (padrão: este canal)").addChannelTypes(ChannelType.GuildText)), (i) => setLock(i, false));

const tempban = mod(new SlashCommandBuilder().setName("tempban").setDescription("Bana um membro por tempo determinado")
  .addUserOption((o) => o.setName("usuario").setDescription("Quem banir temporariamente").setRequired(true))
  .addIntegerOption((o) => o.setName("horas").setDescription("Duração em horas (1-720)").setMinValue(1).setMaxValue(720).setRequired(true))
  .addStringOption((o) => o.setName("motivo").setDescription("Motivo").setMaxLength(200)), async (i) => {
  requirePerm(i, PermissionFlagsBits.BanMembers, "Banir Membros");
  const target = i.options.getUser("usuario", true); const hours = i.options.getInteger("horas", true);
  const reason = i.options.getString("motivo") ?? undefined;
  const member = await i.guild!.members.fetch(target.id).catch(() => null);
  if (member && !member.bannable) throw new UserError("Não consigo banir esse membro (hierarquia).");
  await i.guild!.members.ban(target.id, { reason: `Tempban ${hours}h${reason ? `: ${reason}` : ""}` });
  await db().tempBan.upsert({ where: { guildId_userId: { guildId: i.guildId!, userId: target.id } },
    update: { unbanAt: new Date(Date.now() + hours * 3600_000), reason: reason ?? null },
    create: { guildId: i.guildId!, userId: target.id, unbanAt: new Date(Date.now() + hours * 3600_000), reason: reason ?? null } });
  await replyPanel(i, "Tempban", `<@${target.id}> banido por **${hours}h**${reason ? ` — ${reason}` : ""}. O desbanimento é automático.`);
});

const antiraid = mod(new SlashCommandBuilder().setName("antiraid").setDescription("Proteja o servidor contra raids e spam")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s.setName("ver").setDescription("Veja a configuração"))
  .addSubcommand((s) => s.setName("configurar").setDescription("Configure a proteção")
    .addBooleanOption((o) => o.setName("ligado").setDescription("Ligado").setRequired(true))
    .addIntegerOption((o) => o.setName("idade_minima_dias").setDescription("Idade mínima da conta (dias)").setMinValue(0).setMaxValue(30))
    .addIntegerOption((o) => o.setName("max_entradas_min").setDescription("Máx. entradas por minuto").setMinValue(0).setMaxValue(30))
    .addIntegerOption((o) => o.setName("max_mencoes").setDescription("Máx. menções por mensagem").setMinValue(0).setMaxValue(15))
    .addIntegerOption((o) => o.setName("castigo_min").setDescription("Castigo em minutos").setMinValue(1).setMaxValue(60))) as unknown as SlashCommandBuilder, async (i) => {
  requirePerm(i, PermissionFlagsBits.ManageGuild, "Gerenciar Servidor");
  const cfg = await db().antiraidConfig.upsert({ where: { guildId: i.guildId! }, update: {}, create: { guildId: i.guildId! } });
  if (i.options.getSubcommand() === "configurar") {
    const updated = await db().antiraidConfig.update({ where: { guildId: i.guildId! }, data: {
      enabled: i.options.getBoolean("ligado", true),
      minAccountAgeDays: i.options.getInteger("idade_minima_dias") ?? cfg.minAccountAgeDays,
      maxJoinsPerMinute: i.options.getInteger("max_entradas_min") ?? cfg.maxJoinsPerMinute,
      maxMentions: i.options.getInteger("max_mencoes") ?? cfg.maxMentions,
      timeoutMinutes: i.options.getInteger("castigo_min") ?? cfg.timeoutMinutes,
    } });
    await replyPanel(i, "Anti-raid", `Salvo: **${updated.enabled ? "ligado" : "desligado"}** · conta mínima ${updated.minAccountAgeDays}d · ${updated.maxJoinsPerMinute} entradas/min · ${updated.maxMentions} menções · castigo ${updated.timeoutMinutes}min.`, true);
    return;
  }
  await replyPanel(i, "Anti-raid", `**${cfg.enabled ? "Ligado" : "Desligado"}** · conta mínima ${cfg.minAccountAgeDays}d · ${cfg.maxJoinsPerMinute} entradas/min · ${cfg.maxMentions} menções · castigo ${cfg.timeoutMinutes}min.\nConfigura com /antiraid configurar.`, true);
});

const cblock = mod(new SlashCommandBuilder().setName("cblock").setDescription("Bloqueie comandos fora dos canais permitidos")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s.setName("ver").setDescription("Veja a configuração"))
  .addSubcommand((s) => s.setName("ligar").setDescription("Liga o bloqueio"))
  .addSubcommand((s) => s.setName("desligar").setDescription("Desliga o bloqueio"))
  .addSubcommand((s) => s.setName("permitir").setDescription("Permite um canal").addChannelOption((o) => o.setName("canal").setDescription("Canal permitido").setRequired(true)))
  .addSubcommand((s) => s.setName("remover").setDescription("Remove um canal permitido").addChannelOption((o) => o.setName("canal").setDescription("Canal").setRequired(true))) as unknown as SlashCommandBuilder, async (i) => {
  requirePerm(i, PermissionFlagsBits.ManageGuild, "Gerenciar Servidor");
  const cfg = await db().cblockConfig.upsert({ where: { guildId: i.guildId! }, update: {}, create: { guildId: i.guildId! } });
  const sub = i.options.getSubcommand();
  if (sub === "ligar" || sub === "desligar") {
    await db().cblockConfig.update({ where: { guildId: i.guildId! }, data: { enabled: sub === "ligar" } });
    await replyPanel(i, "Bloqueio de comandos", `Bloqueio **${sub === "ligar" ? "ligado" : "desligado"}**. /cblock e /config sempre funcionam.`, true); return;
  }
  if (sub === "permitir" || sub === "remover") {
    const channel = i.options.getChannel("canal", true);
    const ids = sub === "permitir" ? [...new Set([...cfg.channelIds, channel.id])] : cfg.channelIds.filter((id) => id !== channel.id);
    await db().cblockConfig.update({ where: { guildId: i.guildId! }, data: { channelIds: ids } });
    await replyPanel(i, "Bloqueio de comandos", `Canal <#${channel.id}> ${sub === "permitir" ? "permitido" : "removido dos permitidos"}.`, true); return;
  }
  await replyPanel(i, "Bloqueio de comandos", `**${cfg.enabled ? "Ligado" : "Desligado"}**\nCanais permitidos: ${cfg.channelIds.length ? cfg.channelIds.map((id) => `<#${id}>`).join(", ") : "nenhum"}\nAdministradores ignoram a regra.`, true);
});

const PANEL_DEFAULTS: Record<string, { title: string; body: string }> = {
  "boas-vindas": { title: "Boas-vindas", body: "Seja bem-vindo(a) ao **{servidor}**!\nLeia as regras e, se precisar de ajuda, abra um ticket." },
  regras: { title: "Regras", body: "1. Respeite todo mundo.\n2. Sem spam.\n3. Sem conteúdo proibido.\n4. Suporte pelo ticket." },
  novidades: { title: "Novidades", body: "Fique de olho aqui para as novidades do **{servidor}**." },
  suporte: { title: "Suporte", body: "Precisa de ajuda? Abra um ticket com o painel de tickets." },
};
const painel = mod(new SlashCommandBuilder().setName("painel").setDescription("Envie mensagens formatadas de boas-vindas, regras, novidades e suporte")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addStringOption((o) => o.setName("tipo").setDescription("Tipo do painel").setRequired(true)
    .addChoices(...Object.keys(PANEL_DEFAULTS).map((k) => ({ name: k, value: k }))))
  .addChannelOption((o) => o.setName("canal").setDescription("Canal destino (padrão: este)").addChannelTypes(ChannelType.GuildText))
  .addStringOption((o) => o.setName("texto").setDescription("Texto personalizado (opcional)").setMaxLength(1500)), async (i) => {
  requirePerm(i, PermissionFlagsBits.ManageGuild, "Gerenciar Servidor");
  const kind = i.options.getString("tipo", true);
  const custom = i.options.getString("texto");
  const saved = await db().panelTemplate.findUnique({ where: { guildId_kind: { guildId: i.guildId!, kind } } });
  const title = saved?.title ?? PANEL_DEFAULTS[kind]!.title;
  const body = (custom ?? saved?.body ?? PANEL_DEFAULTS[kind]!.body).replaceAll("{servidor}", i.guild!.name);
  if (custom) await db().panelTemplate.upsert({ where: { guildId_kind: { guildId: i.guildId!, kind } }, update: { body: custom }, create: { guildId: i.guildId!, kind, title, body: custom } });
  const channel = (i.options.getChannel("canal") ?? i.channel) as GuildTextBasedChannel | null;
  if (!channel) throw new UserError("Escolha um canal de texto.");
  const { panel } = await import("./ui.js");
  await channel.send({ components: [panel(title, body)], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
  await replyPanel(i, "Painel", `Painel **${kind}** enviado em <#${channel.id}>.`, true);
});

const autorole = mod(new SlashCommandBuilder().setName("autorole").setDescription("Configure os cargos automáticos de quem entra")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addRoleOption((o) => o.setName("cargo").setDescription("Cargo automático (vazio = ver atual)")), async (i) => {
  requirePerm(i, PermissionFlagsBits.ManageGuild, "Gerenciar Servidor");
  const role = i.options.getRole("cargo");
  if (role) {
    await db().autoroleConfig.upsert({ where: { guildId: i.guildId! }, update: { roleId: role.id }, create: { guildId: i.guildId!, roleId: role.id } });
    await replyPanel(i, "Autorole", `Quem entrar recebe <@&${role.id}>. Liga o módulo Autorole em /config se ainda não estiver ligado.`, true);
    return;
  }
  const cfg = await db().autoroleConfig.findUnique({ where: { guildId: i.guildId! } });
  await replyPanel(i, "Autorole", cfg?.roleId ? `Cargo automático atual: <@&${cfg.roleId}>.` : "Nenhum cargo automático definido. Usa /autorole cargo:<cargo>.", true);
});

const ticket = { module: "tickets" as const, data: new SlashCommandBuilder().setName("ticket").setDescription("Configure os tickets de atendimento do servidor")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s.setName("ver").setDescription("Veja a configuração"))
  .addSubcommand((s) => s.setName("configurar").setDescription("Define categoria e cargo de suporte")
    .addChannelOption((o) => o.setName("categoria").setDescription("Categoria dos tickets").addChannelTypes(ChannelType.GuildCategory))
    .addRoleOption((o) => o.setName("cargo_suporte").setDescription("Cargo de suporte"))) as unknown as SlashCommandBuilder,
  async execute(i: Parameters<Command["execute"]>[0]) {
    requirePerm(i, PermissionFlagsBits.ManageGuild, "Gerenciar Servidor");
    const cfg = await db().ticketsConfig.upsert({ where: { guildId: i.guildId! }, update: {}, create: { guildId: i.guildId! } });
    if (i.options.getSubcommand() === "configurar") {
      const category = i.options.getChannel("categoria"); const role = i.options.getRole("cargo_suporte");
      await db().ticketsConfig.update({ where: { guildId: i.guildId! }, data: { categoryId: category?.id ?? cfg.categoryId, staffRoleId: role?.id ?? cfg.staffRoleId } });
      await replyPanel(i, "Tickets", "Configuração salva. Publica o painel com /painel-ticket.", true); return;
    }
    await replyPanel(i, "Tickets", `Categoria: ${cfg.categoryId ? `<#${cfg.categoryId}>` : "não definida"}\nCargo de suporte: ${cfg.staffRoleId ? `<@&${cfg.staffRoleId}>` : "não definido"}\nPublica o painel com /painel-ticket.`, true);
  } };

const dono = util(new SlashCommandBuilder().setName("dono").setDescription("Painel do dono da Kurova")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addSubcommand((s) => s.setName("estatisticas").setDescription("Servidores, usuários e ping"))
  .addSubcommand((s) => s.setName("moedas").setDescription("Adicionar ou remover moedas")
    .addUserOption((o) => o.setName("usuario").setDescription("Usuário").setRequired(true))
    .addIntegerOption((o) => o.setName("valor").setDescription("Valor (negativo remove)").setRequired(true))) as unknown as SlashCommandBuilder, async (i) => {
  const ownerId = process.env.OWNER_ID;
  if (!ownerId || i.user.id !== ownerId) throw new UserError("Este comando é só do dono da Kurova.");
  if (i.options.getSubcommand() === "moedas") {
    const target = i.options.getUser("usuario", true); const amount = i.options.getInteger("valor", true);
    await ensureUser(target.id);
    const after = await adjustCoins(target.id, amount);
    await replyPanel(i, "Dono — moedas", `<@${target.id}>: ${amount >= 0 ? "+" : ""}${fmt(amount)} moedas. Carteira: **${fmt(after)}**.`, true);
    return;
  }
  const [users, guilds] = await Promise.all([db().user.count(), db().guild.count()]);
  await replyPanel(i, "Dono — estatísticas", `Servidores no banco: **${fmt(guilds)}**\nUsuários no banco: **${fmt(users)}**\nPing: **${Math.round(i.client.ws.ping)}ms**`, true);
});

export const moderationExtraCommands: Command[] = [lock, unlock, tempban, antiraid, cblock, painel, autorole, ticket, dono];
