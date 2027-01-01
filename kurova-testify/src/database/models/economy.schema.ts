import { model, Schema } from "mongoose";

export interface EconomyTransaction {
	amount: number;
	label: string;
	at: Date;
}

export interface EconomyAccount {
	userId: string;
	wallet: number;
	bank: number;
	lastDailyAt: Date | null;
	lastWeeklyAt: Date | null;
	lastMonthlyAt: Date | null;
	lastWorkAt: Date | null;
	lastVoteAt: Date | null;
	lastRobAt: Date | null;
	profession: string | null;
	careerLevel: number;
	careerXp: number;
	robAttempts: number;
	robSuccesses: number;
	robbedTotal: number;
	transactions: EconomyTransaction[];
	createdAt: Date;
	updatedAt: Date;
}

const transactionSchema = new Schema<EconomyTransaction>(
	{
		amount: { type: Number, required: true },
		label: { type: String, required: true },
		at: { type: Date, required: true, default: Date.now },
	},
	{ _id: false },
);

const economySchema = new Schema<EconomyAccount>(
	{
		userId: { type: String, required: true, unique: true },
		wallet: { type: Number, required: true, default: 0 },
		bank: { type: Number, required: true, default: 0 },
		lastDailyAt: { type: Date, default: null },
		lastWeeklyAt: { type: Date, default: null },
		lastMonthlyAt: { type: Date, default: null },
		lastWorkAt: { type: Date, default: null },
		lastVoteAt: { type: Date, default: null },
		lastRobAt: { type: Date, default: null },
		profession: { type: String, default: null },
		careerLevel: { type: Number, required: true, default: 1 },
		careerXp: { type: Number, required: true, default: 0 },
		robAttempts: { type: Number, required: true, default: 0 },
		robSuccesses: { type: Number, required: true, default: 0 },
		robbedTotal: { type: Number, required: true, default: 0 },
		transactions: { type: [transactionSchema], required: true, default: [] },
	},
	{ timestamps: true },
);

economySchema.index({ wallet: -1, bank: -1 });

export const Economy = model<EconomyAccount>("EconomyAccount", economySchema);

export interface PaidRole {
	guildId: string;
	roleId: string;
	price: number;
	days: number;
	createdAt: Date;
	updatedAt: Date;
}

const paidRoleSchema = new Schema<PaidRole>(
	{
		guildId: { type: String, required: true },
		roleId: { type: String, required: true },
		price: { type: Number, required: true },
		days: { type: Number, required: true, default: 30 },
	},
	{ timestamps: true },
);

paidRoleSchema.index({ guildId: 1, roleId: 1 }, { unique: true });

export const PaidRoleModel = model<PaidRole>("PaidRole", paidRoleSchema);

export interface RoleCoins {
	guildId: string;
	roleId: string;
	amount: number;
	createdAt: Date;
	updatedAt: Date;
}

const roleCoinsSchema = new Schema<RoleCoins>(
	{
		guildId: { type: String, required: true },
		roleId: { type: String, required: true },
		amount: { type: Number, required: true },
	},
	{ timestamps: true },
);

roleCoinsSchema.index({ guildId: 1, roleId: 1 }, { unique: true });

export const RoleCoinsModel = model<RoleCoins>("RoleCoins", roleCoinsSchema);
