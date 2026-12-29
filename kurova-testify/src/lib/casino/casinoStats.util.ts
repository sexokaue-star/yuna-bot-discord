import { type EmbedBuilder } from "discord.js";
import { type CasinoStandout, type CasinoStatsReport } from "@database/repositories/casinoStatsRepository";
import { CASINO_GAME_EMOJI, CASINO_GAME_LABELS } from "@lib/casino/casinoSettings.util";
import { embed } from "@lib/discord/embeds.util";
import { discordTime, escapeMarkdown, formatNumber } from "@lib/format/format.util";
import { CASINO_GAMES, type CasinoGame } from "@testify/shared";

/** The `/casino stats` card: a server's whole casino, or one game in it, with the reader's own record. */

interface Sums {
	plays: number;
	wagered: number;
	returned: number;
	wins: number;
	losses: number;
	pushes: number;
}

/** One decimal place, and never a division by nothing. */
export function percentOf(part: number, whole: number): string {
	return whole === 0 ? "0%" : `${(Math.round((part / whole) * 1_000) / 10).toLocaleString("pt-BR")}%`;
}

function signed(amount: number): string {
	return amount >= 0 ? `+${formatNumber(amount)}` : `−${formatNumber(-amount)}`;
}

/** What the house kept, or how far ahead the players are when it kept nothing. */
function houseLine(sums: Pick<Sums, "wagered" | "returned">): string {
	const take = sums.wagered - sums.returned;
	if (take >= 0) return `**${formatNumber(take)}** · ${percentOf(take, sums.wagered)} de todas as apostas`;
	return `**${signed(take)}** · os jogadores estão na frente`;
}

function winRate(sums: Sums): string {
	return (
		`**${percentOf(sums.wins, sums.plays)}**\n` +
		`-# ${formatNumber(sums.wins)} vitórias · ${formatNumber(sums.pushes)} empates · ${formatNumber(sums.losses)} derrotas`
	);
}

function gameName(game: CasinoGame): string {
	return `${CASINO_GAME_EMOJI[game]} ${CASINO_GAME_LABELS[game]}`;
}

function standoutLine(
	standout: CasinoStandout | null,
	nameOf: (userId: string) => string,
	show: (amount: number) => string,
	nameGame: boolean,
): string {
	if (standout === null) return "*Ninguém ainda*";
	const where = nameGame && standout.game !== undefined ? ` em ${CASINO_GAME_LABELS[standout.game]}` : "";
	return `${show(standout.amount)} de ${nameOf(standout.userId)}${where}`;
}

function gameRow(row: CasinoStatsReport["byGame"][number]): string {
	return (
		`${gameName(row.game)} · **${formatNumber(row.plays)}** ${row.plays === 1 ? "partida" : "partidas"} · ` +
		`${formatNumber(row.wagered)} apostados · casa ${signed(row.wagered - row.returned)} · ${percentOf(row.wins, row.plays)} de vitórias`
	);
}

function mineLine(mine: CasinoStatsReport["mine"]): string {
	if (mine === null) return "Você ainda não jogou aqui.";
	return (
		`**${formatNumber(mine.plays)}** ${mine.plays === 1 ? "partida" : "partidas"} · ${formatNumber(mine.wagered)} apostados · ` +
		`**${signed(mine.returned - mine.wagered)}** no total · ${percentOf(mine.wins, mine.plays)} de vitórias`
	);
}

export function casinoStatsEmbed(
	report: CasinoStatsReport,
	options: { game: CasinoGame | null; guildName: string; nameOf: (userId: string) => string },
): EmbedBuilder {
	const { game, nameOf } = options;
	const title = game === null ? "🎰 Estatísticas do cassino" : `Estatísticas de ${gameName(game)}`;
	const { totals } = report;

	if (totals.plays === 0) {
		const what = game === null ? "no cassino" : CASINO_GAME_LABELS[game];
		return embed({
			category: "casino",
			title,
			description: `Ninguém jogou ${what} em **${escapeMarkdown(options.guildName)}** ainda. Todo jogo daqui para frente conta aqui.`,
		});
	}

	const fields = [
		{
			name: "🎲 Partidas jogadas",
			value: `**${formatNumber(totals.plays)}**\n-# por ${formatNumber(totals.players)} ${totals.players === 1 ? "jogador" : "jogadores"}`,
			inline: true,
		},
		{ name: "💰 Apostado", value: `**${formatNumber(totals.wagered)}**`, inline: true },
		{ name: "🏦 Pago", value: `**${formatNumber(totals.returned)}**`, inline: true },
		{ name: "🏠 Parte da casa", value: houseLine(totals), inline: true },
		{ name: "📈 Taxa de vitória", value: winRate(totals), inline: true },
		{
			name: "🔁 Devolvido",
			value: `**${percentOf(totals.returned, totals.wagered)}** de cada moeda apostada`,
			inline: true,
		},
		{
			name: "🏆 Maior prêmio",
			value: standoutLine(report.biggestWin, nameOf, (amount) => `**${formatNumber(amount)}**`, game === null),
			inline: true,
		},
		{
			name: "💎 Maior aposta",
			value: standoutLine(report.biggestBet, nameOf, (amount) => `**${formatNumber(amount)}**`, game === null),
			inline: true,
		},
		{ name: "​", value: "​", inline: true },
		{
			name: "🍀 Mais no lucro",
			value: standoutLine(report.topWinner, nameOf, (amount) => `**${signed(amount)}**`, false),
			inline: true,
		},
		{
			name: "💸 Mais no prejuízo",
			value: standoutLine(report.topLoser, nameOf, (amount) => `**${signed(amount)}**`, false),
			inline: true,
		},
		{ name: "​", value: "​", inline: true },
	];

	if (game === null) {
		const played = new Set(report.byGame.map((row) => row.game));
		const unplayed = CASINO_GAMES.filter((each) => !played.has(each)).map((each) => CASINO_GAME_LABELS[each]);
		fields.push({
			name: "🎮 Por jogo",
			value:
				report.byGame.map(gameRow).join("\n") +
				(unplayed.length === 0 ? "" : `\n-# Ainda não jogados: ${unplayed.join(", ")}`),
			inline: false,
		});
	}
	fields.push({ name: "🙋 Seu histórico", value: mineLine(report.mine), inline: false });

	const since = totals.since === null ? "" : ` desde ${discordTime(totals.since.getTime(), "D")}`;
	return embed({
		category: "casino",
		title,
		description: `Tudo que foi jogado ${game === null ? "no cassino" : "na mesa"} de **${escapeMarkdown(options.guildName)}**${since}.`,
		fields,
	});
}
