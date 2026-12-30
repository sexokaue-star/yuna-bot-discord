import { model, Schema } from "mongoose";

/** The ledger behind `/transacoes`: one row per money move the economy records, kept for half a year. */
export interface EconomyTransactionRecord {
	guildId: string;
	userId: string;
	/** What moved it: daily, weekly, monthly, vote, work, beg, deposit, withdraw, pay, rob, role-pay, redeem, give. */
	kind: string;
	/** Signed, from this member's side: what arrived is positive, what left is negative. */
	amount: number;
	/** The other member, when the move had one. */
	counterpartyId: string | null;
	note: string | null;
	createdAt: Date;
	updatedAt: Date;
}

const transactionSchema = new Schema<EconomyTransactionRecord>(
	{
		guildId: { type: String, required: true },
		userId: { type: String, required: true },
		kind: { type: String, required: true },
		amount: { type: Number, required: true },
		counterpartyId: { type: String, default: null },
		note: { type: String, default: null },
	},
	{ timestamps: true },
);

transactionSchema.index({ guildId: 1, userId: 1, createdAt: -1 });
// A history, not an archive: rows empty themselves after 180 days.
transactionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

export const EconomyTransaction = model<EconomyTransactionRecord>("EconomyTransaction", transactionSchema);

/** What `/cargopago` set up: a role that pays its holders, claimed with `/coinscargo`. */
export interface RolePayConfig {
	guildId: string;
	roleId: string;
	amount: number;
	intervalHours: number;
	updatedBy: string | null;
	createdAt: Date;
	updatedAt: Date;
}

const rolePaySchema = new Schema<RolePayConfig>(
	{
		guildId: { type: String, required: true },
		roleId: { type: String, required: true },
		amount: { type: Number, required: true },
		intervalHours: { type: Number, required: true, default: 24 },
		updatedBy: { type: String, default: null },
	},
	{ timestamps: true },
);

rolePaySchema.index({ guildId: 1, roleId: 1 }, { unique: true });

export const RolePay = model<RolePayConfig>("RolePay", rolePaySchema);

/** When a member last claimed one role's pay, so the interval is counted per role, not per member. */
export interface RolePayClaimRecord {
	guildId: string;
	userId: string;
	roleId: string;
	lastClaimedAt: Date;
	totalClaimed: number;
	createdAt: Date;
	updatedAt: Date;
}

const rolePayClaimSchema = new Schema<RolePayClaimRecord>(
	{
		guildId: { type: String, required: true },
		userId: { type: String, required: true },
		roleId: { type: String, required: true },
		lastClaimedAt: { type: Date, required: true },
		totalClaimed: { type: Number, required: true, default: 0 },
	},
	{ timestamps: true },
);

rolePayClaimSchema.index({ guildId: 1, userId: 1, roleId: 1 }, { unique: true });

export const RolePayClaim = model<RolePayClaimRecord>("RolePayClaim", rolePayClaimSchema);

/** A `/resgatar` code. Only its hash is kept, so reading the database never hands anybody a code. */
export interface RedeemCodeRecord {
	guildId: string;
	codeHash: string;
	amount: number;
	maxUses: number;
	uses: number;
	redeemedBy: string[];
	createdBy: string | null;
	expiresAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
}

const redeemCodeSchema = new Schema<RedeemCodeRecord>(
	{
		guildId: { type: String, required: true },
		codeHash: { type: String, required: true },
		amount: { type: Number, required: true },
		maxUses: { type: Number, required: true, default: 1 },
		uses: { type: Number, required: true, default: 0 },
		redeemedBy: { type: [String], required: true, default: [] },
		createdBy: { type: String, default: null },
		expiresAt: { type: Date, default: null },
	},
	{ timestamps: true },
);

redeemCodeSchema.index({ guildId: 1, codeHash: 1 }, { unique: true });

export const RedeemCode = model<RedeemCodeRecord>("RedeemCode", redeemCodeSchema);
