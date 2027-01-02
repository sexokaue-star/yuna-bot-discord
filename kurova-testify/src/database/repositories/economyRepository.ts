import { Economy, type EconomyAccount, PaidRoleModel, RoleCoinsModel } from "@database/models/economy.schema";
import {
	COOLDOWN_BANNER_MS,
	COOLDOWN_COR_MS,
	estadoItem,
	getCorFundo,
	getCorPerfil,
	getFundoAnimado,
	itemDaCategoria,
	MAX_PRESETS,
	PACOTES_RACAO,
	PRECO_BANNER_PROPRIO,
	PRECO_SLOT_PRESET,
	PRESETS_GRATIS,
	snapshotVisual,
	validarNomePreset,
	visualOf,
	corFundoValida,
	corPerfilValida,
} from "@lib/economy/shopCatalog.util";

const MAX_TRANSACTIONS = 50;

/**
 * Accounts created before a field existed come back without it (schema defaults
 * only apply on insert), so every numeric/array field is normalised on read.
 */
function normaliseAccount(account: EconomyAccount): EconomyAccount {
	const numero = (value: number | undefined, fallback: number) =>
		typeof value === "number" && Number.isFinite(value) ? value : fallback;
	account.wallet = numero(account.wallet, 0);
	account.bank = numero(account.bank, 0);
	account.careerLevel = numero(account.careerLevel, 1);
	account.careerXp = numero(account.careerXp, 0);
	account.robAttempts = numero(account.robAttempts, 0);
	account.robSuccesses = numero(account.robSuccesses, 0);
	account.robbedTotal = numero(account.robbedTotal, 0);
	account.dailyStreak = numero(account.dailyStreak, 0);
	account.lotteryTickets = numero(account.lotteryTickets, 0);
	account.petLevel = numero(account.petLevel, 1);
	account.petXp = numero(account.petXp, 0);
	account.investShares = numero(account.investShares, 0);
	account.investAvgPrice = numero(account.investAvgPrice, 0);
	account.slotsPresetComprados = numero(account.slotsPresetComprados, 0);
	account.transactions ??= [];
	account.ownedThemes ??= [];
	account.ownedBanners ??= [];
	account.ownedDecoracoes ??= [];
	account.ownedFundos ??= [];
	account.presets ??= [];
	account.equippedTheme ??= "padrao";
	return account;
}

export async function getAccount(userId: string): Promise<EconomyAccount> {
	const account = await Economy.findOneAndUpdate(
		{ userId },
		{ $setOnInsert: { userId } },
		{ upsert: true, returnDocument: "after", lean: true },
	);
	return normaliseAccount(account as EconomyAccount);
}

export async function credit(userId: string, amount: number, label: string): Promise<EconomyAccount> {
	const account = await Economy.findOneAndUpdate(
		{ userId },
		{
			$inc: { wallet: amount },
			$push: { transactions: { $each: [{ amount, label, at: new Date() }], $slice: -MAX_TRANSACTIONS } },
		},
		{ upsert: true, returnDocument: "after", lean: true },
	);
	return account as EconomyAccount;
}

export async function claimReward(
	userId: string,
	field:
		| "lastDailyAt"
		| "lastWeeklyAt"
		| "lastMonthlyAt"
		| "lastWorkAt"
		| "lastVoteAt"
		| "lastBegAt"
		| "lastHeistAt"
		| "lastTreasureAt",
	cooldownMs: number,
	amount: number,
	label: string,
): Promise<{ account: EconomyAccount; nextAt: Date } | { account: null; nextAt: Date }> {
	await getAccount(userId);
	const cutoff = new Date(Date.now() - cooldownMs);
	const account = await Economy.findOneAndUpdate(
		{ userId, $or: [{ [field]: null }, { [field]: { $lte: cutoff } }] },
		{
			$set: { [field]: new Date() },
			$inc: { wallet: amount },
			$push: { transactions: { $each: [{ amount, label, at: new Date() }], $slice: -MAX_TRANSACTIONS } },
		},
		{ returnDocument: "after", lean: true },
	);
	if (account) return { account, nextAt: new Date(Date.now() + cooldownMs) };
	const current = await getAccount(userId);
	const last = current[field];
	return { account: null, nextAt: new Date((last?.getTime() ?? Date.now()) + cooldownMs) };
}

