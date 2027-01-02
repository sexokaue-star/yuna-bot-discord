import { model, Schema } from "mongoose";

export interface EconomyPresetVisual {
	equippedTheme: string;
	bannerEquipado: string | null;
	bannerUrl: string | null;
	bannerAtivo: boolean;
	decoracaoEquipada: string | null;
	corFundo: string | null;
	corBarra: string | null;
	corCirculo: string | null;
	fundoAnimadoEquipado: string | null;
	mostrarKurova: boolean;
}

export interface EconomyPreset {
	id: string;
	nome: string;
	visual: EconomyPresetVisual;
}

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
	dailyStreak: number;
	lastBegAt: Date | null;
	lastHeistAt: Date | null;
	lastTreasureAt: Date | null;
	lastHuntAt: Date | null;
	lastFishAt: Date | null;
	lastMineAt: Date | null;
	lastCrimeAt: Date | null;
	lastBoxAt: Date | null;
	jailUntil: Date | null;
	inventory: Map<string, number>;
	lotteryTickets: number;
	petName: string | null;
	petSpecies: string | null;
	petLevel: number;
	petXp: number;
	lastPetAt: Date | null;
	transactions: EconomyTransaction[];
	investShares: number;
	investAvgPrice: number;
	bio: string | null;
	ownedThemes: string[];
	equippedTheme: string;
	ownedBanners: string[];
	bannerEquipado: string | null;
	bannerUrl: string | null;
	bannerAtivo: boolean;
	lastBannerChangeAt: Date | null;
	ownedDecoracoes: string[];
	decoracaoEquipada: string | null;
	ownedFundos: string[];
	fundoAnimadoEquipado: string | null;
	corFundo: string | null;
	lastCorFundoChangeAt: Date | null;
	corBarra: string | null;
	lastCorBarraChangeAt: Date | null;
	corCirculo: string | null;
	lastCorCirculoChangeAt: Date | null;
	mostrarKurova: boolean;
	presets: EconomyPreset[];
	slotsPresetComprados: number;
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

const presetVisualSchema = new Schema<EconomyPresetVisual>(
	{
		equippedTheme: { type: String, required: true, default: "padrao" },
		bannerEquipado: { type: String, default: null },
		bannerUrl: { type: String, default: null },
		bannerAtivo: { type: Boolean, required: true, default: false },
		decoracaoEquipada: { type: String, default: null },
		corFundo: { type: String, default: null },
		corBarra: { type: String, default: null },
		corCirculo: { type: String, default: null },
		fundoAnimadoEquipado: { type: String, default: null },
		mostrarKurova: { type: Boolean, required: true, default: true },
	},
	{ _id: false },
);

const presetSchema = new Schema<EconomyPreset>(
	{
		id: { type: String, required: true },
		nome: { type: String, required: true },
		visual: { type: presetVisualSchema, required: true },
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
		dailyStreak: { type: Number, required: true, default: 0 },
		lastBegAt: { type: Date, default: null },
		lastHeistAt: { type: Date, default: null },
		lastTreasureAt: { type: Date, default: null },
		lastHuntAt: { type: Date, default: null },
		lastFishAt: { type: Date, default: null },
		lastMineAt: { type: Date, default: null },
		lastCrimeAt: { type: Date, default: null },
		lastBoxAt: { type: Date, default: null },
		jailUntil: { type: Date, default: null },
		inventory: { type: Map, of: Number, required: true, default: {} },
		lotteryTickets: { type: Number, required: true, default: 0 },
		petName: { type: String, default: null },
		petSpecies: { type: String, default: null },
		petLevel: { type: Number, required: true, default: 1 },
		petXp: { type: Number, required: true, default: 0 },
		lastPetAt: { type: Date, default: null },
		transactions: { type: [transactionSchema], required: true, default: [] },
		investShares: { type: Number, required: true, default: 0 },
		investAvgPrice: { type: Number, required: true, default: 0 },
		bio: { type: String, default: null },
		ownedThemes: { type: [String], required: true, default: [] },
		equippedTheme: { type: String, required: true, default: "padrao" },
		ownedBanners: { type: [String], required: true, default: [] },
		bannerEquipado: { type: String, default: null },
		bannerUrl: { type: String, default: null },
		bannerAtivo: { type: Boolean, required: true, default: false },
		lastBannerChangeAt: { type: Date, default: null },
		ownedDecoracoes: { type: [String], required: true, default: [] },
		decoracaoEquipada: { type: String, default: null },
		ownedFundos: { type: [String], required: true, default: [] },
		fundoAnimadoEquipado: { type: String, default: null },
		corFundo: { type: String, default: null },
		lastCorFundoChangeAt: { type: Date, default: null },
		corBarra: { type: String, default: null },
		lastCorBarraChangeAt: { type: Date, default: null },
		corCirculo: { type: String, default: null },
		lastCorCirculoChangeAt: { type: Date, default: null },
		mostrarKurova: { type: Boolean, required: true, default: true },
		presets: { type: [presetSchema], required: true, default: [] },
		slotsPresetComprados: { type: Number, required: true, default: 0 },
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
