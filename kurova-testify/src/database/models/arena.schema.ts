import { model, Schema } from "mongoose";

/** Estatísticas da Arena (/apostar) de um membro num servidor, como o perfil antigo do arena.json. */
export interface ArenaProfile {
	guildId: string;
	userId: string;
	vitorias: number;
	derrotas: number;
	empates: number;
	partidas: number;
	pontos: number;
	acertos: number;
	totalPerguntas: number;
	sequencia: number;
	melhorSequencia: number;
	campeonatosVencidos: number;
	conquistas: string[];
	acertosPorCategoria: Record<string, number>;
	createdAt: Date;
	updatedAt: Date;
}

const arenaProfileSchema = new Schema<ArenaProfile>(
	{
		guildId: { type: String, required: true },
		userId: { type: String, required: true },
		vitorias: { type: Number, required: true, default: 0 },
		derrotas: { type: Number, required: true, default: 0 },
		empates: { type: Number, required: true, default: 0 },
		partidas: { type: Number, required: true, default: 0 },
		pontos: { type: Number, required: true, default: 0 },
		acertos: { type: Number, required: true, default: 0 },
		totalPerguntas: { type: Number, required: true, default: 0 },
		sequencia: { type: Number, required: true, default: 0 },
		melhorSequencia: { type: Number, required: true, default: 0 },
		campeonatosVencidos: { type: Number, required: true, default: 0 },
		conquistas: { type: [String], required: true, default: [] },
		acertosPorCategoria: { type: Map, of: Number, required: true, default: {} },
	},
	{ timestamps: true },
);

arenaProfileSchema.index({ guildId: 1, userId: 1 }, { unique: true });
arenaProfileSchema.index({ guildId: 1, pontos: -1, vitorias: -1 });

export const ArenaProfileModel = model<ArenaProfile>("ArenaProfile", arenaProfileSchema);

export type ArenaChampionshipState = "inscricao" | "em_andamento" | "finalizado";
export type ArenaMatchState = "aguardando" | "em_andamento" | "finalizado";

export interface ArenaMatch {
	id: string;
	a: string;
	b: string;
	vencedor: string | null;
	dueloId: string | null;
	estado: ArenaMatchState;
}

export interface ArenaRound {
	nome: string;
	confrontos: ArenaMatch[];
	isentos: string[];
}

/** Campeonato mata-mata da Arena de um servidor; as rodadas vivem no próprio documento. */
export interface ArenaChampionship {
	guildId: string;
	nome: string;
	maxParticipantes: number;
	criadorId: string;
	canalId: string;
	mensagemId: string | null;
	estado: ArenaChampionshipState;
	participantes: string[];
	rodadas: ArenaRound[];
	rodadaAtual: number;
	totalRodadas: number;
	campeaoId: string | null;
	finalizadoEm: Date | null;
	createdAt: Date;
	updatedAt: Date;
}

const arenaMatchSchema = new Schema<ArenaMatch>(
	{
		id: { type: String, required: true },
		a: { type: String, required: true },
		b: { type: String, required: true },
		vencedor: { type: String, default: null },
		dueloId: { type: String, default: null },
		estado: { type: String, required: true, default: "aguardando" },
	},
	{ _id: false },
);

const arenaRoundSchema = new Schema<ArenaRound>(
	{
		nome: { type: String, required: true },
		confrontos: { type: [arenaMatchSchema], required: true, default: [] },
		isentos: { type: [String], required: true, default: [] },
	},
	{ _id: false },
);

const arenaChampionshipSchema = new Schema<ArenaChampionship>(
	{
		guildId: { type: String, required: true },
		nome: { type: String, required: true },
		maxParticipantes: { type: Number, required: true },
		criadorId: { type: String, required: true },
		canalId: { type: String, required: true },
		mensagemId: { type: String, default: null },
		estado: { type: String, required: true, default: "inscricao" },
		participantes: { type: [String], required: true, default: [] },
		rodadas: { type: [arenaRoundSchema], required: true, default: [] },
		rodadaAtual: { type: Number, required: true, default: 0 },
		totalRodadas: { type: Number, required: true, default: 0 },
		campeaoId: { type: String, default: null },
		finalizadoEm: { type: Date, default: null },
	},
	{ timestamps: true },
);

arenaChampionshipSchema.index({ guildId: 1, createdAt: -1 });

export const ArenaChampionshipModel = model<ArenaChampionship>("ArenaChampionship", arenaChampionshipSchema);