const HOUR_MS = 60 * 60 * 1000;

/** Puts the daily/weekly/monthly claims back in reach, keeping the daily streak window alive. */
export async function resetRewardCooldowns(userId: string): Promise<EconomyAccount> {
	await getAccount(userId);
	const now = Date.now();
	const account = await Economy.findOneAndUpdate(
		{ userId },
		{
			$set: {
				lastDailyAt: new Date(now - 25 * HOUR_MS),
				lastWeeklyAt: new Date(now - (7 * 24 + 1) * HOUR_MS),
				lastMonthlyAt: new Date(now - (30 * 24 + 1) * HOUR_MS),
			},
		},
		{ returnDocument: "after", lean: true },
	);
	return account as EconomyAccount;
}

export async function deposit(userId: string, amount: number): Promise<EconomyAccount | null> {
	const account = await Economy.findOneAndUpdate(
		{ userId, wallet: { $gte: amount } },
		{
			$inc: { wallet: -amount, bank: amount },
			$push: {
				transactions: { $each: [{ amount: -amount, label: "/depositar", at: new Date() }], $slice: -MAX_TRANSACTIONS },
			},
		},
		{ returnDocument: "after", lean: true },
	);
	return account;
}

export async function debitBank(userId: string, amount: number, label: string): Promise<EconomyAccount | null> {
	const account = await Economy.findOneAndUpdate(
		{ userId, bank: { $gte: amount } },
		{
			$inc: { bank: -amount },
			$push: {
				transactions: { $each: [{ amount: -amount, label, at: new Date() }], $slice: -MAX_TRANSACTIONS },
			},
		},
		{ returnDocument: "after", lean: true },
	);
	return account;
}

export async function debitWallet(userId: string, amount: number, label: string): Promise<EconomyAccount | null> {
	const account = await Economy.findOneAndUpdate(
		{ userId, wallet: { $gte: amount } },
		{
			$inc: { wallet: -amount },
			$push: {
				transactions: { $each: [{ amount: -amount, label, at: new Date() }], $slice: -MAX_TRANSACTIONS },
			},
		},
		{ returnDocument: "after", lean: true },
	);
	return account;
}

export async function topAccounts(limit: number): Promise<EconomyAccount[]> {
	const accounts = await Economy.aggregate<EconomyAccount>([
		{ $addFields: { total: { $add: ["$wallet", "$bank"] } } },
		{ $sort: { total: -1 } },
		{ $limit: limit },
	]);
	return accounts;
}

export async function listWalletAccounts(): Promise<EconomyAccount[]> {
	const accounts = await Economy.find({ wallet: { $gt: 0 } })
		.sort({ wallet: -1 })
		.lean();
	return accounts;
}

export async function setProfession(userId: string, profession: string): Promise<EconomyAccount> {
	await getAccount(userId);
	const account = await Economy.findOneAndUpdate(
		{ userId },
		{ $set: { profession } },
		{ returnDocument: "after", lean: true },
	);
	return account as EconomyAccount;
}

export async function addCareerXp(userId: string, xp: number): Promise<EconomyAccount> {
	await getAccount(userId);
	const account = await Economy.findOneAndUpdate(
		{ userId },
		{ $inc: { careerXp: xp } },
		{ returnDocument: "after", lean: true },
	);
	const current = account as EconomyAccount;
	const level = Math.min(30, 1 + Math.floor(current.careerXp / 500));
	if (level !== current.careerLevel) {
		const updated = await Economy.findOneAndUpdate(
			{ userId },
			{ $set: { careerLevel: level } },
			{ returnDocument: "after", lean: true },
		);
		return updated as EconomyAccount;
	}
	return current;
}

