import {
	ArenaChampionshipModel,
	ArenaProfileModel,
	type ArenaChampionship,
	type ArenaProfile,
} from "@database/models/arena.schema";

const LEAN = { lean: true as const, returnDocument: "after" as const };

export type ArenaProfileRecord = ArenaProfile & { _id: unknown };
export type ArenaChampionshipRecord = ArenaChampionship & { _id: { toString(): string } };

export function emptyArenaProfile(guildId: string, userId: string): ArenaProfile {
	const now = new Date();
	return {
		guildId,
		userId,
		vitorias: 0,
		derrotas: 0,
		empates: 0,
		partidas: 0,
		pontos: 0,
		acertos: 0,
		totalPerguntas: 0,
		sequencia: 0,
		melhorSequencia: 0,
		campeonatosVencidos: 0,
		conquistas: [],
		acertosPorCategoria: {},
		createdAt: now,
		updatedAt: now,
	};
}

/** O perfil guardado, ou um zerado sem escrever nada: ver conquistas não cria registro. */
export async function getArenaProfile(guildId: string, userId: string): Promise<ArenaProfile> {
	const found = await ArenaProfileModel.findOne({ guildId, userId }).lean<ArenaProfile>().exec();
	if (found === null) return emptyArenaProfile(guildId, userId);
	return { ...emptyArenaProfile(guildId, userId), ...found, acertosPorCategoria: { ...found.acertosPorCategoria } };
}

export interface ArenaResultDelta {
	venceu: boolean;
	empatou: boolean;
	pontos: number;
	acertos: number;
	respondidas: number;
	categoria: string;
}

/** Aplica o fim de um duelo nas estatísticas: contadores por $inc, sequência recalculada da leitura. */
export async function applyArenaResult(
	guildId: string,
	userId: string,
	delta: ArenaResultDelta,
): Promise<ArenaProfile> {
	const before = await getArenaProfile(guildId, userId);
	const sequencia = delta.venceu ? before.sequencia + 1 : 0;
	const updated = await ArenaProfileModel.findOneAndUpdate(
		{ guildId, userId },
		{
			$inc: {
				partidas: 1,
				vitorias: delta.venceu ? 1 : 0,
				empates: delta.empatou ? 1 : 0,
				derrotas: delta.venceu || delta.empatou ? 0 : 1,
				pontos: delta.pontos,
				acertos: delta.acertos,
				totalPerguntas: delta.respondidas,
				[`acertosPorCategoria.${delta.categoria}`]: delta.acertos,
			},
			$set: { sequencia, melhorSequencia: Math.max(before.melhorSequencia, sequencia) },
			$setOnInsert: { guildId, userId, conquistas: [], campeonatosVencidos: 0 },
		},
		{ ...LEAN, upsert: true, setDefaultsOnInsert: true },
	)
		.lean<ArenaProfile>()
		.exec();
	return updated!;
}

/** Desbloqueia medalhas ainda não registradas e devolve só as novas, para o bot avisar no chat. */
export async function unlockArenaAchievements(
	guildId: string,
	userId: string,
	ids: readonly string[],
): Promise<string[]> {
	if (ids.length === 0) return [];
	const before = await getArenaProfile(guildId, userId);
	const novas = ids.filter((id) => !before.conquistas.includes(id));
	if (novas.length === 0) return [];
	await ArenaProfileModel.findOneAndUpdate(
		{ guildId, userId },
		{ $addToSet: { conquistas: { $each: novas } }, $setOnInsert: { guildId, userId } },
		{ upsert: true, setDefaultsOnInsert: true },
	).exec();
	return novas;
}

export async function addArenaChampionshipWin(guildId: string, userId: string): Promise<ArenaProfile> {
	const updated = await ArenaProfileModel.findOneAndUpdate(
		{ guildId, userId },
		{ $inc: { campeonatosVencidos: 1 }, $setOnInsert: { guildId, userId, conquistas: [] } },
		{ ...LEAN, upsert: true, setDefaultsOnInsert: true },
	)
		.lean<ArenaProfile>()
		.exec();
	return updated!;
}

