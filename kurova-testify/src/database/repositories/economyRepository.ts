import { Economy, type EconomyAccount, PaidRoleModel, RoleCoinsModel } from "@database/models/economy.schema";

const MAX_TRANSACTIONS = 50;

export async function getAccount(userId: string): Promise<EconomyAccount> {
	const account = await Economy.findOneAndUpdate(
		{ userId },
		{ $setOnInsert: { userId } },
		{ upsert: true, returnDocument: "after", lean: true },
	);
	return account as EconomyAccount;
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
	field: "lastDailyAt" | "lastWeeklyAt" | "lastMonthlyAt" | "lastWorkAt" | "lastVoteAt",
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
	if (account) return { account: account as EconomyAccount, nextAt: new Date(Date.now() + cooldownMs) };
	const current = await getAccount(userId);
	const last = current[field];
	return { account: null, nextAt: new Date((last?.getTime() ?? Date.now()) + cooldownMs) };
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
	return account as EconomyAccount | null;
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
	return account as EconomyAccount | null;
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
	return account as EconomyAccount | null;
}

export async function topAccounts(limit: number): Promise<EconomyAccount[]> {
	const accounts = await Economy.aggregate<EconomyAccount>([
		{ $addFields: { total: { $add: ["$wallet", "$bank"] } } },
		{ $sort: { total: -1 } },
		{ $limit: limit },
	]);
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