export async function recordRob(userId: string, success: boolean, amount: number): Promise<void> {
	await Economy.updateOne(
		{ userId },
		{
			$set: { lastRobAt: new Date() },
			$inc: { robAttempts: 1, robSuccesses: success ? 1 : 0, robbedTotal: success ? amount : 0 },
		},
		{ upsert: true },
	);
}

export async function listPaidRoles(guildId: string) {
	return PaidRoleModel.find({ guildId }).lean();
}

export async function upsertPaidRole(guildId: string, roleId: string, price: number, days: number) {
	return PaidRoleModel.findOneAndUpdate(
		{ guildId, roleId },
		{ $set: { price, days } },
		{ upsert: true, returnDocument: "after", lean: true },
	);
}

export async function listRoleCoins(guildId: string) {
	return RoleCoinsModel.find({ guildId }).lean();
}

export async function upsertRoleCoins(guildId: string, roleId: string, amount: number) {
	return RoleCoinsModel.findOneAndUpdate(
		{ guildId, roleId },
		{ $set: { amount } },
		{ upsert: true, returnDocument: "after", lean: true },
	);
}

export async function withdraw(userId: string, amount: number): Promise<EconomyAccount | null> {
	const account = await Economy.findOneAndUpdate(
		{ userId, bank: { $gte: amount } },
		{
			$inc: { bank: -amount, wallet: amount },
			$push: {
				transactions: { $each: [{ amount, label: "/sacar", at: new Date() }], $slice: -MAX_TRANSACTIONS },
			},
		},
		{ returnDocument: "after", lean: true },
	);
	return account;
}

export async function updateAccount(
	userId: string,
	set: Record<string, unknown>,
	inc: Record<string, number> = {},
): Promise<EconomyAccount> {
	await getAccount(userId);
	const account = await Economy.findOneAndUpdate(
		{ userId },
		{ $set: set, ...(Object.keys(inc).length > 0 ? { $inc: inc } : {}) },
		{ returnDocument: "after", lean: true },
	);
	return account as EconomyAccount;
}

export async function buyItem(userId: string, itemId: string, price: number): Promise<EconomyAccount | null> {
	const account = await Economy.findOneAndUpdate(
		{ userId, wallet: { $gte: price } },
		{
			$inc: { wallet: -price, [`inventory.${itemId}`]: 1 },
			$push: {
				transactions: { $each: [{ amount: -price, label: "/loja", at: new Date() }], $slice: -MAX_TRANSACTIONS },
			},
		},
		{ returnDocument: "after", lean: true },
	);
	return account;
}

export async function buyTickets(userId: string, count: number, price: number): Promise<EconomyAccount | null> {
	const account = await Economy.findOneAndUpdate(
		{ userId, wallet: { $gte: price } },
		{
			$inc: { wallet: -price, lotteryTickets: count },
			$push: {
				transactions: { $each: [{ amount: -price, label: "/loteria", at: new Date() }], $slice: -MAX_TRANSACTIONS },
			},
		},
		{ returnDocument: "after", lean: true },
	);
	return account;
}

export async function spendTickets(userId: string, count: number): Promise<EconomyAccount | null> {
	const account = await Economy.findOneAndUpdate(
		{ userId, lotteryTickets: { $gte: count } },
		{ $inc: { lotteryTickets: -count } },
		{ returnDocument: "after", lean: true },
	);
	return account;
}

export type ActivityCooldownField = "lastHuntAt" | "lastFishAt" | "lastMineAt" | "lastCrimeAt" | "lastBoxAt";

export interface ActivityClaimOptions {
	field: ActivityCooldownField;
	cooldownMs: number;
	/** Wallet movement applied in the same update that claims the cooldown; may be negative. */
	delta: number;
	label: string;
	/** The claim only lands while the wallet holds at least this much, so a failed check never burns the cooldown. */
	minWallet?: number;
	/** Refuse the claim while jailed (crime), checked in the same filter. */
	requireNotJailed?: boolean;
	/** Jail sentence recorded in the same update that claims the cooldown. */
	jailUntil?: Date;
}

