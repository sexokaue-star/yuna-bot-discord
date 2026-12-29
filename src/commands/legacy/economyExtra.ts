import { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, SlashCommandBuilder } from "discord.js";
import type { Command } from "../../structures/types.js";
import { UserError } from "../../utils/errors.js";
import { economyService } from "../../modules/shared.js";
import { formatRemaining } from "../../services/economyService.js";
import { BOXES, COLLECTIONS, CRIME, PRISON_MS, ROB, ROULETTE, boxOutcome, collectOutcome, cooldownRemaining, crimeOutcome, robOutcome, spinRoulette } from "../../services/legacyService.js";
import { adjustCoins, claimCooldown, db, debitCoins, ensureUser, recordTx, transferCoins } from "../../database/repositories/legacyRepository.js";
import { fmt, panel, replyPanel } from "./ui.js";

const eco = (data: Command["data"], execute: Command["execute"]): Command => ({ module: "economy", data, execute });

async function checkPrison(userId: string) {
  const u = await ensureUser(userId);
  if (u.prisonUntil && u.prisonUntil.getTime() > Date.now()) {
    throw new UserError(`Você está preso. Sai em ${formatRemaining(u.prisonUntil.getTime() - Date.now())}.`);
  }
  return u;
}
async function jail(userId: string) {
  await db().user.update({ where: { id: userId }, data: { prisonUntil: new Date(Date.now() + PRISON_MS) } });
}

const crime = eco(new SlashCommandBuilder().setName("crime").setDescription("Tente um golpe no jogo e ganhe moedas"), async (i) => {
  const u = await checkPrison(i.user.id);
  if (!(await claimCooldown(i.user.id, "lastCrimeAt", CRIME.cooldownMs))) {
    throw new UserError(`A poeira ainda não baixou. Tenta em ${formatRemaining(cooldownRemaining(u.lastCrimeAt, CRIME.cooldownMs))}.`);
  }
  const r = crimeOutcome(Math.random, u.coins);
  const after = await adjustCoins(i.user.id, r.success ? r.amount : -r.amount);
  if (!r.success) await jail(i.user.id);
  await recordTx(i.guildId, r.success ? i.client.user.id : i.user.id, r.success ? i.user.id : i.client.user.id, r.amount, r.success ? "Crime" : "Multa do crime", "crime");
  await replyPanel(i, "Crime", r.success
    ? `<@${i.user.id}> deu o golpe e ganhou **+${fmt(r.amount)}** moedas. Carteira: **${fmt(after)}**.`
    : `<@${i.user.id}> foi pego, pagou **${fmt(r.amount)}** de multa${r.clamped ? " (tudo da carteira)" : ""} e ficou preso por 15 minutos. Carteira: **${fmt(after)}**.`);
});

const roubar = eco(new SlashCommandBuilder().setName("roubar").setDescription("Tente roubar moedas da carteira de alguém")
  .addUserOption((o) => o.setName("usuario").setDescription("Quem você quer roubar").setRequired(true)), async (i) => {
  const victim = i.options.getUser("usuario", true);
  if (victim.id === i.user.id) throw new UserError("Você não pode roubar a si mesmo.");
  if (victim.bot) throw new UserError("Bots não carregam moedas na carteira.");
  const u = await checkPrison(i.user.id);
  const v = await ensureUser(victim.id);
  if (v.coins < ROB.victimMin) throw new UserError(`<@${victim.id}> tem só ${fmt(v.coins)} na carteira; o roubo precisa de pelo menos ${fmt(ROB.victimMin)}.`);
  if (!(await claimCooldown(i.user.id, "lastRobAt", ROB.cooldownMs))) {
    throw new UserError(`Você já tentou um roubo há pouco. Tenta em ${formatRemaining(cooldownRemaining(u.lastRobAt, ROB.cooldownMs))}.`);
  }
  const r = robOutcome(Math.random, u.coins, v.coins);
  if (r.success) {
    await adjustCoins(victim.id, -r.amount);
    const after = await adjustCoins(i.user.id, r.amount);
    await recordTx(i.guildId, victim.id, i.user.id, r.amount, "Roubo", "roubar");
    await replyPanel(i, "Roubar", `<@${i.user.id}> roubou **${fmt(r.amount)}** moedas de <@${victim.id}>. Carteira: **${fmt(after)}**.`);
  } else {
    await adjustCoins(i.user.id, -r.amount);
    const after = (await ensureUser(i.user.id)).coins;
    if (r.amount > 0) await adjustCoins(victim.id, r.amount);
    await jail(i.user.id);
    await recordTx(i.guildId, i.user.id, victim.id, r.amount, "Multa do roubo", "roubar");
    await replyPanel(i, "Roubar", `<@${i.user.id}> foi pego roubando <@${victim.id}>, pagou **${fmt(r.amount)}** de multa e ficou preso por 15 minutos. Carteira: **${fmt(after)}**.`);
  }
});

