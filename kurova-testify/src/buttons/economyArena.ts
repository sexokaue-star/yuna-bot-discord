import { ButtonStyle, type Guild, MessageFlags } from "discord.js";
import { arrowEmoji, KV_EMOJIS } from "@config/emojis";
import { customId, defineButton, type ComponentInteraction } from "@core/button";
import { type TestifyClient } from "@core/client";
import { toError } from "@core/errors";
import type { ArenaMatch, ArenaProfile, ArenaRound } from "@database/models/arena.schema";
import {
	applyArenaResult,
	arenaRanking,
	createArenaChampionship,
	getArenaChampionship,
	getArenaProfile,
	joinArenaChampionship,
	listArenaChampionships,
	saveArenaChampionship,
	unlockArenaAchievements,
	addArenaChampionshipWin,
	type ArenaChampionshipRecord,
} from "@database/repositories/arenaRepository";
import { addXp, getLevelSettings } from "@database/repositories/levelRepository";
import {
	button,
	container,
	containerMessage,
	divider,
	formValue,
	modalForm,
	option,
	row,
	sectionWithThumbnail,
	select,
	text,
	userSelect,
	withoutPings,
	type ContainerMessage,
	type ContainerPart,
} from "@lib/discord";
import {
	ARENA_ACHIEVEMENTS,
	ARENA_CATEGORIES,
	ARENA_CHAMPIONSHIP_MIN,
	ARENA_CHAMPIONSHIP_SIZES,
	ARENA_DIFFICULTIES,
	ARENA_INACTIVITY_MAX_MS,
	ARENA_INVITE_EXPIRES_MS,
	ARENA_MAX_QUESTIONS,
	ARENA_POINTS_DRAW,
	ARENA_POINTS_WIN,
	ARENA_QUESTION_TIME_MS,
	ARENA_QUESTIONS_PER_DUEL,
	ARENA_XP_CHAMPION,
	ARENA_XP_DRAW,
	ARENA_XP_LOSER,
	ARENA_XP_WINNER,
	arenaCategory,
	arenaDifficulty,
	drawArenaQuestions,
	shuffleArena,
	type ArenaCategoryId,
	type ArenaDifficultyId,
	type ArenaDrawnQuestion,
} from "@lib/economy";

export const ECONOMY_ARENA_ID = "economy-arena";

const LETRAS = ["A", "B", "C", "D"] as const;
const RANKING_PER_PAGE = 10;

type DuelState = "convite" | "em_andamento" | "finalizado";

interface ArenaDuel {
	id: string;
	guildId: string;
	canalId: string;
	mensagemId: string | null;
	desafiante: string;
	desafiado: string;
	categoria: ArenaCategoryId;
	dificuldade: ArenaDifficultyId;
	estado: DuelState;
	perguntas: ArenaDrawnQuestion[];
	perguntaAtual: number;
	placar: Record<string, number>;
	respostas: Record<number, Record<string, { opcao: number | null; correta: boolean }>>;
	campeonatoId: string | null;
	confrontoId: string | null;
	criadoEm: number;
	expiraEm: number | null;
	ultimaAtividade: number;
}

interface ChallengeDraft {
	oponente: string | null;
	categoria: ArenaCategoryId;
	dificuldade: ArenaDifficultyId;
}

/**
 * Duelos vivem em memória, como o rascunho antigo: um reinício no meio da partida encerra o duelo
 * (as estatísticas e os campeonatos ficam no Mongo). Convite parado expira em 10 minutos.
 */
const duels = new Map<string, ArenaDuel>();
const drafts = new Map<string, ChallengeDraft>();
const selectedMatches = new Map<string, { campeonatoId: string; confrontoId: string }>();