/**
 * Claims an activity cooldown and moves the wallet in one update, so a double click never pays twice.
 * Returns the updated account, or null when the cooldown, the jail or the wallet check refused it.
 */
export async function claimActivity(userId: string, options: ActivityClaimOptions): Promise<EconomyAccount | null> {
	await getAccount(userId);
	const now = new Date();
	const cutoff = new Date(now.getTime() - options.cooldownMs);
	const filter: Record<string, unknown> = {
		userId,
		$or: [{ [options.field]: null }, { [options.field]: { $lte: cutoff } }],
	};
	if (options.minWallet !== undefined) filter.wallet = { $gte: options.minWallet };
	if (options.requireNotJailed === true) {
		filter.$and = [{ $or: [{ jailUntil: null }, { jailUntil: { $lte: now } }] }];
	}
	const account = await Economy.findOneAndUpdate(
		filter,
		{
			$set: {
				[options.field]: now,
				...(options.jailUntil === undefined ? {} : { jailUntil: options.jailUntil }),
			},
			...(options.delta === 0
				? {}
				: {
						$inc: { wallet: options.delta },
						$push: {
							transactions: {
								$each: [{ amount: options.delta, label: options.label, at: now }],
								$slice: -MAX_TRANSACTIONS,
							},
						},
					}),
		},
		{ returnDocument: "after", lean: true },
	);
	return account;
}

/**
 * Moves the wallet by `delta` only while it holds at least `minWallet` (a bet, a box price),
 * so the stake check and the movement are one update. Null when the wallet cannot cover it.
 */
export async function applyWalletDelta(
	userId: string,
	minWallet: number,
	delta: number,
	label: string,
): Promise<EconomyAccount | null> {
	await getAccount(userId);
	const account = await Economy.findOneAndUpdate(
		{ userId, wallet: { $gte: minWallet } },
		{
			$inc: { wallet: delta },
			$push: {
				transactions: { $each: [{ amount: delta, label, at: new Date() }], $slice: -MAX_TRANSACTIONS },
			},
		},
		{ returnDocument: "after", lean: true },
	);
	return account;
}

function round4(value: number): number {
	return Math.round(value * 10000) / 10000;
}

/**
 * Buys bolsa shares with wallet coins in one atomic update: the debit, the new
 * share count and the weighted average price land together, guarded on the
 * wallet still covering the price. Null when it does not.
 */
export async function buyInvestShares(userId: string, valor: number, preco: number): Promise<EconomyAccount | null> {
	const cotas = round4(valor / preco);
	if (cotas <= 0) return null;
	await getAccount(userId);
	const account = await Economy.findOneAndUpdate(
		{ userId, wallet: { $gte: valor } },
		[
			{
				$set: {
					wallet: { $subtract: ["$wallet", valor] },
					investAvgPrice: {
						$divide: [
							{
								$add: [{ $multiply: [{ $ifNull: ["$investShares", 0] }, { $ifNull: ["$investAvgPrice", 0] }] }, valor],
							},
							{ $add: [{ $ifNull: ["$investShares", 0] }, cotas] },
						],
					},
					investShares: { $round: [{ $add: [{ $ifNull: ["$investShares", 0] }, cotas] }, 4] },
					transactions: {
						$slice: [
							{
								$concatArrays: [
									{ $ifNull: ["$transactions", []] },
									[{ amount: -valor, label: "/investir compra", at: new Date() }],
								],
							},
							-MAX_TRANSACTIONS,
						],
					},
				},
			},
		],
		{ returnDocument: "after", lean: true },
	);
	return account;
}

/**
 * Sells shares back into the wallet in one atomic update, guarded on the
 * position still holding them; the average price of what remains is unchanged
 * and resets to zero when the position closes. Null when it no longer holds.
 */