const roleta = eco(new SlashCommandBuilder().setName("roleta").setDescription("Aposte moedas no vermelho, preto ou verde")
  .addIntegerOption((o) => o.setName("valor").setDescription(`Quanto apostar (${ROULETTE.min} a ${fmt(ROULETTE.max)})`).setMinValue(ROULETTE.min).setMaxValue(ROULETTE.max).setRequired(true))
  .addStringOption((o) => o.setName("cor").setDescription("Cor da aposta").setRequired(true)
    .addChoices({ name: "Vermelho (2x)", value: "vermelho" }, { name: "Preto (2x)", value: "preto" }, { name: "Verde (14x)", value: "verde" })), async (i) => {
  const bet = i.options.getInteger("valor", true); const color = i.options.getString("cor", true);
  await debitCoins(i.user.id, bet);
  const r = spinRoulette(Math.random, bet, color);
  const after = r.payout > 0 ? await adjustCoins(i.user.id, r.payout) : (await ensureUser(i.user.id)).coins;
  await recordTx(i.guildId, i.user.id, i.client.user.id, bet, "Aposta na roleta", "roleta");
  if (r.payout > 0) await recordTx(i.guildId, i.client.user.id, i.user.id, r.payout, "Prêmio da roleta", "roleta");
  await replyPanel(i, "Roleta", `Saiu **${r.number} (${r.drawn})**. ${r.won ? `<@${i.user.id}> ganhou **+${fmt(r.payout)}** (lucro de ${fmt(r.delta)}).` : `<@${i.user.id}> perdeu **${fmt(bet)}**.`} Carteira: **${fmt(after)}**.`);
});

function collectCommand(name: string, kind: string, field: "lastFishAt" | "lastHuntAt" | "lastMineAt", description: string): Command {
  return eco(new SlashCommandBuilder().setName(name).setDescription(description), async (i) => {
    const u = await ensureUser(i.user.id);
    if (!(await claimCooldown(i.user.id, field, 1800_000))) {
      throw new UserError(`Tenta de novo em ${formatRemaining(cooldownRemaining(u[field], 1800_000))}.`);
    }
    const r = collectOutcome(Math.random, kind);
    const after = await adjustCoins(i.user.id, r.value);
    await recordTx(i.guildId, i.client.user.id, i.user.id, r.value, `Venda: ${r.item}`, kind);
    await replyPanel(i, COLLECTIONS[kind]!.label, `<@${i.user.id}> conseguiu **${r.item}** (${r.rarity}) e vendeu por **+${fmt(r.value)}** moedas. Carteira: **${fmt(after)}**.`);
  });
}