function newId(prefix: string): string {
	return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function playersOf(duel: ArenaDuel): [string, string] {
	return [duel.desafiante, duel.desafiado];
}

async function nameOf(guild: Guild, userId: string): Promise<string> {
	const member = guild.members.cache.get(userId) ?? (await guild.members.fetch(userId).catch(() => null));
	if (member !== null) return member.displayName;
	const user = await guild.client.users.fetch(userId).catch(() => null);
	return user?.username ?? userId;
}

async function namesOf(guild: Guild, userIds: readonly string[]): Promise<Map<string, string>> {
	const entries = await Promise.all(userIds.map(async (id) => [id, await nameOf(guild, id)] as const));
	return new Map(entries);
}

function panel(parts: ContainerPart[]): ContainerMessage {
	return withoutPings(containerMessage(container({ parts })));
}

async function notice(interaction: ComponentInteraction, content: string): Promise<void> {
	await interaction.reply({ content: `${KV_EMOJIS.erro} ${content}`, flags: MessageFlags.Ephemeral });
}

// ---- Painéis ----

export function arenaHubPanel(botAvatarUrl: string): ContainerMessage {
	return panel([
		sectionWithThumbnail(
			`# ${KV_EMOJIS.espada} Arena\nDuelos de conhecimento, campeonatos e ranking — só habilidade, sem apostas.`,
			botAvatarUrl,
		),
		divider(),
		text(
			`**${KV_EMOJIS.espada} Desafiar** — duelo de 5 perguntas contra um membro\n` +
				`**${KV_EMOJIS.trofeu} Ranking** — os melhores do servidor por pontos\n` +
				`**${KV_EMOJIS.coroa} Campeonatos** — mata-mata com inscrições e final\n` +
				`**${KV_EMOJIS.conquista} Conquistas** — suas medalhas na Arena`,
		),
		divider(),
		text(
			`-# Vencedor do duelo +${String(ARENA_XP_WINNER)} XP • Perdedor +${String(ARENA_XP_LOSER)} XP • Campeão +${String(ARENA_XP_CHAMPION)} XP • A Arena não usa moedas.`,
		),
		row(
			button({
				id: customId(ECONOMY_ARENA_ID, "hub-desafiar"),
				label: "Desafiar",
				emoji: KV_EMOJIS.espada,
				style: ButtonStyle.Primary,
			}),
			button({ id: customId(ECONOMY_ARENA_ID, "hub-ranking"), label: "Ranking", emoji: KV_EMOJIS.trofeu }),
			button({ id: customId(ECONOMY_ARENA_ID, "hub-camp"), label: "Campeonatos", emoji: KV_EMOJIS.coroa }),
			button({
				id: customId(ECONOMY_ARENA_ID, "hub-conquistas"),
				label: "Conquistas",
				emoji: KV_EMOJIS.conquista,
			}),
		),
	]);
}

function draftOf(guildId: string, userId: string): ChallengeDraft {
	const key = `${guildId}:${userId}`;
	let draft = drafts.get(key);
	if (draft === undefined) {
		draft = { oponente: null, categoria: "geral", dificuldade: "medio" };
		drafts.set(key, draft);
	}
	return draft;
}

function challengeSetupPanel(draft: ChallengeDraft): ContainerMessage {
	const categoria = arenaCategory(draft.categoria);
	const dificuldade = arenaDifficulty(draft.dificuldade);
	return panel([
		text(
			`# ${KV_EMOJIS.espada} Novo desafio\n` +
				`Escolha o adversário, a categoria e a dificuldade, e envie o desafio.\n` +
				`-# **Categoria:** ${categoria?.nome ?? draft.categoria} • **Dificuldade:** ${dificuldade?.nome ?? draft.dificuldade} • 5 perguntas • 20s por pergunta`,
		),
		row(userSelect({ id: customId(ECONOMY_ARENA_ID, "sel-oponente"), placeholder: "Escolha o adversário" })),
		row(
			select({
				id: customId(ECONOMY_ARENA_ID, "sel-categoria"),
				placeholder: "Escolha a categoria",
				options: ARENA_CATEGORIES.map((category) =>
					option({
						label: category.nome,
						value: category.id,
						emoji: KV_EMOJIS[category.icone],
						selected: category.id === draft.categoria,
					}),
				),
			}),
		),
		row(
			select({
				id: customId(ECONOMY_ARENA_ID, "sel-dificuldade"),
				placeholder: "Escolha a dificuldade",
				options: ARENA_DIFFICULTIES.map((difficulty) =>
					option({
						label: difficulty.nome,
						value: difficulty.id,
						emoji: KV_EMOJIS[difficulty.icone],
						selected: difficulty.id === draft.dificuldade,
					}),
				),
			}),
		),
		row(
			button({
				id: customId(ECONOMY_ARENA_ID, "enviar-desafio"),
				label: "Enviar desafio",
				emoji: KV_EMOJIS.espada,
				style: ButtonStyle.Primary,
			}),
		),
	]);
}

export function arenaInvitePanel(duel: ArenaDuel, desafianteNome: string, desafiadoNome: string): ContainerMessage {
	const categoria = arenaCategory(duel.categoria);
	const dificuldade = arenaDifficulty(duel.dificuldade);
	return panel([
		text(
			`# ${KV_EMOJIS.espada} Desafio na Arena!\n` +
				`**${desafianteNome}** desafiou **${desafiadoNome}** para um duelo!\n` +
				`**${categoria?.nome ?? duel.categoria}** • ${dificuldade?.nome ?? duel.dificuldade} • 5 perguntas • 20s por pergunta`,
		),
		divider(),
		text("-# Só o desafiado pode aceitar ou recusar. O convite expira em 10 minutos."),
		row(
			button({
				id: customId(ECONOMY_ARENA_ID, "aceitar", duel.id),
				label: "Aceitar",
				emoji: KV_EMOJIS.sucesso,
				style: ButtonStyle.Success,
			}),
			button({
				id: customId(ECONOMY_ARENA_ID, "recusar", duel.id),
				label: "Recusar",
				emoji: KV_EMOJIS.erro,
				style: ButtonStyle.Danger,
			}),
		),
	]);
}

function questionPanel(duel: ArenaDuel, nomes: Map<string, string>): ContainerMessage {
	const idx = duel.perguntaAtual;
	const pergunta = duel.perguntas[idx]!;
	const categoria = arenaCategory(duel.categoria);
	const dificuldade = arenaDifficulty(duel.dificuldade);
	const [a, b] = playersOf(duel);
	const respostas = duel.respostas[idx] ?? {};
	const estado = (userId: string): string =>
		respostas[userId] !== undefined ? `${KV_EMOJIS.sucesso} respondeu` : `${KV_EMOJIS.relogio} aguardando`;
	const titulo = pergunta.desempate
		? `${KV_EMOJIS.fogo} DESEMPATE — Pergunta ${String(idx + 1)}`
		: `Pergunta ${String(idx + 1)} de ${String(duel.perguntas.length)}`;
	return panel([
		text(
			`# ${KV_EMOJIS.espada} Duelo na Arena\n` +
				`${categoria === null ? "" : `${KV_EMOJIS[categoria.icone]} `}${categoria?.nome ?? duel.categoria} • ${dificuldade?.nome ?? duel.dificuldade} • ${titulo}`,
		),
		divider(),
		text(`**${pergunta.p}**\n${pergunta.o.map((opcao, i) => `**${LETRAS[i] ?? ""})** ${opcao}`).join("\n")}`),
		divider(),
		text(
			`**Placar:** ${nomes.get(a) ?? a} **${String(duel.placar[a] ?? 0)}** × **${String(duel.placar[b] ?? 0)}** ${nomes.get(b) ?? b}\n` +
				`${nomes.get(a) ?? a}: ${estado(a)} • ${nomes.get(b) ?? b}: ${estado(b)}`,
		),
		divider(),
		text("-# 20 segundos por pergunta. Responda com os botões abaixo."),
		row(
			...pergunta.o.map((opcao, i) =>
				button({
					id: customId(ECONOMY_ARENA_ID, "resp", duel.id, idx, i),
					label: `${LETRAS[i] ?? ""}) ${opcao}`,
				}),
			),
		),
	]);
}

export async function arenaAchievementsPanel(
	guild: Guild,
	userId: string,
	nomeAlvo: string,
): Promise<ContainerMessage> {
	const perfil = await getArenaProfile(guild.id, userId);
	const linhas = ARENA_ACHIEVEMENTS.map((conquista) =>
		perfil.conquistas.includes(conquista.id)
			? `${KV_EMOJIS[conquista.icone]} **${conquista.nome}** — ${conquista.descricao}`
			: `${KV_EMOJIS.cadeado} **${conquista.nome}** — ${conquista.descricao}`,
	);
	return panel([
		text(
			`# ${KV_EMOJIS.conquista} Conquistas de ${nomeAlvo}\n` +
				`${String(perfil.conquistas.length)} de ${String(ARENA_ACHIEVEMENTS.length)} medalhas desbloqueadas.`,
		),
		divider(),
		text(linhas.join("\n")),
		divider(),
		text(
			`-# ${String(perfil.vitorias)} ${perfil.vitorias === 1 ? "vitória" : "vitórias"} • ${String(perfil.partidas)} ${perfil.partidas === 1 ? "partida" : "partidas"} • sequência atual: ${String(perfil.sequencia)}`,
		),
	]);
}