/** Ranking do servidor: pontos, depois vitórias, depois taxa de acertos, como o antigo. */
export async function arenaRanking(guildId: string, limit = 100): Promise<ArenaProfile[]> {
	const profiles = await ArenaProfileModel.find({ guildId, partidas: { $gt: 0 } })
		.sort({ pontos: -1, vitorias: -1, _id: 1 })
		.limit(limit)
		.lean<ArenaProfile[]>()
		.exec();
	const taxa = (profile: ArenaProfile): number =>
		profile.totalPerguntas > 0 ? Math.round((profile.acertos / profile.totalPerguntas) * 100) : 0;
	return profiles.sort((a, b) => b.pontos - a.pontos || b.vitorias - a.vitorias || taxa(b) - taxa(a));
}

export async function createArenaChampionship(
	guildId: string,
	data: { nome: string; maxParticipantes: number; criadorId: string; canalId: string },
): Promise<ArenaChampionshipRecord> {
	const created = await ArenaChampionshipModel.create({ guildId, ...data });
	return created.toObject();
}

export async function getArenaChampionship(
	guildId: string,
	championshipId: string,
): Promise<ArenaChampionshipRecord | null> {
	return ArenaChampionshipModel.findOne({ _id: championshipId, guildId })
		.lean<ArenaChampionshipRecord>()
		.exec()
		.catch(() => null);
}

export interface ArenaChampionshipLists {
	abertos: ArenaChampionshipRecord[];
	emAndamento: ArenaChampionshipRecord[];
	recentes: ArenaChampionshipRecord[];
}

export async function listArenaChampionships(guildId: string): Promise<ArenaChampionshipLists> {
	const todos = await ArenaChampionshipModel.find({ guildId })
		.sort({ createdAt: -1 })
		.limit(30)
		.lean<ArenaChampionshipRecord[]>()
		.exec();
	return {
		abertos: todos.filter((camp) => camp.estado === "inscricao"),
		emAndamento: todos.filter((camp) => camp.estado === "em_andamento"),
		recentes: todos.filter((camp) => camp.estado === "finalizado").slice(0, 5),
	};
}

/** Grava o campeonato inteiro de volta; quem chama relê antes de escrever. */
export async function saveArenaChampionship(
	guildId: string,
	camp: ArenaChampionshipRecord,
): Promise<ArenaChampionshipRecord> {
	const { _id, createdAt: _createdAt, updatedAt: _updatedAt, ...fields } = camp;
	const updated = await ArenaChampionshipModel.findOneAndUpdate({ _id, guildId }, { $set: fields }, LEAN)
		.lean<ArenaChampionshipRecord>()
		.exec();
	return updated ?? camp;
}

/**
 * Inscrição atômica: só entra quem ainda não está inscrito, com as inscrições abertas e vaga livre.
 * Devolve o campeonato atualizado, ou null quando alguma dessas condições falhou.
 */
export async function joinArenaChampionship(
	guildId: string,
	championshipId: string,
	userId: string,
): Promise<ArenaChampionshipRecord | null> {
	return ArenaChampionshipModel.findOneAndUpdate(
		{
			_id: championshipId,
			guildId,
			estado: "inscricao",
			participantes: { $ne: userId },
			$expr: { $lt: [{ $size: "$participantes" }, "$maxParticipantes"] },
		},
		{ $push: { participantes: userId } },
		LEAN,
	)
		.lean<ArenaChampionshipRecord>()
		.exec()
		.catch(() => null);
}

export async function purgeArena(guildId: string): Promise<void> {
	await ArenaProfileModel.deleteMany({ guildId }).exec();
	await ArenaChampionshipModel.deleteMany({ guildId }).exec();
}