const caixa = eco(new SlashCommandBuilder().setName("caixa").setDescription("Compre e abra uma caixa de prêmios")
  .addStringOption((o) => o.setName("nivel").setDescription("Nível da caixa").setRequired(true)
    .addChoices({ name: "Comum (250)", value: "comum" }, { name: "Rara (1.000)", value: "rara" }, { name: "Lendária (5.000)", value: "lendaria" })), async (i) => {
  const tier = i.options.getString("nivel", true); const box = BOXES[tier]!;
  const u = await ensureUser(i.user.id);
  if (u.coins < box.price) throw new UserError(`A ${box.label} custa ${fmt(box.price)} e você tem ${fmt(u.coins)} na carteira.`);
  if (!(await claimCooldown(i.user.id, "lastBoxAt", 6 * 3600_000))) {
    throw new UserError(`Uma caixa a cada 6h. Tenta em ${formatRemaining(cooldownRemaining(u.lastBoxAt, 6 * 3600_000))}.`);
  }
  await debitCoins(i.user.id, box.price);
  const r = boxOutcome(Math.random, tier);
  const after = await adjustCoins(i.user.id, r.prize);
  let xpLine = "";
  if (i.guildId) {
    const { guildService, levelService } = await import("../../modules/shared.js");
    const toggles = await guildService().getToggles(i.guildId).catch(() => null);
    if (toggles?.levels) {
      const cfg = await levelService().getConfig(i.guildId);
      void cfg;
      const member = await db().guildMember.upsert({ where: { guildId_userId: { guildId: i.guildId, userId: i.user.id } }, update: { totalXp: { increment: r.xp }, xp: { increment: r.xp } }, create: { guildId: i.guildId, userId: i.user.id, totalXp: r.xp, xp: r.xp } });
      void member; xpLine = `\nXP: **+${r.xp}**`;
    }
  }
  await recordTx(i.guildId, i.user.id, i.client.user.id, box.price, box.label, "caixa");
  await recordTx(i.guildId, i.client.user.id, i.user.id, r.prize, `Prêmio da ${box.label}`, "caixa");
  await replyPanel(i, box.label, `<@${i.user.id}> abriu e ganhou **${fmt(r.prize)}** moedas (custo ${fmt(box.price)}). Carteira: **${fmt(after)}**.${xpLine}`);
});

const extrato = eco(new SlashCommandBuilder().setName("extrato").setDescription("Veja seu histórico de transferências")
  .addStringOption((o) => o.setName("tipo").setDescription("Quais mostrar").addChoices({ name: "Todas", value: "todas" }, { name: "Recebidas", value: "recebidas" }, { name: "Enviadas", value: "enviadas" })), async (i) => {
  if (!i.guildId) throw new UserError("O extrato é por servidor; usa num servidor.");
  const tipo = i.options.getString("tipo") ?? "todas";
  const where = tipo === "recebidas" ? { guildId: i.guildId, toId: i.user.id }
    : tipo === "enviadas" ? { guildId: i.guildId, fromId: i.user.id }
    : { guildId: i.guildId, OR: [{ fromId: i.user.id }, { toId: i.user.id }] };
  const rows = await db().transaction.findMany({ where, orderBy: { createdAt: "desc" }, take: 15 });
  const body = rows.length ? rows.map((t) => `${t.toId === i.user.id ? "+" : "-"}**${fmt(t.amount)}** · ${t.description} · <@${t.fromId}> → <@${t.toId}> · <t:${Math.floor(t.createdAt.getTime() / 1000)}:R>`).join("\n") : "Nenhuma movimentação neste servidor ainda.";
  await replyPanel(i, "Extrato", body, true);
});

const transferir = eco(new SlashCommandBuilder().setName("transferir").setDescription("Envie moedas para outro usuário")
  .addUserOption((o) => o.setName("usuario").setDescription("Para quem enviar").setRequired(true))
  .addIntegerOption((o) => o.setName("valor").setDescription("Quanto enviar").setMinValue(1).setRequired(true)), async (i) => {
  const target = i.options.getUser("usuario", true); const amount = i.options.getInteger("valor", true);
  if (target.bot) throw new UserError("Não dá para transferir para um bot.");
  if (target.id === i.user.id) throw new UserError("Você não pode transferir para si mesmo.");
  await transferCoins(i.user.id, target.id, amount);
  await recordTx(i.guildId, i.user.id, target.id, amount, "Transferência", "transferir");
  await replyPanel(i, "Transferência", `<@${i.user.id}> enviou **${fmt(amount)}** moedas para <@${target.id}>.`);
});