export async function arenaRankingPanel(guild: Guild, requestedPage: number): Promise<ContainerMessage> {
	const profiles = await arenaRanking(guild.id);
	const members: { profile: ArenaProfile; nome: string }[] = [];
	for (const profile of profiles) {
		const member =
			guild.members.cache.get(profile.userId) ?? (await guild.members.fetch(profile.userId).catch(() => null));
		if (member !== null) members.push({ profile, nome: member.displayName });
	}
	const totalPages = Math.max(1, Math.ceil(members.length / RANKING_PER_PAGE));
	const page = Math.min(Math.max(1, requestedPage), totalPages);
	const start = (page - 1) * RANKING_PER_PAGE;
	const medalhas = [KV_EMOJIS.trofeu, KV_EMOJIS.conquista, KV_EMOJIS.conquista];
	const linhas = members.slice(start, start + RANKING_PER_PAGE).map(({ profile }, index) => {
		const posicao = start + index;
		const medalha = medalhas[posicao] ?? `${String(posicao + 1)}.`;
		return `${medalha} <@${profile.userId}> — **${String(profile.pontos)} pontos** (${String(profile.vitorias)}V/${String(profile.derrotas)}D)`;
	});
	const parts: ContainerPart[] = [
		text(`# ${KV_EMOJIS.trofeu} Ranking da Arena — ${guild.name}`),
		divider(),
		text(linhas.length === 0 ? "Ninguém jogou na Arena ainda. Use o /apostar e desafie alguém!" : linhas.join("\n")),
	];
	if (members.length > 0) {
		parts.push(
			divider(),
			text(`-# Página ${String(page)} de ${String(totalPages)} • Vitória = 3 pontos • Empate = 1 ponto`),
			row(
				button({
					id: customId(ECONOMY_ARENA_ID, "rank-pag", page - 1),
					label: "Anterior",
					emoji: arrowEmoji("previous"),
					disabled: page <= 1,
				}),
				button({
					id: customId(ECONOMY_ARENA_ID, "rank-atualizar", page),
					label: "Atualizar",
					emoji: "🔄",
				}),
				button({
					id: customId(ECONOMY_ARENA_ID, "rank-pag", page + 1),
					label: "Próximo",
					emoji: arrowEmoji("next"),
					disabled: page >= totalPages,
				}),
			),
		);
	}
	return panel(parts);
}

// ---- Campeonatos ----

export async function arenaChampionshipsPanel(guild: Guild): Promise<ContainerMessage> {
	const { abertos, emAndamento, recentes } = await listArenaChampionships(guild.id);
	const linhas: string[] = [];
	if (abertos.length === 0 && emAndamento.length === 0 && recentes.length === 0) {
		linhas.push("Nenhum campeonato ainda. Crie o primeiro no botão abaixo!");
	}
	for (const camp of abertos) {
		linhas.push(
			`**${camp.nome}** — inscrições abertas (${String(camp.participantes.length)}/${String(camp.maxParticipantes)})`,
		);
	}
	for (const camp of emAndamento) {
		const rodada = camp.rodadas[camp.rodadaAtual];
		linhas.push(
			`**${camp.nome}** — em andamento (${rodada?.nome ?? ""} • ${String(camp.participantes.length)} participantes)`,
		);
	}
	for (const camp of recentes) {
		linhas.push(`**${camp.nome}** — campeão: <@${camp.campeaoId ?? ""}>`);
	}
	const parts: ContainerPart[] = [
		text(
			`# ${KV_EMOJIS.coroa} Campeonatos da Arena\n` +
				`Mata-mata por servidor: inscreva-se, vença as partidas e seja o campeão (+${String(ARENA_XP_CHAMPION)} XP).`,
		),
		divider(),
		text(linhas.join("\n")),
		divider(),
		text("-# Mínimo de 4 inscritos para começar. O campeonato começa quando lota ou quando o criador inicia."),
		row(
			button({
				id: customId(ECONOMY_ARENA_ID, "camp-criar"),
				label: "Criar campeonato",
				emoji: KV_EMOJIS.coroa,
				style: ButtonStyle.Primary,
			}),
		),
	];
	const abriveis = [...abertos, ...emAndamento].slice(0, 5);
	if (abriveis.length > 0) {
		parts.push(
			row(
				...abriveis.map((camp) =>
					button({
						id: customId(ECONOMY_ARENA_ID, "camp-abrir", camp._id.toString()),
						label: camp.nome,
						emoji: KV_EMOJIS.coroa,
					}),
				),
			),
		);
	}
	return panel(parts);
}

async function championshipPanel(guild: Guild, camp: ArenaChampionshipRecord): Promise<ContainerMessage> {
	const nomes = await namesOf(guild, camp.participantes);
	const nome = (userId: string): string => nomes.get(userId) ?? `<@${userId}>`;
	const estadoTxt =
		camp.estado === "inscricao"
			? `Inscrições abertas (${String(camp.participantes.length)}/${String(camp.maxParticipantes)})`
			: camp.estado === "em_andamento"
				? `Em andamento — ${camp.rodadas[camp.rodadaAtual]?.nome ?? ""}`
				: camp.campeaoId !== null
					? `Finalizado — campeão: ${nome(camp.campeaoId)}`
					: "Finalizado";
	const linhas = [
		`**Participantes (${String(camp.participantes.length)}):** ${camp.participantes.map(nome).join(", ") || "ninguém ainda"}`,
	];
	if (camp.estado !== "inscricao") {
		for (const rodada of camp.rodadas) {
			linhas.push(`\n**${rodada.nome}:**`);
			for (const confronto of rodada.confrontos) {
				const status =
					confronto.estado === "finalizado"
						? `— venceu ${nome(confronto.vencedor ?? "")}`
						: confronto.estado === "em_andamento"
							? "— jogando agora"
							: "— aguardando";
				linhas.push(`• ${nome(confronto.a)} × ${nome(confronto.b)} ${status}`);
			}
			if (rodada.isentos.length > 0) {
				linhas.push(
					`• ${rodada.isentos.map(nome).join(", ")} ${rodada.isentos.length === 1 ? "avançou" : "avançaram"} direto (bye)`,
				);
			}
		}
	}
	const xpSettings = await getLevelSettings(guild.id);
	const parts: ContainerPart[] = [
		text(`# ${KV_EMOJIS.coroa} ${camp.nome}\n${estadoTxt} • Criado por <@${camp.criadorId}>`),
		divider(),
		text(linhas.join("\n")),
		divider(),
		text(
			xpSettings?.isDisabled === true
				? "-# Campeão ganha a medalha de campeão (o XP está desligado neste servidor). Mínimo de 4 inscritos para começar."
				: `-# Campeão ganha +${String(ARENA_XP_CHAMPION)} XP e a medalha de campeão. Mínimo de 4 inscritos para começar.`,
		),
	];
	const campId = camp._id.toString();
	if (camp.estado === "inscricao") {
		parts.push(
			row(
				button({
					id: customId(ECONOMY_ARENA_ID, "camp-inscrever", campId),
					label: "Inscrever-se",
					emoji: KV_EMOJIS.sucesso,
					style: ButtonStyle.Success,
				}),
				button({
					id: customId(ECONOMY_ARENA_ID, "camp-iniciar", campId),
					label: "Iniciar",
					emoji: arrowEmoji("next"),
					style: ButtonStyle.Primary,
				}),
			),
		);
	}
	if (camp.estado === "em_andamento") {
		const rodada = camp.rodadas[camp.rodadaAtual];
		const pendentes = (rodada?.confrontos ?? []).filter(
			(confronto) =>
				confronto.estado === "aguardando" ||
				(confronto.estado === "em_andamento" && (confronto.dueloId === null || !duels.has(confronto.dueloId))),
		);
		if (rodada !== undefined && pendentes.length > 0) {
			parts.push(
				row(
					select({
						id: customId(ECONOMY_ARENA_ID, "sel-partida", campId),
						placeholder: "Escolha a partida para jogar",
						options: pendentes.map((confronto) =>
							option({
								label: `${nome(confronto.a)} × ${nome(confronto.b)}`,
								value: confronto.id,
								description: rodada.nome,
							}),
						),
					}),
				),
				row(
					button({
						id: customId(ECONOMY_ARENA_ID, "camp-jogar", campId),
						label: "Iniciar partida",
						emoji: KV_EMOJIS.espada,
						style: ButtonStyle.Primary,
					}),
				),
			);
		}
	}
	return panel(parts);
}