export async function sellInvestShares(userId: string, cotas: number, credito: number): Promise<EconomyAccount | null> {
	const vendidas = round4(cotas);
	if (vendidas <= 0 || credito <= 0) return null;
	await getAccount(userId);
	const restantes = { $round: [{ $subtract: [{ $ifNull: ["$investShares", 0] }, vendidas] }, 4] };
	const account = await Economy.findOneAndUpdate(
		{ userId, investShares: { $gte: vendidas } },
		[
			{
				$set: {
					wallet: { $add: ["$wallet", credito] },
					investShares: { $max: [restantes, 0] },
					investAvgPrice: { $cond: [{ $lte: [restantes, 0] }, 0, { $ifNull: ["$investAvgPrice", 0] }] },
					transactions: {
						$slice: [
							{
								$concatArrays: [
									{ $ifNull: ["$transactions", []] },
									[{ amount: credito, label: "/investir venda", at: new Date() }],
								],
							},
							-MAX_TRANSACTIONS,
						],
					},
				},
			},
		],
		{ returnDocument: "after", lean: true },
	);
	return account;
}

// ---- Loja (temas, banners, decorações, fundos, presets, bio) ----
// Every purchase debits the wallet and grants the goods in one update,
// guarded on the wallet still covering the price and the item not being
// owned yet, so a double confirm can neither charge nor grant twice.

export type ShopBuyResult =
	| { ok: true; account: EconomyAccount }
	| { ok: false; motivo: "item_invalido" | "ja_possui" | "sem_saldo" | "limite_maximo"; preco: number; saldo: number };

async function shopBuyFailure(userId: string, preco: number, jaPossui: boolean): Promise<ShopBuyResult> {
	const account = await getAccount(userId);
	return { ok: false, motivo: jaPossui ? "ja_possui" : "sem_saldo", preco, saldo: account.wallet };
}

export async function buyShopItem(
	userId: string,
	categoria: "temas" | "banners" | "decoracoes",
	itemId: string,
): Promise<ShopBuyResult> {
	const item = itemDaCategoria(categoria, itemId);
	if (!item || item.preco <= 0) return { ok: false, motivo: "item_invalido", preco: 0, saldo: 0 };
	await getAccount(userId);
	const campo = categoria === "temas" ? "ownedThemes" : categoria === "banners" ? "ownedBanners" : "ownedDecoracoes";
	const account = await Economy.findOneAndUpdate(
		{ userId, wallet: { $gte: item.preco }, [campo]: { $ne: itemId } },
		{
			$inc: { wallet: -item.preco },
			$addToSet: { [campo]: itemId },
			$push: {
				transactions: { $each: [{ amount: -item.preco, label: "/loja", at: new Date() }], $slice: -MAX_TRANSACTIONS },
			},
		},
		{ returnDocument: "after", lean: true },
	);
	if (account) return { ok: true, account };
	const visual = visualOf(await getAccount(userId));
	return shopBuyFailure(userId, item.preco, estadoItem(visual, categoria, item).possui);
}

export async function equipShopItem(
	userId: string,
	categoria: "temas" | "banners" | "decoracoes",
	itemId: string,
): Promise<{ ok: boolean; account: EconomyAccount }> {
	const item = itemDaCategoria(categoria, itemId);
	const before = await getAccount(userId);
	if (!item || !estadoItem(visualOf(before), categoria, item).possui) return { ok: false, account: before };
	const set: Record<string, unknown> =
		categoria === "temas"
			? { equippedTheme: itemId, corFundo: null, lastCorFundoChangeAt: null }
			: categoria === "banners"
				? { bannerEquipado: itemId }
				: { decoracaoEquipada: itemId === "nenhuma" ? null : itemId };
	const account = await Economy.findOneAndUpdate({ userId }, { $set: set }, { returnDocument: "after", lean: true });
	return { ok: true, account: account as EconomyAccount };
}

