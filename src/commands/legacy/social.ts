import { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, SlashCommandBuilder } from "discord.js";
import type { Command } from "../../structures/types.js";
import { UserError } from "../../utils/errors.js";
import { formatRemaining } from "../../services/economyService.js";
import { MARRIAGE_COST, PROFESSIONS, cooldownRemaining } from "../../services/legacyService.js";
import { claimCooldown, db, ensureUser, spouseOf } from "../../database/repositories/legacyRepository.js";
import { fmt, panel, replyPanel } from "./ui.js";

const util = (data: Command["data"], execute: Command["execute"]): Command => ({ module: "utility", data, execute });

const afk = util(new SlashCommandBuilder().setName("afk").setDescription("Marque-se como ausente neste servidor")
  .addStringOption((o) => o.setName("motivo").setDescription("Por que você está ausente (opcional)").setMaxLength(100)), async (i) => {
  if (!i.guildId) throw new UserError("O AFK é por servidor; usa num servidor.");
  const motivo = i.options.getString("motivo") ?? "Ausente";
  await db().guildMember.upsert({ where: { guildId_userId: { guildId: i.guildId, userId: i.user.id } },
    update: { afkReason: motivo, afkSince: new Date() }, create: { guildId: i.guildId, userId: i.user.id, afkReason: motivo, afkSince: new Date() } });
  await replyPanel(i, "AFK", `<@${i.user.id}> está ausente: ${motivo}. Quem mencionar você vai ver esse aviso.`, true);
});

const bio = util(new SlashCommandBuilder().setName("bio").setDescription("Defina ou remova a frase do seu perfil")
  .addSubcommand((s) => s.setName("definir").setDescription("Define a sua bio").addStringOption((o) => o.setName("texto").setDescription("Sua frase").setMaxLength(120).setRequired(true)))
  .addSubcommand((s) => s.setName("remover").setDescription("Remove a sua bio")) as unknown as SlashCommandBuilder, async (i) => {
  await ensureUser(i.user.id);
  if (i.options.getSubcommand() === "remover") {
    await db().user.update({ where: { id: i.user.id }, data: { bio: null } });
    await replyPanel(i, "Bio", "Bio removida.", true); return;
  }
  const texto = i.options.getString("texto", true);
  await db().user.update({ where: { id: i.user.id }, data: { bio: texto } });
  await replyPanel(i, "Bio", `Bio definida: ${texto}`, true);
});

const casar = util(new SlashCommandBuilder().setName("casar").setDescription("Peça alguém em casamento")
  .addUserOption((o) => o.setName("usuario").setDescription("Quem você quer pedir em casamento").setRequired(true)), async (i) => {
  const target = i.options.getUser("usuario", true);
  if (target.id === i.user.id) throw new UserError("Você não pode casar com você mesmo.");
  if (target.bot) throw new UserError("Bots não casam.");
  const mine = await spouseOf(i.user.id); if (mine) throw new UserError(`Você já está casado(a) com <@${mine}>. Usa /divorciar antes.`);
  const theirs = await spouseOf(target.id); if (theirs) throw new UserError(`<@${target.id}> já está casado(a) com <@${theirs}>.`);
  const u = await ensureUser(i.user.id);
  if (u.coins < MARRIAGE_COST) throw new UserError(`Casar custa ${fmt(MARRIAGE_COST)} moedas da carteira; você tem ${fmt(u.coins)}.`);
  const expires = Date.now() + 5 * 60_000;
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`legacy:casar:aceitar:${i.user.id}:${target.id}:${expires}`).setLabel("Aceitar").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`legacy:casar:recusar:${i.user.id}:${target.id}:${expires}`).setLabel("Recusar").setStyle(ButtonStyle.Danger),
  );
  await i.reply({ components: [panel("Pedido de casamento", `<@${i.user.id}> pediu <@${target.id}> em casamento.\n-# Só <@${target.id}> aceita ou recusa · expira em 5 min · custa ${fmt(MARRIAGE_COST)} moedas de quem pediu`) , row], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
});

const divorciar = util(new SlashCommandBuilder().setName("divorciar").setDescription("Encerre seu casamento atual"), async (i) => {
  const spouse = await spouseOf(i.user.id);
  if (!spouse) throw new UserError("Você não está casado(a).");
  await db().marriage.deleteMany({ where: { OR: [{ userAId: i.user.id }, { userBId: i.user.id }] } });
  await replyPanel(i, "Divórcio", `<@${i.user.id}> e <@${spouse}> não estão mais casados.`);
});

const rep = util(new SlashCommandBuilder().setName("rep").setDescription("Dê reputação para outro usuário")
  .addUserOption((o) => o.setName("usuario").setDescription("Quem vai receber +1 de reputação").setRequired(true)), async (i) => {
  const target = i.options.getUser("usuario", true);
  if (target.id === i.user.id) throw new UserError("Você não pode dar reputação para si mesmo.");
  if (target.bot) throw new UserError("Bots não recebem reputação.");
  const u = await ensureUser(i.user.id); await ensureUser(target.id);
  if (!(await claimCooldown(i.user.id, "lastRepAt", 24 * 3600_000))) {
    throw new UserError(`Você já deu reputação hoje. Tenta em ${formatRemaining(cooldownRemaining(u.lastRepAt, 24 * 3600_000))}.`);
  }
  const updated = await db().user.update({ where: { id: target.id }, data: { reputation: { increment: 1 } } });
  await replyPanel(i, "Reputação", `<@${i.user.id}> deu +1 de reputação para <@${target.id}>, que agora tem **${fmt(updated.reputation)}**.`);
});

const perfil = util(new SlashCommandBuilder().setName("perfil").setDescription("Veja o perfil de um usuário neste servidor")
  .addUserOption((o) => o.setName("usuario").setDescription("Usuário (padrão: você)")), async (i) => {
  const target = i.options.getUser("usuario") ?? i.user;
  const u = await ensureUser(target.id);
  const spouse = await spouseOf(target.id);
  const pet = await db().pet.findUnique({ where: { userId: target.id } });
  const clan = u.clanId ? await db().clan.findUnique({ where: { id: u.clanId } }) : null;
  const items = await db().userItem.findMany({ where: { userId: target.id, equipped: true } });
  let levelLine = "";
  if (i.guildId) {
    const member = await db().guildMember.findUnique({ where: { guildId_userId: { guildId: i.guildId, userId: target.id } } });
    const profession = PROFESSIONS.find((p) => p.id === member?.profession);
    levelLine = `\nNível neste servidor: **${member?.level ?? 0}** · XP total: **${fmt(member?.totalXp ?? 0)}**${profession ? `\nProfissão: **${profession.name}**` : ""}`;
  }
  const body = [
    `**${target.username}**`,
    u.bio ?? "Use /bio definir para alterar esta frase.",
    `Carteira: **${fmt(u.coins)}** · Banco: **${fmt(u.bank)}**`,
    `Reputação: **${fmt(u.reputation)}**`,
    spouse ? `Casado(a) com <@${spouse}>` : "Solteiro(a)",
    clan ? `Clã: **${clan.name}** [${clan.tag}]` : "Sem clã",
    pet ? `Pet: **${pet.name}** (nível ${pet.level})` : "Sem pet",
    items.length ? `Equipado: ${items.map((x) => x.itemId).join(", ")}` : "",
  ].filter(Boolean).join("\n") + levelLine;
  await replyPanel(i, "Perfil", body);
});

export const socialCommands: Command[] = [afk, bio, casar, divorciar, rep, perfil];