function roundName(totalRodadas: number, indice: number): string {
	const restantes = totalRodadas - indice;
	if (restantes === 1) return "Final";
	if (restantes === 2) return "Semifinal";
	if (restantes === 3) return "Quartas de final";
	return "Oitavas de final";
}

function buildRound(jogadores: readonly string[], totalRodadas: number, indice: number): ArenaRound {
	const sorteados = shuffleArena(jogadores);
	const confrontos: ArenaMatch[] = [];
	for (let i = 0; i + 1 < sorteados.length; i += 2) {
		confrontos.push({
			id: newId("m"),
			a: sorteados[i]!,
			b: sorteados[i + 1]!,
			vencedor: null,
			dueloId: null,
			estado: "aguardando",
		});
	}
	return {
		nome: roundName(totalRodadas, indice),
		confrontos,
		isentos: sorteados.length % 2 === 1 ? [sorteados[sorteados.length - 1]!] : [],
	};
}

/** Começa o mata-mata: sorteia os pares e dá bye a quem sobra, como o antigo. */
function startChampionship(camp: ArenaChampionshipRecord): void {
	let tamanho = 1;
	while (tamanho < camp.participantes.length) tamanho *= 2;
	const totalRodadas = Math.log2(tamanho);
	const byes = tamanho - camp.participantes.length;
	const sorteados = shuffleArena(camp.participantes);
	const rodada = buildRound(sorteados.slice(byes), totalRodadas, 0);
	rodada.isentos = sorteados.slice(0, byes);
	camp.rodadas = [rodada];
	camp.totalRodadas = totalRodadas;
	camp.rodadaAtual = 0;
	camp.estado = "em_andamento";
}

async function refreshChampionshipMessage(
	client: TestifyClient,
	guild: Guild,
	camp: ArenaChampionshipRecord,
): Promise<void> {
	if (camp.mensagemId === null) return;
	const channel = await client.channels.fetch(camp.canalId).catch(() => null);
	if (!channel?.isTextBased()) return;
	const message = await channel.messages.fetch(camp.mensagemId).catch(() => null);
	if (message === null) return;
	await message.edit(await championshipPanel(guild, camp)).catch((error: unknown) => {
		client.logger.warn(
			{ err: toError(error), guildId: guild.id },
			"[ARENA] Não deu para atualizar a mensagem do campeonato.",
		);
	});
}

// ---- Motor do duelo ----

export type ArenaChallengeResult =
	{ ok: true; duel: ArenaDuel } | { ok: false; erro: "proprio-desafio" | "duelo-existente" };

export function createArenaChallenge(options: {
	guildId: string;
	canalId: string;
	desafiante: string;
	desafiado: string;
	categoria: ArenaCategoryId;
	dificuldade: ArenaDifficultyId;
}): ArenaChallengeResult {
	if (options.desafiante === options.desafiado) return { ok: false, erro: "proprio-desafio" };
	sweepExpiredDuels();
	for (const duel of duels.values()) {
		const mesmos =
			(duel.desafiante === options.desafiante && duel.desafiado === options.desafiado) ||
			(duel.desafiante === options.desafiado && duel.desafiado === options.desafiante);
		if (duel.guildId === options.guildId && mesmos) return { ok: false, erro: "duelo-existente" };
	}
	const agora = Date.now();
	const duel: ArenaDuel = {
		id: newId("d"),
		guildId: options.guildId,
		canalId: options.canalId,
		mensagemId: null,
		desafiante: options.desafiante,
		desafiado: options.desafiado,
		categoria: options.categoria,
		dificuldade: options.dificuldade,
		estado: "convite",
		perguntas: [],
		perguntaAtual: 0,
		placar: { [options.desafiante]: 0, [options.desafiado]: 0 },
		respostas: {},
		campeonatoId: null,
		confrontoId: null,
		criadoEm: agora,
		expiraEm: agora + ARENA_INVITE_EXPIRES_MS,
		ultimaAtividade: agora,
	};
	duels.set(duel.id, duel);
	return { ok: true, duel };
}

export function setArenaDuelMessage(duelId: string, mensagemId: string): void {
	const duel = duels.get(duelId);
	if (duel !== undefined) duel.mensagemId = mensagemId;
}

function sweepExpiredDuels(): void {
	const agora = Date.now();
	for (const duel of [...duels.values()]) {
		if (duel.estado === "convite" && duel.expiraEm !== null && agora > duel.expiraEm) duels.delete(duel.id);
	}
}

function drawTiebreaker(duel: ArenaDuel): ArenaDrawnQuestion | null {
	const usadas = new Set(duel.perguntas.map((pergunta) => pergunta.chave));
	let sorteadas = drawArenaQuestions(duel.categoria, duel.dificuldade, 1, usadas);
	if (sorteadas.length === 0) {
		for (const dificuldade of ARENA_DIFFICULTIES) {
			if (dificuldade.id === duel.dificuldade) continue;
			sorteadas = drawArenaQuestions(duel.categoria, dificuldade.id, 1, usadas);
			if (sorteadas.length > 0) break;
		}
	}
	if (sorteadas.length === 0) {
		for (const categoria of ARENA_CATEGORIES) {
			if (categoria.id === duel.categoria) continue;
			sorteadas = drawArenaQuestions(categoria.id, "medio", 1, usadas);
			if (sorteadas.length > 0) break;
		}
	}
	const extra = sorteadas[0];
	return extra === undefined ? null : { ...extra, desempate: true };
}