export async function buyFundoAnimado(userId: string, fundoId: string): Promise<ShopBuyResult> {
	const fundo = getFundoAnimado(fundoId);
	if (!fundo) return { ok: false, motivo: "item_invalido", preco: 0, saldo: 0 };
	await getAccount(userId);
	const account = await Economy.findOneAndUpdate(
		{ userId, wallet: { $gte: fundo.preco }, ownedFundos: { $ne: fundoId } },
		{
			$inc: { wallet: -fundo.preco },
			$addToSet: { ownedFundos: fundoId },
			$push: {
				transactions: {
					$each: [{ amount: -fundo.preco, label: "/loja fundo", at: new Date() }],
					$slice: -MAX_TRANSACTIONS,
				},
			},
		},
		{ returnDocument: "after", lean: true },
	);
	if (account) return { ok: true, account };
	const visual = visualOf(await getAccount(userId));
	return shopBuyFailure(userId, fundo.preco, visual.ownedFundos.includes(fundoId));
}

export async function equipFundoAnimado(
	userId: string,
	fundoId: string | null,
): Promise<{ ok: boolean; account: EconomyAccount }> {
	const before = await getAccount(userId);
	if (fundoId !== null && !visualOf(before).ownedFundos.includes(fundoId)) return { ok: false, account: before };
	const account = await Economy.findOneAndUpdate(
		{ userId },
		{ $set: { fundoAnimadoEquipado: fundoId } },
		{ returnDocument: "after", lean: true },
	);
	return { ok: true, account: account as EconomyAccount };
}

export async function buyRacaoPack(userId: string, pacoteId: string): Promise<ShopBuyResult> {
	const pacote = PACOTES_RACAO.find((p) => p.id === pacoteId);
	if (!pacote) return { ok: false, motivo: "item_invalido", preco: 0, saldo: 0 };
	await getAccount(userId);
	const account = await Economy.findOneAndUpdate(
		{ userId, wallet: { $gte: pacote.preco } },
		{
			$inc: { wallet: -pacote.preco, "inventory.racao": pacote.quantidade },
			$push: {
				transactions: {
					$each: [{ amount: -pacote.preco, label: "/loja ração", at: new Date() }],
					$slice: -MAX_TRANSACTIONS,
				},
			},
		},
		{ returnDocument: "after", lean: true },
	);
	if (account) return { ok: true, account };
	return shopBuyFailure(userId, pacote.preco, false);
}

export async function buyPresetSlot(userId: string): Promise<ShopBuyResult> {
	await getAccount(userId);
	const account = await Economy.findOneAndUpdate(
		{ userId, wallet: { $gte: PRECO_SLOT_PRESET }, slotsPresetComprados: { $lt: MAX_PRESETS - PRESETS_GRATIS } },
		{
			$inc: { wallet: -PRECO_SLOT_PRESET, slotsPresetComprados: 1 },
			$push: {
				transactions: {
					$each: [{ amount: -PRECO_SLOT_PRESET, label: "/loja preset", at: new Date() }],
					$slice: -MAX_TRANSACTIONS,
				},
			},
		},
		{ returnDocument: "after", lean: true },
	);
	if (account) return { ok: true, account };
	const visual = visualOf(await getAccount(userId));
	if (visual.limitePresets >= MAX_PRESETS) {
		const current = await getAccount(userId);
		return { ok: false, motivo: "limite_maximo", preco: PRECO_SLOT_PRESET, saldo: current.wallet };
	}
	return shopBuyFailure(userId, PRECO_SLOT_PRESET, false);
}