const solicitar = eco(new SlashCommandBuilder().setName("solicitar").setDescription("Peça moedas a outro membro")
  .addUserOption((o) => o.setName("usuario").setDescription("Para quem pedir").setRequired(true))
  .addIntegerOption((o) => o.setName("valor").setDescription("Quanto pedir").setMinValue(1).setRequired(true))
  .addStringOption((o) => o.setName("motivo").setDescription("Motivo (opcional)").setMaxLength(100)), async (i) => {
  const target = i.options.getUser("usuario", true); const amount = i.options.getInteger("valor", true);
  const motivo = i.options.getString("motivo");
  if (target.bot || target.id === i.user.id) throw new UserError("Escolha outro usuário de verdade.");
  const expires = Date.now() + 24 * 3600_000;
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`legacy:solicitar:aceitar:${i.user.id}:${target.id}:${amount}:${expires}`).setLabel("Aceitar").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`legacy:solicitar:recusar:${i.user.id}:${target.id}:${amount}:${expires}`).setLabel("Recusar").setStyle(ButtonStyle.Danger),
  );
  const payload = { components: [panel("Solicitação de moedas", `<@${i.user.id}> pediu **${fmt(amount)}** moedas para <@${target.id}>.${motivo ? `\nMotivo: ${motivo}` : ""}\n-# Só <@${target.id}> aceita ou recusa · expira em 24h`)], flags: MessageFlags.IsComponentsV2 as const, allowedMentions: { parse: [] as never[] } };
  await i.reply({ content: `Pedido enviado para <@${target.id}>.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
  const sent = await target.send({ ...payload, components: [...payload.components, row] }).catch(() => null);
  if (!sent && i.channel && "send" in i.channel) await (i.channel as { send: (o: unknown) => Promise<unknown> }).send({ ...payload, components: [...payload.components, row] }).catch(() => undefined);
});

const daily = eco(new SlashCommandBuilder().setName("daily").setDescription("Resgate suas moedas do dia"), async (i) => {
  const service = economyService();
  const amount = await service.dailyAmount(i.inGuild() ? i.guildId : null);
  const r = await service.claim("daily", i.user.id, amount);
  await recordTx(i.guildId, i.client.user.id, i.user.id, r.amount, "Daily", "daily");
  await replyPanel(i, "Daily", `Você recebeu **${fmt(r.amount)}** moedas do dia. Carteira: **${fmt(r.wallet.coins)}**.`);
});

const top = eco(new SlashCommandBuilder().setName("top").setDescription("Veja os membros com mais moedas"), async (i) => {
  const rows = await db().user.findMany({ orderBy: [{ coins: "desc" }], take: 10, where: { coins: { gt: 0 } } });
  const body = rows.length ? rows.map((u, idx) => `**${idx + 1}.** <@${u.id}> — ${fmt(u.coins)} na carteira · ${fmt(u.bank)} no banco`).join("\n") : "Ninguém tem moedas ainda.";
  await replyPanel(i, "Top moedas", body);
});

export const economyExtraCommands: Command[] = [
  crime, roubar, roleta,
  collectCommand("pescar", "pescar", "lastFishAt", "Pesque um peixe e venda por moedas"),
  collectCommand("caçar", "cacar", "lastHuntAt", "Cace um animal e venda por moedas"),
  collectCommand("minerar", "minerar", "lastMineAt", "Minere um minério e venda por moedas"),
  caixa, extrato, transferir, solicitar, daily, top,
];