async function grantXp(guildId: string, userId: string, amount: number): Promise<number> {
	const settings = await getLevelSettings(guildId);
	if (settings?.isDisabled === true) return 0;
	await addXp(guildId, userId, amount);
	return amount;
}

function reachedAchievements(perfil: ArenaProfile): string[] {
	const alcancou: Record<string, boolean> = {
		primeira_vitoria: perfil.vitorias >= 1,
		vitorias_10: perfil.vitorias >= 10,
		vitorias_50: perfil.vitorias >= 50,
		campeao: perfil.campeonatosVencidos >= 1,
		sequencia_5: perfil.melhorSequencia >= 5,
		especialista_geral: (perfil.acertosPorCategoria.geral ?? 0) >= 20,
	};
	return ARENA_ACHIEVEMENTS.filter((conquista) => alcancou[conquista.id] === true).map((conquista) => conquista.id);
}

async function checkAchievements(guildId: string, userId: string, perfil: ArenaProfile): Promise<string[]> {
	const novas = await unlockArenaAchievements(guildId, userId, reachedAchievements(perfil));
	return ARENA_ACHIEVEMENTS.filter((conquista) => novas.includes(conquista.id)).map(
		(conquista) => `${KV_EMOJIS[conquista.icone]} <@${userId}> desbloqueou **${conquista.nome}**!`,
	);
}

/** Registra o vencedor do confronto e monta a próxima rodada ou coroa o campeão (+200 XP e medalha). */
async function registerChampionshipResult(
	client: TestifyClient,
	guild: Guild,
	duel: ArenaDuel,
	vencedor: string,
): Promise<void> {
	if (duel.campeonatoId === null || duel.confrontoId === null) return;
	const camp = await getArenaChampionship(guild.id, duel.campeonatoId);
	if (camp === null) return;
	const rodada = camp.rodadas[camp.rodadaAtual];
	const confronto = rodada?.confrontos.find((match) => match.id === duel.confrontoId);
	if (rodada === undefined || confronto === undefined || confronto.estado === "finalizado") return;
	confronto.vencedor = vencedor === "empate" ? (Math.random() < 0.5 ? confronto.a : confronto.b) : vencedor;
	confronto.estado = "finalizado";
	let campeao: string | null = null;
	if (rodada.confrontos.every((match) => match.estado === "finalizado")) {
		const avancaram = [...rodada.confrontos.map((match) => match.vencedor!), ...rodada.isentos];
		if (avancaram.length === 1) {
			campeao = avancaram[0]!;
			camp.campeaoId = campeao;
			camp.estado = "finalizado";
			camp.finalizadoEm = new Date();
		} else {
			camp.rodadas.push(buildRound(avancaram, camp.totalRodadas, camp.rodadaAtual + 1));
			camp.rodadaAtual += 1;
		}
	}
	const saved = await saveArenaChampionship(guild.id, camp);
	await refreshChampionshipMessage(client, guild, saved);
	if (campeao !== null) {
		const perfil = await addArenaChampionshipWin(guild.id, campeao);
		const xp = await grantXp(guild.id, campeao, ARENA_XP_CHAMPION);
		const conquistas = await checkAchievements(guild.id, campeao, perfil);
		const nomeCampeao = await nameOf(guild, campeao);
		const linhas = [
			`${KV_EMOJIS.coroa} **${nomeCampeao}** é o campeão do campeonato **${saved.nome}**!${xp > 0 ? ` (+${String(xp)} XP)` : ""}`,
			...conquistas,
		];
		const channel = await client.channels.fetch(saved.canalId).catch(() => null);
		if (channel?.isSendable() === true) {
			await channel.send(withoutPings({ content: linhas.join("\n") })).catch(() => null);
		}
	}
}

/**
 * Fecha o duelo uma única vez: estatísticas, XP (vencedor +50, perdedor +10, empate +25), medalhas
 * novas e, se era partida de campeonato, o resultado na chave. Devolve o painel de resultado.
 */
async function finishDuel(
	client: TestifyClient,
	guild: Guild,
	duel: ArenaDuel,
	motivo: "concluido" | "abandonado",
	abandonadores: readonly string[] = [],
): Promise<ContainerMessage> {
	duel.estado = "finalizado";
	duels.delete(duel.id);
	client.timers.stop(`arena:${duel.id}`);
	const [a, b] = playersOf(duel);
	const placarA = duel.placar[a] ?? 0;
	const placarB = duel.placar[b] ?? 0;
	let vencedor: string;
	if (motivo === "concluido") {
		vencedor = placarA > placarB ? a : placarB > placarA ? b : "empate";
	} else if (abandonadores.includes(a) && !abandonadores.includes(b)) {
		vencedor = b;
	} else if (abandonadores.includes(b) && !abandonadores.includes(a)) {
		vencedor = a;
	} else {
		vencedor = placarA > placarB ? a : placarB > placarA ? b : "empate";
	}
	const nomes = await namesOf(guild, [a, b]);
	const linhas: string[] = [];
	const xpGanhos = new Map<string, number>();
	for (const jogador of [a, b]) {
		let acertos = 0;
		let respondidas = 0;
		for (const respostas of Object.values(duel.respostas)) {
			const resposta = respostas[jogador];
			if (resposta === undefined) continue;
			respondidas += 1;
			if (resposta.correta) acertos += 1;
		}
		const empatou = vencedor === "empate";
		const venceu = vencedor === jogador;
		const perfil = await applyArenaResult(guild.id, jogador, {
			venceu,
			empatou,
			pontos: empatou ? ARENA_POINTS_DRAW : venceu ? ARENA_POINTS_WIN : 0,
			acertos,
			respondidas,
			categoria: duel.categoria,
		});
		const xp = await grantXp(guild.id, jogador, empatou ? ARENA_XP_DRAW : venceu ? ARENA_XP_WINNER : ARENA_XP_LOSER);
		xpGanhos.set(jogador, xp);
		linhas.push(...(await checkAchievements(guild.id, jogador, perfil)));
	}
	const categoria = arenaCategory(duel.categoria);
	const dificuldade = arenaDifficulty(duel.dificuldade);
	const cabecalho =
		vencedor === "empate"
			? `${KV_EMOJIS.trofeu} **Empate!**${(xpGanhos.get(a) ?? 0) > 0 ? ` Os dois ganharam +${String(xpGanhos.get(a))} XP.` : ""}`
			: `${KV_EMOJIS.trofeu} **${nomes.get(vencedor) ?? vencedor}** venceu o duelo!${(xpGanhos.get(vencedor) ?? 0) > 0 ? ` (+${String(xpGanhos.get(vencedor))} XP)` : ""}`;
	const parts: ContainerPart[] = [
		text(`# ${KV_EMOJIS.espada} Resultado do duelo\n${cabecalho}`),
		divider(),
		text(
			`**${nomes.get(a) ?? a}** ${String(placarA)} × ${String(placarB)} **${nomes.get(b) ?? b}**\n` +
				`${categoria?.nome ?? duel.categoria} • ${dificuldade?.nome ?? duel.dificuldade} • ${String(duel.perguntas.length)} perguntas`,
		),
	];
	if (linhas.length > 0) parts.push(divider(), text(linhas.join("\n")));
	parts.push(
		divider(),
		text(
			`-# ${nomes.get(a) ?? a} +${String(xpGanhos.get(a) ?? 0)} XP • ${nomes.get(b) ?? b} +${String(xpGanhos.get(b) ?? 0)} XP • Veja o ranking com /apostar ranking`,
		),
	);
	if (duel.campeonatoId === null) {
		parts.push(
			row(
				button({
					id: customId(ECONOMY_ARENA_ID, "revanche", a, b, duel.categoria, duel.dificuldade),
					label: "Revanche",
					emoji: KV_EMOJIS.espada,
					style: ButtonStyle.Primary,
				}),
			),
		);
	}
	await registerChampionshipResult(client, guild, duel, vencedor);
	return panel(parts);
}

