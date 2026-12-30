import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { isDuplicateKey } from "@database/duplicateKey.util";
import {
	EconomyTransaction,
	type EconomyTransactionRecord,
	RedeemCode,
	type RedeemCodeRecord,
	RolePay,
	type RolePayConfig,
	RolePayClaim,
} from "@database/models/economyExtras.schema";
import { adjustWallet } from "@database/repositories/economyRepository";

/** The ledger, role pay and redeem codes behind the Zany-style economy commands. */

export interface TransactionEntry {
	kind: string;
	amount: number;
	counterpartyId?: string | undefined;
	note?: string | undefined;
}

/**
 * Records a money move that already happened. Never throws and never blocks the move it describes:
 * with no database connection (a unit test, an outage) it simply writes nothing.
 */
export async function recordTransaction(guildId: string, userId: string, entry: TransactionEntry): Promise<void> {
	if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) return;
	try {
		await EconomyTransaction.create({
			guildId,
			userId,
			kind: entry.kind,
			amount: entry.amount,
			counterpartyId: entry.counterpartyId ?? null,
			note: entry.note ?? null,
		});
	} catch {
		// The money already moved; a missing history row is the smaller loss.
	}
}

export const TRANSACTION_PAGE_SIZE = 10;

export async function listTransactions(
	guildId: string,
	userId: string,
	page: number,
): Promise<{ rows: EconomyTransactionRecord[]; total: number; pages: number }> {
	const total = await EconomyTransaction.countDocuments({ guildId, userId }).exec();
	const pages = Math.max(1, Math.ceil(total / TRANSACTION_PAGE_SIZE));
	const clamped = Math.min(Math.max(1, page), pages);
	const rows = await EconomyTransaction.find({ guildId, userId })
		.sort({ createdAt: -1, _id: -1 })
		.skip((clamped - 1) * TRANSACTION_PAGE_SIZE)
		.limit(TRANSACTION_PAGE_SIZE)
		.lean<EconomyTransactionRecord[]>()
		.exec();
	return { rows, total, pages };
}

export async function listRolePay(guildId: string): Promise<RolePayConfig[]> {
	return RolePay.find({ guildId }).sort({ amount: -1 }).lean<RolePayConfig[]>().exec();
}

export async function saveRolePay(
	guildId: string,
	roleId: string,
	amount: number,
	intervalHours: number,
	updatedBy: string,
): Promise<RolePayConfig> {
	return RolePay.findOneAndUpdate(
		{ guildId, roleId },
		{ $set: { amount, intervalHours, updatedBy }, $setOnInsert: { guildId, roleId } },
		{ lean: true, returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
	).exec() as Promise<RolePayConfig>;
}

export async function removeRolePay(guildId: string, roleId: string): Promise<boolean> {
	const result = await RolePay.deleteOne({ guildId, roleId }).exec();
	return result.deletedCount > 0;
}

export async function rolePayClaims(guildId: string, userId: string): Promise<Map<string, Date>> {
	const rows = await RolePayClaim.find({ guildId, userId }).lean().exec();
	return new Map(rows.map((row) => [row.roleId, row.lastClaimedAt]));
}

/**
 * Claims one role's pay for a member, only while its interval has run. The check and the stamp are
 * one update, so two presses racing cannot both be paid; a first claim inserts, and the unique
 * index refuses the second of two racing inserts.
 */
export async function claimRolePay(
	guildId: string,
	userId: string,
	config: RolePayConfig,
	now = new Date(),
): Promise<boolean> {
	const cutoff = new Date(now.getTime() - config.intervalHours * 60 * 60 * 1_000);
	const updated = await RolePayClaim.updateOne(
		{ guildId, userId, roleId: config.roleId, lastClaimedAt: { $lte: cutoff } },
		{ $set: { lastClaimedAt: now }, $inc: { totalClaimed: config.amount } },
	).exec();
	if (updated.matchedCount === 1) return true;

	try {
		await RolePayClaim.create({
			guildId,
			userId,
			roleId: config.roleId,
			lastClaimedAt: now,
			totalClaimed: config.amount,
		});
		return true;
	} catch (error) {
		if (isDuplicateKey(error)) return false;
		throw error;
	}
}

/** Codes are typed by people, so case and surrounding spaces are not part of the code. */
export function hashRedeemCode(guildId: string, code: string): string {
	return createHash("sha256").update(`${guildId}:${code.trim().toUpperCase()}`).digest("hex");
}

export async function createRedeemCode(
	guildId: string,
	code: string,
	amount: number,
	maxUses: number,
	createdBy: string,
): Promise<RedeemCodeRecord | null> {
	try {
		const created = await RedeemCode.create({
			guildId,
			codeHash: hashRedeemCode(guildId, code),
			amount,
			maxUses,
			createdBy,
		});
		return created.toObject();
	} catch (error) {
		if (isDuplicateKey(error)) return null;
		throw error;
	}
}

export type RedeemOutcome =
	{ ok: true; amount: number } | { ok: false; reason: "missing" | "used" | "already" | "expired" };

/**
 * Takes one use of a code and pays it. The use is claimed in the update that checks it — still
 * has uses left, this member has not redeemed it, not expired — so racing redeems cannot overdraw
 * the code; the wallet is credited after, and the claim is handed back if the credit fails.
 */
export async function redeemCode(guildId: string, userId: string, code: string): Promise<RedeemOutcome> {
	const codeHash = hashRedeemCode(guildId, code);
	const now = new Date();
	const claimed = await RedeemCode.findOneAndUpdate(
		{
			guildId,
			codeHash,
			redeemedBy: { $ne: userId },
			$expr: { $lt: ["$uses", "$maxUses"] },
			$or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
		},
		{ $inc: { uses: 1 }, $push: { redeemedBy: userId } },
		{ lean: true, returnDocument: "after" },
	)
		.lean<RedeemCodeRecord>()
		.exec();

	if (claimed === null) {
		const existing = await RedeemCode.findOne({ guildId, codeHash }).lean<RedeemCodeRecord>().exec();
		if (existing === null) return { ok: false, reason: "missing" };
		if (existing.redeemedBy.includes(userId)) return { ok: false, reason: "already" };
		if (existing.expiresAt !== null && existing.expiresAt <= now) return { ok: false, reason: "expired" };
		return { ok: false, reason: "used" };
	}

	try {
		await adjustWallet(guildId, userId, claimed.amount);
	} catch (error) {
		await RedeemCode.updateOne({ guildId, codeHash }, { $inc: { uses: -1 }, $pull: { redeemedBy: userId } }).exec();
		throw error;
	}

	await recordTransaction(guildId, userId, { kind: "redeem", amount: claimed.amount });
	return { ok: true, amount: claimed.amount };
}

/** Role pay and codes are server setup, like shop roles; the ledger stays with the accounts it describes. */
export async function purgeEconomyExtras(guildId: string): Promise<void> {
	await Promise.all([
		RolePay.deleteMany({ guildId }).exec(),
		RolePayClaim.deleteMany({ guildId }).exec(),
		RedeemCode.deleteMany({ guildId }).exec(),
	]);
}
