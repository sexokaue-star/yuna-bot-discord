import { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import type { Command } from "../../structures/types.js";
import { UserError } from "../../utils/errors.js";
import { CLAN_COST, CLAN_LIMIT, MISSIONS, PET_SPECIES, PROFESSIONS, SHOP_ITEMS, dailyMissions, dayRecife, petDecay, sharePrice } from "../../services/legacyService.js";
import { adjustCoins, db, debitCoins, ensureUser, recordTx } from "../../database/repositories/legacyRepository.js";
import { fmt, panel, replyPanel } from "./ui.js";

const eco = (data: Command["data"], execute: Command["execute"]): Command => ({ module: "economy", data, execute });
const util = (data: Command["data"], execute: Command["execute"]): Command => ({ module: "utility", data, execute });

const trabalhos = eco(new SlashCommandBuilder().setName("trabalhos").setDescription("Veja as profissões e escolha a sua")
  .addStringOption((o) => o.setName("profissao").setDescription("Profissão para escolher").addChoices(...PROFESSIONS.map((p) => ({ name: `${p.name} (nível ${p.minLevel})`, value: p.id })))), async (i) => {
  if (!i.guildId) throw new UserError("As profissões só funcionam dentro de um servidor.");
  const member = await db().guildMember.upsert({ where: { guildId_userId: { guildId: i.guildId, userId: i.user.id } }, update: {}, create: { guildId: i.guildId, userId: i.user.id } });
  const chosen = i.options.getString("profissao");
  if (chosen) {
    const prof = PROFESSIONS.find((p) => p.id === chosen)!;
    if (member.level < prof.minLevel) throw new UserError(`${prof.name} pede nível ${prof.minLevel}; você está no ${member.level}. Faltam ${prof.minLevel - member.level} níveis.`);
    await db().guildMember.update({ where: { guildId_userId: { guildId: i.guildId, userId: i.user.id } }, data: { profession: chosen } });
    await replyPanel(i, "Trabalhos", `Profissão definida: **${prof.name}** (${fmt(prof.min)}–${fmt(prof.max)} moedas por /trabalhar).`, true);
    return;
  }
  const body = PROFESSIONS.map((p) => `${member.level >= p.minLevel ? "✓" : "✗"} **${p.name}** — nível ${p.minLevel} · ${fmt(p.min)}–${fmt(p.max)} moedas${member.profession === p.id ? " · atual" : ""}`).join("\n")
    + `\n\nSeu nível: **${member.level}**. Escolhe com \`/trabalhos profissao:<nome>\`.`;
  await replyPanel(i, "Trabalhos", body, true);
});

const investir = eco(new SlashCommandBuilder().setName("investir").setDescription("Invista suas moedas na bolsa da Kurova")
  .addSubcommand((s) => s.setName("ver").setDescription("Veja preço e sua posição"))
  .addSubcommand((s) => s.setName("comprar").setDescription("Compre cotas").addIntegerOption((o) => o.setName("quantidade").setDescription("Quantas cotas").setMinValue(1).setRequired(true)))
  .addSubcommand((s) => s.setName("vender").setDescription("Venda cotas").addIntegerOption((o) => o.setName("quantidade").setDescription("Quantas cotas (0 = todas)").setMinValue(0).setRequired(true))) as unknown as SlashCommandBuilder, async (i) => {
  const price = sharePrice(); const u = await ensureUser(i.user.id); const sub = i.options.getSubcommand();
  if (sub === "comprar") {
    const qty = i.options.getInteger("quantidade", true); const cost = qty * price;
    await debitCoins(i.user.id, cost);
    const updated = await db().user.update({ where: { id: i.user.id }, data: { shares: { increment: qty }, invested: { increment: cost } } });
    await recordTx(i.guildId, i.user.id, i.client.user.id, cost, "Compra de cotas", "investir");
    await replyPanel(i, "Investir", `Comprou **${qty}** cotas a **${fmt(price)}** = **${fmt(cost)}** moedas. Posição: **${fmt(updated.shares)}** cotas.`);
    return;
  }
  if (sub === "vender") {
    let qty = i.options.getInteger("quantidade", true); if (qty === 0) qty = u.shares;
    if (qty <= 0 || qty > u.shares) throw new UserError(`Você tem ${fmt(u.shares)} cotas.`);
    const value = qty * price;
    const investedCut = u.shares > 0 ? Math.round(u.invested * (qty / u.shares)) : 0;
    await db().user.update({ where: { id: i.user.id }, data: { shares: { decrement: qty }, invested: { decrement: investedCut } } });
    const after = await adjustCoins(i.user.id, value);
    await recordTx(i.guildId, i.client.user.id, i.user.id, value, "Venda de cotas", "investir");
    await replyPanel(i, "Investir", `Vendeu **${qty}** cotas a **${fmt(price)}** = **${fmt(value)}** moedas. Carteira: **${fmt(after)}**.`);
    return;
  }
  const value = u.shares * price;
  await replyPanel(i, "Investir", `Cota da Kurova: **${fmt(price)}** moedas.\nSua posição: **${fmt(u.shares)}** cotas (investido ${fmt(u.invested)}, vale ${fmt(value)}).\nUsa \`/investir comprar\` ou \`/investir vender\`.`, true);
});

const loja = eco(new SlashCommandBuilder().setName("loja").setDescription("Compre temas, banners e decorações e personalize seu perfil")
  .addSubcommand((s) => s.setName("ver").setDescription("Veja os itens e preços"))
  .addSubcommand((s) => s.setName("comprar").setDescription("Compre um item").addStringOption((o) => o.setName("item").setDescription("Item").setRequired(true).addChoices(...SHOP_ITEMS.map((x) => ({ name: `${x.name} (${fmt(x.price)})`, value: x.id })))))
  .addSubcommand((s) => s.setName("equipar").setDescription("Equipe um item seu").addStringOption((o) => o.setName("item").setDescription("Item").setRequired(true).addChoices(...SHOP_ITEMS.map((x) => ({ name: x.name, value: x.id }))))) as unknown as SlashCommandBuilder, async (i) => {
  const sub = i.options.getSubcommand(); await ensureUser(i.user.id);
  if (sub === "ver") {
    const owned = new Set((await db().userItem.findMany({ where: { userId: i.user.id } })).map((x) => x.itemId));
    const u = await ensureUser(i.user.id);
    await replyPanel(i, "Loja", SHOP_ITEMS.map((x) => `**${x.name}** — ${fmt(x.price)} moedas${owned.has(x.id) ? " · seu" : ""}`).join("\n") + `\n\nCarteira: **${fmt(u.coins)}** · Rações do pet: **${u.petFood}**`, true);
    return;
  }
  const itemId = i.options.getString("item", true); const item = SHOP_ITEMS.find((x) => x.id === itemId)!;
  if (sub === "comprar") {
    if (itemId !== "racao-pet" && await db().userItem.findUnique({ where: { userId_itemId: { userId: i.user.id, itemId } } })) throw new UserError("Você já tem esse item.");
    await debitCoins(i.user.id, item.price);
    if (itemId === "racao-pet") await db().user.update({ where: { id: i.user.id }, data: { petFood: { increment: 1 } } });
    else await db().userItem.create({ data: { userId: i.user.id, itemId, equipped: true } });
    await recordTx(i.guildId, i.user.id, i.client.user.id, item.price, `Loja: ${item.name}`, "loja");
    await replyPanel(i, "Loja", `Comprou **${item.name}** por **${fmt(item.price)}** moedas${itemId === "racao-pet" ? "" : " e já equipou"}.`, true);
    return;
  }
  const owned = await db().userItem.findUnique({ where: { userId_itemId: { userId: i.user.id, itemId } } });
  if (!owned) throw new UserError("Você não tem esse item. Compra em /loja comprar.");
  await db().userItem.update({ where: { userId_itemId: { userId: i.user.id, itemId } }, data: { equipped: !owned.equipped } });
  await replyPanel(i, "Loja", `**${item.name}** ${owned.equipped ? "desequipado" : "equipado"}.`, true);
});

async function currentPet(userId: string) {
  const pet = await db().pet.findUnique({ where: { userId } });
  if (!pet) return null;
  const hours = (Date.now() - pet.updatedAt.getTime()) / 3600_000;
  const decayed = petDecay(pet.hunger, pet.happiness, hours);
  return { ...pet, ...decayed };
}
const pet = util(new SlashCommandBuilder().setName("pet").setDescription("Adote e cuide do seu pet")
  .addSubcommand((s) => s.setName("ver").setDescription("Veja seu pet"))
  .addSubcommand((s) => s.setName("adotar").setDescription("Adote um pet (grátis)")
    .addStringOption((o) => o.setName("especie").setDescription("Espécie").setRequired(true).addChoices(...Object.entries(PET_SPECIES).map(([value, name]) => ({ name, value }))))
    .addStringOption((o) => o.setName("nome").setDescription("Nome do pet").setMinLength(2).setMaxLength(20).setRequired(true)))
  .addSubcommand((s) => s.setName("alimentar").setDescription("Alimente (consome 1 ração)"))
  .addSubcommand((s) => s.setName("brincar").setDescription("Brinque com seu pet")) as unknown as SlashCommandBuilder, async (i) => {
  await ensureUser(i.user.id); const sub = i.options.getSubcommand();
  if (sub === "adotar") {
    if (await db().pet.findUnique({ where: { userId: i.user.id } })) throw new UserError("Você já tem um pet.");
    const species = i.options.getString("especie", true); const name = i.options.getString("nome", true);
    await db().pet.create({ data: { userId: i.user.id, species, name } });
    await replyPanel(i, "Pet", `Você adotou **${name}**, um ${PET_SPECIES[species]}. Cuida dele com /pet alimentar e /pet brincar.`);
    return;
  }
  const p = await currentPet(i.user.id);
  if (!p) throw new UserError("Você ainda não tem pet. Adota com /pet adotar.");
  if (sub === "ver") {
    const u = await ensureUser(i.user.id);
    await replyPanel(i, "Pet", `**${p.name}** (${PET_SPECIES[p.species]}) · nível ${p.level} · XP ${p.xp}\nFome: **${Math.round(p.hunger)}/100** · Felicidade: **${Math.round(p.happiness)}/100**\nRações: **${u.petFood}** (compra na /loja)`, true);
    return;
  }
  if (sub === "alimentar") {
    if (p.lastFedAt && Date.now() - p.lastFedAt.getTime() < 600_000) throw new UserError("Ele acabou de comer. Espera 10 minutos.");
    if (p.hunger >= 95) throw new UserError("Ele já está de barriga cheia.");
    const u = await ensureUser(i.user.id);
    if (u.petFood <= 0) throw new UserError("Sem ração. Compra na /loja comprar item:Ração do pet.");
    await db().user.update({ where: { id: i.user.id }, data: { petFood: { decrement: 1 } } });
    let xp = p.xp + 10; let level = p.level;
    while (xp >= 100 * level) { xp -= 100 * level; level++; }
    await db().pet.update({ where: { userId: i.user.id }, data: { hunger: Math.min(100, p.hunger + 35), happiness: Math.min(100, p.happiness + 5), xp, level, updatedAt: new Date(), lastFedAt: new Date() } });
    await replyPanel(i, "Pet", `**${p.name}** comeu e ficou feliz. Nível ${level}.`, true);
    return;
  }
  if (p.lastPlayedAt && Date.now() - p.lastPlayedAt.getTime() < 1800_000) throw new UserError("Ele já brincou há pouco. Espera 30 minutos.");
  let xp = p.xp + 15; let level = p.level;
  while (xp >= 100 * level) { xp -= 100 * level; level++; }
  await db().pet.update({ where: { userId: i.user.id }, data: { happiness: Math.min(100, p.happiness + 25), hunger: Math.max(0, p.hunger - 5), xp, level, updatedAt: new Date(), lastPlayedAt: new Date() } });
  await replyPanel(i, "Pet", `Você brincou com **${p.name}**. Nível ${level}.`, true);
});

const missoes = util(new SlashCommandBuilder().setName("missoes").setDescription("Veja e resgate suas missões diárias")
  .addSubcommand((s) => s.setName("ver").setDescription("Veja as missões de hoje"))
  .addSubcommand((s) => s.setName("resgatar").setDescription("Resgate as concluídas")) as unknown as SlashCommandBuilder, async (i) => {
  await ensureUser(i.user.id);
  const day = dayRecife(); const todays = dailyMissions(i.user.id, day);
  for (const m of todays) await db().missionProgress.upsert({ where: { userId_day_missionId: { userId: i.user.id, day, missionId: m.id } }, update: {}, create: { userId: i.user.id, day, missionId: m.id } });
  const rows = await db().missionProgress.findMany({ where: { userId: i.user.id, day } });
  const byId = new Map(rows.map((r) => [r.missionId, r]));
  if (i.options.getSubcommand() === "resgatar") {
    let coins = 0; let xp = 0; let count = 0;
    for (const m of todays) {
      const r = byId.get(m.id);
      if (r && !r.claimed && r.progress >= m.goal) {
        const claimed = await db().missionProgress.updateMany({ where: { userId: i.user.id, day, missionId: m.id, claimed: false }, data: { claimed: true } });
        if (claimed.count) { coins += m.coins; xp += m.xp; count++; }
      }
    }
    if (!count) throw new UserError("Nenhuma missão concluída para resgatar.");
    const after = await adjustCoins(i.user.id, coins);
    if (i.guildId && xp > 0) await db().guildMember.upsert({ where: { guildId_userId: { guildId: i.guildId, userId: i.user.id } }, update: { totalXp: { increment: xp }, xp: { increment: xp } }, create: { guildId: i.guildId, userId: i.user.id, totalXp: xp, xp } });
    await replyPanel(i, "Missões", `Resgatou **${count}** missão(ões): **+${fmt(coins)}** moedas${i.guildId ? ` e **+${xp}** XP` : ""}. Carteira: **${fmt(after)}**.`, true);
    return;
  }
  await replyPanel(i, "Missões de hoje", todays.map((m) => { const r = byId.get(m.id); return `${r?.claimed ? "✓ resgatada" : (r?.progress ?? 0) >= m.goal ? "✓ pronta" : `${r?.progress ?? 0}/${m.goal}`} **${m.label}** — ${fmt(m.coins)} moedas + ${m.xp} XP`; }).join("\n") + "\n\nResgata com `/missoes resgatar`.", true);
});

const cla = util(new SlashCommandBuilder().setName("cla").setDescription("Crie ou entre em um clã")
  .addSubcommand((s) => s.setName("ver").setDescription("Veja seu clã"))
  .addSubcommand((s) => s.setName("criar").setDescription(`Crie um clã (${fmt(CLAN_COST)} moedas)`)
    .addStringOption((o) => o.setName("nome").setDescription("Nome (3-24)").setMinLength(3).setMaxLength(24).setRequired(true))
    .addStringOption((o) => o.setName("tag").setDescription("Tag (2-5)").setMinLength(2).setMaxLength(5).setRequired(true)))
  .addSubcommand((s) => s.setName("convidar").setDescription("Convide alguém (líder)").addUserOption((o) => o.setName("usuario").setDescription("Quem convidar").setRequired(true)))
  .addSubcommand((s) => s.setName("aceitar").setDescription("Aceite o convite pendente"))
  .addSubcommand((s) => s.setName("depositar").setDescription("Deposite no tesouro").addIntegerOption((o) => o.setName("valor").setDescription("Quanto").setMinValue(1).setRequired(true)))
  .addSubcommand((s) => s.setName("sair").setDescription("Saia do clã")) as unknown as SlashCommandBuilder, async (i) => {
  const u = await ensureUser(i.user.id); const sub = i.options.getSubcommand();
  const myClan = u.clanId ? await db().clan.findUnique({ where: { id: u.clanId }, include: { members: true } }) : null;
  if (sub === "ver") {
    const invite = await db().clanInvite.findUnique({ where: { userId: i.user.id }, include: { clan: true } });
    await replyPanel(i, "Clã", myClan
      ? `**${myClan.name}** [${myClan.tag}] · líder <@${myClan.leaderId}>\nMembros: **${myClan.members.length}/${CLAN_LIMIT}** · Tesouro: **${fmt(myClan.treasury)}** moedas`
      : `Você não está em um clã. Cria com \`/cla criar\` (${fmt(CLAN_COST)} moedas).${invite && invite.expiresAt > new Date() ? `\nConvite pendente: **${invite.clan.name}** — aceita com \`/cla aceitar\`.` : ""}`, true);
    return;
  }
  if (sub === "criar") {
    if (myClan) throw new UserError("Você já está em um clã.");
    const name = i.options.getString("nome", true); const tag = i.options.getString("tag", true).toUpperCase();
    await debitCoins(i.user.id, CLAN_COST);
    try {
      const created = await db().clan.create({ data: { name, tag, leaderId: i.user.id } });
      await db().user.update({ where: { id: i.user.id }, data: { clanId: created.id } });
    } catch { await adjustCoins(i.user.id, CLAN_COST); throw new UserError("Nome ou tag já existe."); }
    await replyPanel(i, "Clã", `Clã **${name}** [${tag}] criado. Convida com /cla convidar.`);
    return;
  }
  if (sub === "aceitar") {
    if (myClan) throw new UserError("Você já está em um clã.");
    const invite = await db().clanInvite.findUnique({ where: { userId: i.user.id }, include: { clan: { include: { members: true } } } });
    if (!invite || invite.expiresAt < new Date()) throw new UserError("Nenhum convite válido.");
    if (invite.clan.members.length >= CLAN_LIMIT) throw new UserError("Esse clã está cheio.");
    await db().user.update({ where: { id: i.user.id }, data: { clanId: invite.clanId } });
    await db().clanInvite.delete({ where: { userId: i.user.id } });
    await replyPanel(i, "Clã", `Você entrou no clã **${invite.clan.name}** [${invite.clan.tag}].`);
    return;
  }
  if (!myClan) throw new UserError("Você não está em um clã.");
  if (sub === "convidar") {
    if (myClan.leaderId !== i.user.id) throw new UserError("Só o líder convida.");
    const target = i.options.getUser("usuario", true);
    if (target.bot) throw new UserError("Bots não entram em clã.");
    await ensureUser(target.id);
    await db().clanInvite.upsert({ where: { userId: target.id }, update: { clanId: myClan.id, fromId: i.user.id, expiresAt: new Date(Date.now() + 24 * 3600_000) }, create: { userId: target.id, clanId: myClan.id, fromId: i.user.id, expiresAt: new Date(Date.now() + 24 * 3600_000) } });
    await replyPanel(i, "Clã", `<@${target.id}> foi convidado(a) para **${myClan.name}**. Aceita com /cla aceitar (24h).`);
    return;
  }
  if (sub === "depositar") {
    const amount = i.options.getInteger("valor", true);
    await debitCoins(i.user.id, amount);
    const updated = await db().clan.update({ where: { id: myClan.id }, data: { treasury: { increment: amount } } });
    await replyPanel(i, "Clã", `Depositou **${fmt(amount)}** no tesouro de **${myClan.name}**, agora com **${fmt(updated.treasury)}**.`);
    return;
  }
  if (myClan.leaderId === i.user.id) throw new UserError("O líder não sai do clã.");
  await db().user.update({ where: { id: i.user.id }, data: { clanId: null } });
  await replyPanel(i, "Clã", `Você saiu do clã **${myClan.name}**.`, true);
});

const pd = util(new SlashCommandBuilder().setName("pd").setDescription("Escolha o teu PD/Lady neste servidor")
  .addSubcommand((s) => s.setName("ver").setDescription("Veja seu PD atual"))
  .addSubcommand((s) => s.setName("escolher").setDescription("Escolha seu PD").addUserOption((o) => o.setName("usuario").setDescription("Seu PD").setRequired(true)))
  .addSubcommand((s) => s.setName("remover").setDescription("Remova seu PD"))
  .addSubcommand((s) => s.setName("configurar").setDescription("Admin: liga e define o cargo")
    .addBooleanOption((o) => o.setName("ligado").setDescription("Sistema ligado").setRequired(true))
    .addRoleOption((o) => o.setName("cargo").setDescription("Cargo que o PD recebe"))) as unknown as SlashCommandBuilder, async (i) => {
  if (!i.guildId || !i.guild) throw new UserError("O PD só funciona dentro de um servidor.");
  const cfg = await db().pdConfig.upsert({ where: { guildId: i.guildId }, update: {}, create: { guildId: i.guildId } });
  const sub = i.options.getSubcommand();
  if (sub === "configurar") {
    if (!i.memberPermissions?.has(PermissionFlagsBits.Administrator)) throw new UserError("Só administradores configuram o PD.");
    const role = i.options.getRole("cargo");
    await db().pdConfig.update({ where: { guildId: i.guildId }, data: { enabled: i.options.getBoolean("ligado", true), roleId: role?.id ?? cfg.roleId } });
    await replyPanel(i, "PD", "Configuração salva.", true); return;
  }
  if (!cfg.enabled) throw new UserError("O sistema de PD está desligado neste servidor.");
  const canChoose = i.memberPermissions?.has(PermissionFlagsBits.Administrator)
    || cfg.permissionMemberIds.includes(i.user.id)
    || (i.member && "roles" in i.member && cfg.permissionRoleIds.some((id) => (i.member as { roles: { cache: Map<string, unknown> } }).roles.cache.has(id)));
  if (sub === "ver") {
    const choice = await db().pdChoice.findUnique({ where: { guildId_ownerId: { guildId: i.guildId, ownerId: i.user.id } } });
    await replyPanel(i, "PD", choice ? `Seu PD é <@${choice.pdId}>.` : "Você ainda não escolheu um PD.", true); return;
  }
  if (!canChoose) throw new UserError("Você não tem permissão para escolher PD neste servidor.");
  const previous = await db().pdChoice.findUnique({ where: { guildId_ownerId: { guildId: i.guildId, ownerId: i.user.id } } });
  const syncRole = async (userId: string, add: boolean) => {
    if (!cfg.roleId) return;
    const member = await i.guild!.members.fetch(userId).catch(() => null);
    if (!member) return;
    if (add) await member.roles.add(cfg.roleId).catch(() => undefined);
    else {
      const still = await db().pdChoice.count({ where: { guildId: i.guildId!, pdId: userId } });
      if (still === 0) await member.roles.remove(cfg.roleId).catch(() => undefined);
    }
  };
  if (sub === "remover") {
    await db().pdChoice.deleteMany({ where: { guildId: i.guildId, ownerId: i.user.id } });
    if (previous) await syncRole(previous.pdId, false);
    await replyPanel(i, "PD", "PD removido.", true); return;
  }
  const target = i.options.getUser("usuario", true);
  if (target.bot || target.id === i.user.id) throw new UserError("Escolha outra pessoa de verdade.");
  await db().pdChoice.upsert({ where: { guildId_ownerId: { guildId: i.guildId, ownerId: i.user.id } }, update: { pdId: target.id, since: new Date() }, create: { guildId: i.guildId, ownerId: i.user.id, pdId: target.id } });
  if (previous && previous.pdId !== target.id) await syncRole(previous.pdId, false);
  await syncRole(target.id, true);
  await replyPanel(i, "PD", `<@${target.id}> agora é o PD de <@${i.user.id}>.`);
});

export const QUESTIONS = [
  { q: "Qual é a capital do Brasil?", options: ["São Paulo", "Brasília", "Rio de Janeiro", "Salvador"], answer: 1 },
  { q: "Quanto é 7 x 8?", options: ["54", "56", "64", "48"], answer: 1 },
  { q: "Qual planeta é conhecido como planeta vermelho?", options: ["Vênus", "Júpiter", "Marte", "Saturno"], answer: 2 },
  { q: "Quem pintou a Mona Lisa?", options: ["Van Gogh", "Picasso", "Da Vinci", "Monet"], answer: 2 },
  { q: "Qual é o maior oceano da Terra?", options: ["Atlântico", "Índico", "Ártico", "Pacífico"], answer: 3 },
  { q: "Quantos lados tem um hexágono?", options: ["5", "6", "7", "8"], answer: 1 },
  { q: "Qual é a fórmula da água?", options: ["CO2", "O2", "H2O", "NaCl"], answer: 2 },
  { q: "Em que ano o Brasil foi descoberto pelos portugueses?", options: ["1500", "1492", "1600", "1450"], answer: 0 },
  { q: "Qual animal é conhecido como melhor amigo do homem?", options: ["Gato", "Cachorro", "Cavalo", "Papagaio"], answer: 1 },
  { q: "Quanto é 15% de 200?", options: ["20", "25", "30", "35"], answer: 2 },
] as const;

const apostar = util(new SlashCommandBuilder().setName("apostar").setDescription("Duele na Arena e ganhe XP respondendo perguntas")
  .addSubcommand((s) => s.setName("duelo").setDescription("Desafie um membro para um duelo de 5 perguntas").addUserOption((o) => o.setName("adversario").setDescription("Quem você quer desafiar").setRequired(true)))
  .addSubcommand((s) => s.setName("ranking").setDescription("Veja o ranking da Arena"))
  .addSubcommand((s) => s.setName("campeonato").setDescription("Veja os campeonatos da Arena neste servidor"))
  .addSubcommand((s) => s.setName("conquistas").setDescription("Veja suas conquistas da Arena").addUserOption((o) => o.setName("usuario").setDescription("De quem ver"))) as unknown as SlashCommandBuilder, async (i) => {
  const sub = i.options.getSubcommand();
  if (sub === "ranking") {
    const rows = await db().user.findMany({ where: { arenaPoints: { gt: 0 } }, orderBy: { arenaPoints: "desc" }, take: 10 });
    await replyPanel(i, "Arena — ranking", rows.length ? rows.map((u, idx) => `**${idx + 1}.** <@${u.id}> — ${fmt(u.arenaPoints)} pontos · ${u.arenaWins}V/${u.arenaLosses}D`).join("\n") : "Ninguém pontuou na Arena ainda.");
    return;
  }
  if (sub === "campeonato") {
    await replyPanel(i, "Arena — campeonatos", "Nenhum campeonato aberto neste servidor agora. Duelos valem pontos no /apostar ranking.", true);
    return;
  }
  if (sub === "conquistas") {
    const target = i.options.getUser("usuario") ?? i.user; const u = await ensureUser(target.id);
    const medals = [u.arenaWins >= 1 ? "Primeira vitória" : null, u.arenaWins >= 10 ? "10 vitórias" : null, u.arenaPoints >= 100 ? "100 pontos" : null].filter(Boolean);
    await replyPanel(i, "Arena — conquistas", `**${target.username}** · ${u.arenaWins}V/${u.arenaLosses}D · ${fmt(u.arenaPoints)} pontos\n${medals.length ? medals.join("\n") : "Nenhuma medalha ainda."}`, true);
    return;
  }
  const opponent = i.options.getUser("adversario", true);
  if (opponent.bot || opponent.id === i.user.id) throw new UserError("Escolha um adversário de verdade.");
  const start = Math.floor(Math.random() * QUESTIONS.length);
  const q = QUESTIONS[start]!;
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    ...q.options.map((opt, idx) => new ButtonBuilder().setCustomId(`legacy:arena:${i.user.id}:${opponent.id}:0:0:0:0:${start}:${idx}`).setLabel(opt).setStyle(ButtonStyle.Secondary)),
  );
  await i.reply({ components: [panel("Arena — duelo", `<@${i.user.id}> desafiou <@${opponent.id}>! Pergunta 1/5 para <@${i.user.id}>:\n\n**${q.q}**`), row], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
});

export const systemsCommands: Command[] = [trabalhos, investir, loja, pet, missoes, cla, pd, apostar];
export { MISSIONS };