/** Avança a pergunta; no fim, desempata ou fecha o duelo. Devolve o painel seguinte. */
async function advanceDuel(client: TestifyClient, guild: Guild, duel: ArenaDuel): Promise<ContainerMessage> {
	duel.perguntaAtual += 1;
	duel.ultimaAtividade = Date.now();
	if (duel.perguntaAtual >= duel.perguntas.length) {
		const [a, b] = playersOf(duel);
		if ((duel.placar[a] ?? 0) === (duel.placar[b] ?? 0) && duel.perguntas.length < ARENA_MAX_QUESTIONS) {
			const extra = drawTiebreaker(duel);
			if (extra !== null) duel.perguntas.push(extra);
		}
	}
	if (duel.perguntaAtual >= duel.perguntas.length) return finishDuel(client, guild, duel, "concluido");
	scheduleQuestionTimeout(client, guild, duel);
	return questionPanel(duel, await namesOf(guild, playersOf(duel)));
}

function scheduleQuestionTimeout(client: TestifyClient, guild: Guild, duel: ArenaDuel): void {
	const perguntaIdx = duel.perguntaAtual;
	client.timers.after(`arena:${duel.id}`, ARENA_QUESTION_TIME_MS, async () => {
		if (!duels.has(duel.id) || duel.perguntaAtual !== perguntaIdx) return;
		const respostas = (duel.respostas[perguntaIdx] ??= {});
		for (const jogador of playersOf(duel)) {
			respostas[jogador] ??= { opcao: null, correta: false };
		}
		const proximo = await advanceDuel(client, guild, duel);
		if (duel.mensagemId === null) return;
		const channel = await client.channels.fetch(duel.canalId).catch(() => null);
		if (!channel?.isTextBased()) return;
		const message = await channel.messages.fetch(duel.mensagemId).catch(() => null);
		await message?.edit(proximo).catch((error: unknown) => {
			client.logger.warn(
				{ err: toError(error), guildId: guild.id },
				"[ARENA] Não deu para avançar a pergunta do duelo na mensagem.",
			);
		});
	});
}

/** Duelo parado além do limite (timer morto, mensagem apagada) é abandonado por quem não respondeu. */
async function sweepStaleDuel(client: TestifyClient, guild: Guild, duel: ArenaDuel): Promise<ContainerMessage | null> {
	if (duel.estado !== "em_andamento") return null;
	if (Date.now() - duel.ultimaAtividade <= ARENA_INACTIVITY_MAX_MS) return null;
	const respostas = duel.respostas[duel.perguntaAtual] ?? {};
	const abandonadores = playersOf(duel).filter((jogador) => respostas[jogador] === undefined);
	if (abandonadores.length === 0) return advanceDuel(client, guild, duel);
	return finishDuel(client, guild, duel, "abandonado", abandonadores);
}

// ---- Handler ----