export async function savePreset(
	userId: string,
	nome: string,
): Promise<{ ok: boolean; motivo?: "nome_invalido" | "sem_slot"; account: EconomyAccount }> {
	const nomeLimpo = validarNomePreset(nome);
	const before = await getAccount(userId);
	if (!nomeLimpo) return { ok: false, motivo: "nome_invalido", account: before };
	const visual = visualOf(before);
	const preset = {
		id: `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
		nome: nomeLimpo,
		visual: snapshotVisual(visual),
	};
	const account = await Economy.findOneAndUpdate(
		{
			userId,
			$expr: { $lt: [{ $size: { $ifNull: ["$presets", []] } }, visual.limitePresets] },
		},
		{ $push: { presets: preset } },
		{ returnDocument: "after", lean: true },
	);
	if (!account) return { ok: false, motivo: "sem_slot", account: before };
	return { ok: true, account };
}

export async function applyPreset(
	userId: string,
	presetId: string,
): Promise<{ ok: boolean; ignorados: string[]; account: EconomyAccount }> {
	const before = await getAccount(userId);
	const visual = visualOf(before);
	const preset = visual.presets.find((p) => p.id === presetId);
	if (!preset) return { ok: false, ignorados: [], account: before };
	const v = preset.visual;
	const ignorados: string[] = [];
	const set: Record<string, unknown> = {
		corFundo: corFundoValida(v.corFundo) ? v.corFundo.toLowerCase() : null,
		corBarra: corPerfilValida(v.corBarra) ? v.corBarra.toLowerCase() : null,
		corCirculo: corPerfilValida(v.corCirculo) ? v.corCirculo.toLowerCase() : null,
		mostrarKurova: v.mostrarKurova !== false,
	};
	if (v.equippedTheme === "padrao" || visual.ownedThemes.includes(v.equippedTheme)) {
		set.equippedTheme = v.equippedTheme;
	} else ignorados.push("tema");
	const bannerPossuido =
		v.bannerEquipado === null ||
		v.bannerEquipado === "tema" ||
		v.bannerEquipado === "personalizado" ||
		visual.ownedBanners.includes(v.bannerEquipado);
	if (bannerPossuido) {
		set.bannerEquipado = v.bannerEquipado;
		set.bannerUrl = v.bannerUrl;
		set.bannerAtivo = v.bannerAtivo;
	} else ignorados.push("banner");
	if (!v.decoracaoEquipada || visual.ownedDecoracoes.includes(v.decoracaoEquipada)) {
		set.decoracaoEquipada = v.decoracaoEquipada;
	} else ignorados.push("decoracao");
	if (!v.fundoAnimadoEquipado || visual.ownedFundos.includes(v.fundoAnimadoEquipado)) {
		set.fundoAnimadoEquipado = v.fundoAnimadoEquipado;
	} else ignorados.push("fundoAnimado");
	const account = await Economy.findOneAndUpdate({ userId }, { $set: set }, { returnDocument: "after", lean: true });
	return { ok: true, ignorados, account: account as EconomyAccount };
}

export async function deletePreset(userId: string, presetId: string): Promise<EconomyAccount> {
	await getAccount(userId);
	const account = await Economy.findOneAndUpdate(
		{ userId },
		{ $pull: { presets: { id: presetId } } },
		{ returnDocument: "after", lean: true },
	);
	return account as EconomyAccount;
}

export async function setBioAccount(userId: string, bio: string | null): Promise<EconomyAccount> {
	await getAccount(userId);
	const account = await Economy.findOneAndUpdate(
		{ userId },
		{ $set: { bio } },
		{ returnDocument: "after", lean: true },
	);
	return account as EconomyAccount;
}

export async function toggleMostrarKurova(userId: string): Promise<EconomyAccount> {
	const before = await getAccount(userId);
	const account = await Economy.findOneAndUpdate(
		{ userId },
		{ $set: { mostrarKurova: visualOf(before).mostrarKurova === false } },
		{ returnDocument: "after", lean: true },
	);
	return account as EconomyAccount;
}

export type CorCampo = "corFundo" | "corBarra" | "corCirculo";

const COR_COOLDOWN_CAMPO: Record<CorCampo, string> = {
	corFundo: "lastCorFundoChangeAt",
	corBarra: "lastCorBarraChangeAt",
	corCirculo: "lastCorCirculoChangeAt",
};

export async function setCorPerfilAccount(
	userId: string,
	campo: CorCampo,
	corId: string,
): Promise<{ ok: boolean; motivo?: "cor_invalida" | "cooldown"; faltaMs?: number; account: EconomyAccount }> {
	const before = await getAccount(userId);
	const cooldownCampo = COR_COOLDOWN_CAMPO[campo];
	if (corId === "padrao") {
		const account = await Economy.findOneAndUpdate(
			{ userId },
			{ $set: { [campo]: null, [cooldownCampo]: null } },
			{ returnDocument: "after", lean: true },
		);
		return { ok: true, account: account as EconomyAccount };
	}
	const cor = campo === "corFundo" ? getCorFundo(corId) : getCorPerfil(corId);
	if (!cor) return { ok: false, motivo: "cor_invalida", account: before };
	if (before[campo] === cor.hex) return { ok: true, account: before };
	const cutoff = new Date(Date.now() - COOLDOWN_COR_MS);
	const account = await Economy.findOneAndUpdate(
		{ userId, $or: [{ [cooldownCampo]: null }, { [cooldownCampo]: { $lte: cutoff } }] },
		{ $set: { [campo]: cor.hex, [cooldownCampo]: new Date() } },
		{ returnDocument: "after", lean: true },
	);
	if (account) return { ok: true, account };
	const ultimo = before[cooldownCampo as keyof EconomyAccount] as Date | null;
	return {
		ok: false,
		motivo: "cooldown",
		faltaMs: Math.max(0, (ultimo?.getTime() ?? Date.now()) + COOLDOWN_COR_MS - Date.now()),
		account: before,
	};
}

export async function setBannerProprio(
	userId: string,
	url: string,
): Promise<{ ok: boolean; motivo?: "sem_saldo" | "cooldown"; faltaMs?: number; account: EconomyAccount }> {
	await getAccount(userId);
	const cutoff = new Date(Date.now() - COOLDOWN_BANNER_MS);
	const account = await Economy.findOneAndUpdate(
		{
			userId,
			wallet: { $gte: PRECO_BANNER_PROPRIO },
			$or: [{ lastBannerChangeAt: null }, { lastBannerChangeAt: { $lte: cutoff } }],
		},
		{
			$inc: { wallet: -PRECO_BANNER_PROPRIO },
			$set: {
				bannerUrl: url,
				bannerAtivo: true,
				bannerEquipado: "personalizado",
				lastBannerChangeAt: new Date(),
			},
			$push: {
				transactions: {
					$each: [{ amount: -PRECO_BANNER_PROPRIO, label: "/loja banner", at: new Date() }],
					$slice: -MAX_TRANSACTIONS,
				},
			},
		},
		{ returnDocument: "after", lean: true },
	);
	if (account) return { ok: true, account };
	const before = await getAccount(userId);
	const ultimo = before.lastBannerChangeAt?.getTime() ?? null;
	if (ultimo !== null && Date.now() - ultimo < COOLDOWN_BANNER_MS) {
		return { ok: false, motivo: "cooldown", faltaMs: ultimo + COOLDOWN_BANNER_MS - Date.now(), account: before };
	}
	return { ok: false, motivo: "sem_saldo", account: before };
}

export async function removerBannerProprio(userId: string): Promise<EconomyAccount> {
	const before = await getAccount(userId);
	const set: Record<string, unknown> = { bannerAtivo: false };
	if (visualOf(before).bannerEquipado === "personalizado") set.bannerEquipado = "tema";
	const account = await Economy.findOneAndUpdate({ userId }, { $set: set }, { returnDocument: "after", lean: true });
	return account as EconomyAccount;
}

export async function usarBannerSalvo(userId: string): Promise<{ ok: boolean; account: EconomyAccount }> {
	const before = await getAccount(userId);
	if (!visualOf(before).bannerUrl) return { ok: false, account: before };
	const account = await Economy.findOneAndUpdate(
		{ userId },
		{ $set: { bannerAtivo: true, bannerEquipado: "personalizado" } },
		{ returnDocument: "after", lean: true },
	);
	return { ok: true, account: account as EconomyAccount };
}