export default defineButton({
	id: ECONOMY_ARENA_ID,

	async run(interaction, context) {
		const guild = interaction.guild;
		if (guild === null) return;
		const { client, action, args } = context;
		sweepExpiredDuels();

		if (action === "hub-desafiar" && interaction.isButton()) {
			await interaction.update(challengeSetupPanel(draftOf(guild.id, interaction.user.id)));
			return;
		}
		if (action === "hub-ranking" && interaction.isButton()) {
			await interaction.reply(await arenaRankingPanel(guild, 1));
			return;
		}
		if (action === "hub-camp" && interaction.isButton()) {
			const lista = await arenaChampionshipsPanel(guild);
			await interaction.reply({ ...lista, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
			return;
		}
		if (action === "hub-conquistas" && interaction.isButton()) {
			const conquistas = await arenaAchievementsPanel(guild, interaction.user.id, interaction.user.username);
			await interaction.reply({ ...conquistas, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
			return;
		}

		if (action === "sel-oponente" && interaction.isUserSelectMenu()) {
			const draft = draftOf(guild.id, interaction.user.id);
			draft.oponente = interaction.values[0] ?? null;
			await interaction.update(challengeSetupPanel(draft));
			return;
		}
		if ((action === "sel-categoria" || action === "sel-dificuldade") && interaction.isStringSelectMenu()) {
			const draft = draftOf(guild.id, interaction.user.id);
			const value = interaction.values[0] ?? "";
			if (action === "sel-categoria" && arenaCategory(value) !== null) draft.categoria = value as ArenaCategoryId;
			if (action === "sel-dificuldade" && arenaDifficulty(value) !== null)
				draft.dificuldade = value as ArenaDifficultyId;
			await interaction.update(challengeSetupPanel(draft));
			return;
		}

		if (action === "enviar-desafio" && interaction.isButton()) {
			const draft = draftOf(guild.id, interaction.user.id);
			if (draft.oponente === null) {
				await notice(interaction, "Escolha o adversário no menu acima antes de enviar.");
				return;
			}
			if (draft.oponente === interaction.user.id) {
				await notice(interaction, "Você não pode desafiar a si mesmo.");
				return;
			}
			const membro = await guild.members.fetch(draft.oponente).catch(() => null);
			if (membro === null) {
				await notice(interaction, "Esse usuário não está neste servidor.");
				return;
			}
			if (membro.user.bot) {
				await notice(interaction, "Não é possível desafiar um bot.");
				return;
			}
			const channel = interaction.channel;
			if (channel?.isSendable() !== true) {
				await notice(interaction, "Não foi possível enviar o desafio neste canal.");
				return;
			}
			const result = createArenaChallenge({
				guildId: guild.id,
				canalId: channel.id,
				desafiante: interaction.user.id,
				desafiado: draft.oponente,
				categoria: draft.categoria,
				dificuldade: draft.dificuldade,
			});
			if (!result.ok) {
				await notice(interaction, "Vocês já têm um duelo ativo. Conclua o duelo atual antes de desafiar novamente.");
				return;
			}
			const sent = await channel.send(arenaInvitePanel(result.duel, interaction.user.username, membro.user.username));
			result.duel.mensagemId = sent.id;
			drafts.delete(`${guild.id}:${interaction.user.id}`);
			await interaction.reply({
				content: `Desafio enviado para ${membro.user.username}!`,
				flags: MessageFlags.Ephemeral,
			});
			return;
		}

		if ((action === "aceitar" || action === "recusar") && interaction.isButton()) {
			const duel = duels.get(args[0] ?? "");
			if (duel?.estado !== "convite") {
				await notice(interaction, "Não foi possível responder ao desafio (ele já foi respondido ou expirou).");
				return;
			}
			if (interaction.user.id !== duel.desafiado) {
				await notice(interaction, "Esse desafio não é para você.");
				return;
			}
			if (action === "recusar") {
				duels.delete(duel.id);
				await interaction.update(
					panel([
						text(
							`# ${KV_EMOJIS.espada} Desafio recusado\n<@${duel.desafiado}> recusou o desafio de <@${duel.desafiante}>.`,
						),
					]),
				);
				return;
			}
			if (duel.expiraEm !== null && Date.now() > duel.expiraEm) {
				duels.delete(duel.id);
				await notice(interaction, "O convite expirou.");
				return;
			}
			duel.perguntas = drawArenaQuestions(duel.categoria, duel.dificuldade, ARENA_QUESTIONS_PER_DUEL);
			duel.estado = "em_andamento";
			duel.expiraEm = null;
			duel.ultimaAtividade = Date.now();
			duel.mensagemId = interaction.message.id;
			await interaction.update(questionPanel(duel, await namesOf(guild, playersOf(duel))));
			scheduleQuestionTimeout(client, guild, duel);
			return;
		}

		if (action === "resp" && interaction.isButton()) {
			const duel = duels.get(args[0] ?? "");
			const perguntaIdx = Number(args[1]);
			const opcaoIdx = Number(args[2]);
			if (duel?.estado !== "em_andamento" || perguntaIdx !== duel.perguntaAtual) {
				await notice(interaction, "Não foi possível registrar a resposta (a pergunta já passou ou o duelo acabou).");
				return;
			}
			if (!playersOf(duel).includes(interaction.user.id)) {
				await notice(interaction, "Você não está jogando este duelo.");
				return;
			}
			const respostas = (duel.respostas[perguntaIdx] ??= {});
			if (respostas[interaction.user.id] !== undefined) {
				await notice(interaction, "Você já respondeu a esta pergunta.");
				return;
			}
			const pergunta = duel.perguntas[perguntaIdx]!;
			const correta = opcaoIdx === pergunta.c;
			respostas[interaction.user.id] = { opcao: opcaoIdx, correta };
			if (correta) duel.placar[interaction.user.id] = (duel.placar[interaction.user.id] ?? 0) + 1;
			duel.ultimaAtividade = Date.now();
			await interaction.deferUpdate();
			await interaction
				.followUp({
					content: correta
						? `${KV_EMOJIS.sucesso} Você acertou!`
						: `${KV_EMOJIS.erro} Errado! A certa era: **${pergunta.o[pergunta.c] ?? ""}**`,
					flags: MessageFlags.Ephemeral,
				})
				.catch(() => null);
			if (!duels.has(duel.id) || duel.perguntaAtual !== perguntaIdx) return;
			const ambos = playersOf(duel).every((jogador) => respostas[jogador] !== undefined);
			if (!ambos) {
				await interaction.editReply(questionPanel(duel, await namesOf(guild, playersOf(duel))));
				return;
			}
			client.timers.stop(`arena:${duel.id}`);
			await interaction.editReply(await advanceDuel(client, guild, duel));
			return;
		}

		if (action === "revanche" && interaction.isButton()) {
			const [a = "", b = "", categoria = "geral", dificuldade = "medio"] = args;
			if (interaction.user.id !== a && interaction.user.id !== b) {
				await notice(interaction, "Só quem jogou pode pedir revanche.");
				return;
			}
			const outro = interaction.user.id === a ? b : a;
			const channel = interaction.channel;
			if (!channel?.isTextBased()) {
				await notice(interaction, "Não foi possível enviar o desafio neste canal.");
				return;
			}
			const result = createArenaChallenge({
				guildId: guild.id,
				canalId: channel.id,
				desafiante: interaction.user.id,
				desafiado: outro,
				categoria: arenaCategory(categoria)?.id ?? "geral",
				dificuldade: arenaDifficulty(dificuldade)?.id ?? "medio",
			});
			if (!result.ok) {
				await notice(interaction, "Vocês já têm um duelo ativo. Conclua o duelo atual antes da revanche.");
				return;
			}
			const outroNome = await nameOf(guild, outro);
			await interaction.reply(arenaInvitePanel(result.duel, interaction.user.username, outroNome));
			const sent = await interaction.fetchReply().catch(() => null);
			if (sent !== null) result.duel.mensagemId = sent.id;
			return;
		}

		if ((action === "rank-pag" || action === "rank-atualizar") && interaction.isButton()) {
			await interaction.deferUpdate();
			await interaction.editReply(await arenaRankingPanel(guild, Number(args[0] ?? "1") || 1));
			return;
		}

		if (action === "camp-criar" && interaction.isButton()) {
			await interaction.showModal(
				modalForm({
					id: ECONOMY_ARENA_ID,
					action: "camp-modal",
					title: "Criar campeonato",
					fields: [
						{ id: "nome", label: "Nome do campeonato", maxLength: 40 },
						{ id: "max", label: "Máx. de participantes (4, 8 ou 16)", placeholder: "8", maxLength: 2 },
					],
				}),
			);
			return;
		}

		if (action === "camp-modal" && interaction.isModalSubmit()) {
			const nome = formValue(interaction, "nome").trim();
			const max = Number(formValue(interaction, "max"));
			if (nome.length < 3 || nome.length > 40) {
				await notice(interaction, "O nome precisa ter entre 3 e 40 caracteres.");
				return;
			}
			if (!(ARENA_CHAMPIONSHIP_SIZES as readonly number[]).includes(max)) {
				await notice(interaction, "O máximo de participantes precisa ser 4, 8 ou 16.");
				return;
			}
			const camp = await createArenaChampionship(guild.id, {
				nome,
				maxParticipantes: max,
				criadorId: interaction.user.id,
				canalId: interaction.channelId ?? "",
			});
			await interaction.reply(await championshipPanel(guild, camp));
			const sent = await interaction.fetchReply().catch(() => null);
			if (sent !== null) {
				camp.mensagemId = sent.id;
				await saveArenaChampionship(guild.id, camp);
			}
			return;
		}

		if (action === "camp-abrir" && interaction.isButton()) {
			const camp = await getArenaChampionship(guild.id, args[0] ?? "");
			if (camp === null) {
				await notice(interaction, "Esse campeonato não existe mais.");
				return;
			}
			const detalhe = await championshipPanel(guild, camp);
			await interaction.reply({ ...detalhe, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
			return;
		}

		if (action === "camp-inscrever" && interaction.isButton()) {
			const campId = args[0] ?? "";
			const joined = await joinArenaChampionship(guild.id, campId, interaction.user.id);
			if (joined === null) {
				const camp = await getArenaChampionship(guild.id, campId);
				await notice(
					interaction,
					camp === null
						? "Esse campeonato não existe mais."
						: camp.participantes.includes(interaction.user.id)
							? "Você já está inscrito neste campeonato."
							: camp.participantes.length >= camp.maxParticipantes
								? "Esse campeonato já lotou."
								: "Não foi possível concluir a inscrição (as inscrições já fecharam).",
				);
				return;
			}
			if (joined.participantes.length >= joined.maxParticipantes) {
				startChampionship(joined);
				const saved = await saveArenaChampionship(guild.id, joined);
				await interaction.update(await championshipPanel(guild, saved));
				await interaction
					.followUp({
						content:
							`${KV_EMOJIS.coroa} O campeonato **${saved.nome}** lotou e começou! ` +
							`${saved.rodadas[0]?.nome ?? ""} definida — escolham a partida no menu e joguem!`,
					})
					.catch(() => null);
				return;
			}
			await interaction.update(await championshipPanel(guild, joined));
			return;
		}

		if (action === "camp-iniciar" && interaction.isButton()) {
			const camp = await getArenaChampionship(guild.id, args[0] ?? "");
			if (camp?.estado !== "inscricao") {
				await notice(interaction, "Não foi possível iniciar o campeonato.");
				return;
			}
			if (camp.criadorId !== interaction.user.id) {
				await notice(interaction, "Só quem criou o campeonato pode iniciar.");
				return;
			}
			if (camp.participantes.length < ARENA_CHAMPIONSHIP_MIN) {
				await notice(
					interaction,
					`Faltam inscritos: precisa de no mínimo ${String(ARENA_CHAMPIONSHIP_MIN)} (agora: ${String(camp.participantes.length)}).`,
				);
				return;
			}
			startChampionship(camp);
			const saved = await saveArenaChampionship(guild.id, camp);
			await interaction.update(await championshipPanel(guild, saved));
			return;
		}

		if (action === "sel-partida" && interaction.isStringSelectMenu()) {
			selectedMatches.set(`${guild.id}:${interaction.user.id}`, {
				campeonatoId: args[0] ?? "",
				confrontoId: interaction.values[0] ?? "",
			});
			await interaction.deferUpdate();
			return;
		}

		if (action === "camp-jogar" && interaction.isButton()) {
			const campId = args[0] ?? "";
			const camp = await getArenaChampionship(guild.id, campId);
			if (camp?.estado !== "em_andamento") {
				await notice(interaction, "Não foi possível iniciar a partida.");
				return;
			}
			const rodada = camp.rodadas[camp.rodadaAtual];
			const selecao = selectedMatches.get(`${guild.id}:${interaction.user.id}`);
			const confronto =
				selecao?.campeonatoId === campId
					? rodada?.confrontos.find((match) => match.id === selecao.confrontoId)
					: undefined;
			if (confronto === undefined) {
				await notice(interaction, "Escolha a partida no menu acima antes de iniciar.");
				return;
			}
			if (confronto.a !== interaction.user.id && confronto.b !== interaction.user.id) {
				await notice(interaction, "Só os dois jogadores dessa partida podem iniciá-la.");
				return;
			}
			if (confronto.estado === "finalizado" || (confronto.dueloId !== null && duels.has(confronto.dueloId))) {
				await notice(interaction, "Essa partida já começou.");
				return;
			}
			const categoria = ARENA_CATEGORIES[Math.floor(Math.random() * ARENA_CATEGORIES.length)]!;
			const agora = Date.now();
			const duel: ArenaDuel = {
				id: newId("d"),
				guildId: guild.id,
				canalId: interaction.channelId,
				mensagemId: null,
				desafiante: confronto.a,
				desafiado: confronto.b,
				categoria: categoria.id,
				dificuldade: "medio",
				estado: "em_andamento",
				perguntas: drawArenaQuestions(categoria.id, "medio", ARENA_QUESTIONS_PER_DUEL),
				perguntaAtual: 0,
				placar: { [confronto.a]: 0, [confronto.b]: 0 },
				respostas: {},
				campeonatoId: campId,
				confrontoId: confronto.id,
				criadoEm: agora,
				expiraEm: null,
				ultimaAtividade: agora,
			};
			duels.set(duel.id, duel);
			confronto.estado = "em_andamento";
			confronto.dueloId = duel.id;
			const saved = await saveArenaChampionship(guild.id, camp);
			selectedMatches.delete(`${guild.id}:${interaction.user.id}`);
			await interaction.reply(questionPanel(duel, await namesOf(guild, playersOf(duel))));
			const sent = await interaction.fetchReply().catch(() => null);
			if (sent !== null) duel.mensagemId = sent.id;
			scheduleQuestionTimeout(client, guild, duel);
			await refreshChampionshipMessage(client, guild, saved);
			return;
		}

		// Interação antiga de um duelo parado: fecha como abandono em vez de deixar o botão morto.
		const stale = duels.get(args[0] ?? "");
		if (stale !== undefined && interaction.isButton()) {
			const resultado = await sweepStaleDuel(client, guild, stale);
			if (resultado !== null) await interaction.update(resultado);
		}
	},
});
