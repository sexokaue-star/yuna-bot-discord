import { AttachmentBuilder, ButtonStyle } from "discord.js";
import { SECOND_MS } from "@config/constants";
import { customId } from "@core/button";
import { type BoardChip, rouletteBoard } from "@lib/canvas/rouletteTable.util";
import { ROULETTE_ID, ROULETTE_ROUND, SEAT_COLOURS } from "@lib/casino/casino.constants";
import { type RouletteBet } from "@lib/casino/casino.types";
import { CASINO_GAME_EMOJI } from "@lib/casino/casinoSettings.util";
import { betWins, pocketColour, ROULETTE_SPOTS, rouletteReturn, spotKey } from "@lib/casino/roulette.util";
import {
	type PlayerResult,
	type RoundPlayer,
	roundResults,
	type RoundView,
	staked,
} from "@lib/casino/rouletteRound.util";
import { button, row } from "@lib/discord/components.util";
import { container, containerMessage, gallery, text } from "@lib/discord/containers.util";
import { type ContainerMessageWithFiles, type ContainerPart } from "@lib/discord/discord.types";
import { discordTime, escapeMarkdown, formatNumber } from "@lib/format/format.util";

/** Every message a shared roulette round shows, from the open table to the settled result. */

function roundChips(view: RoundView): BoardChip[] {
	return view.players.flatMap((player) => player.bets.map((placed) => ({ ...placed, seat: player.seat })));
}

function seatEmoji(seat: number): string {
	return SEAT_COLOURS[seat % SEAT_COLOURS.length]!.emoji;
}

function betName(bet: RouletteBet): string {
	switch (bet.kind) {
		case "number":
			return String(bet.number ?? 0);
		case "red":
			return "Vermelho";
		case "black":
			return "Preto";
		case "odd":
			return "Ímpar";
		case "even":
			return "Par";
		case "low":
			return "1–18";
		case "high":
			return "19–36";
		case "dozen1":
			return "1ª dúzia";
		case "dozen2":
			return "2ª dúzia";
		case "dozen3":
			return "3ª dúzia";
		case "column1":
			return "Coluna 1";
		case "column2":
			return "Coluna 2";
		case "column3":
			return "Coluna 3";
	}
}

function playerLine(player: RoundPlayer): string {
	const spots = player.bets.map((placed) => betName(placed.bet)).join(", ");
	return (
		`${seatEmoji(player.seat)} **${escapeMarkdown(player.name)}** · ${String(player.bets.length)}/${String(ROULETTE_ROUND.maxBets)} ` +
		`apostas · **${formatNumber(staked(player))}** — ${spots}`
	);
}

/** What the lists of players may fill of the 4,000 characters Discord gives all of a message's text together. */
const LIST_TEXT = 3_000;

/** Joins lines up to `limit`, naming how many were left off rather than failing the message. */
function fitted(lines: string[], gap: string, limit: number): string {
	let body = "";
	for (const [index, line] of lines.entries()) {
		if (body.length + gap.length + line.length > limit - 40) {
			return `${body}\n-# …e mais ${String(lines.length - index)}`;
		}
		body += `${index === 0 ? "" : gap}${line}`;
	}
	return body;
}

function playersText(view: RoundView): string {
	const betting = view.players.filter((player) => player.bets.length > 0);
	if (betting.length === 0) return "*Nenhuma aposta ainda. Seja o primeiro a colocar uma ficha.*";
	return fitted(betting.map(playerLine), "\n", LIST_TEXT);
}

/** Says who may bet, so a reader knows whether the buttons are for them. */
function accessLine(view: RoundView): string {
	if (!view.private) return "🌐 **Mesa pública** · qualquer pessoa no canal pode entrar";
	const host = view.hostName === "" ? "de quem abriu" : `**${escapeMarkdown(view.hostName)}**`;
	return `🔒 **Mesa privada** · só ${host} pode apostar`;
}

function tableTotal(view: RoundView): number {
	return view.players.reduce((sum, player) => sum + staked(player), 0);
}

type BetRow = readonly { bet: RouletteBet; style: ButtonStyle }[];

const BET_ROWS: readonly [outside: BetRow, bands: BetRow, columns: BetRow] = [
	[
		{ bet: { kind: "red" }, style: ButtonStyle.Danger },
		{ bet: { kind: "black" }, style: ButtonStyle.Secondary },
		{ bet: { kind: "odd" }, style: ButtonStyle.Primary },
		{ bet: { kind: "even" }, style: ButtonStyle.Primary },
	],
	[
		{ bet: { kind: "low" }, style: ButtonStyle.Primary },
		{ bet: { kind: "high" }, style: ButtonStyle.Primary },
		{ bet: { kind: "dozen1" }, style: ButtonStyle.Secondary },
		{ bet: { kind: "dozen2" }, style: ButtonStyle.Secondary },
		{ bet: { kind: "dozen3" }, style: ButtonStyle.Secondary },
	],
	[
		{ bet: { kind: "column1" }, style: ButtonStyle.Secondary },
		{ bet: { kind: "column2" }, style: ButtonStyle.Secondary },
		{ bet: { kind: "column3" }, style: ButtonStyle.Secondary },
	],
];

/** What a player hears after choosing a chip, so they know what their wallet covers before they bet. */
export function chipChosenLine(chip: number, wallet: number): string {
	const chips = Math.floor(wallet / chip);
	return (
		`Suas fichas agora valem **${formatNumber(chip)}** cada nessa rodada. ` +
		`Você tem **${formatNumber(wallet)}** na carteira, o bastante para **${formatNumber(chips)}** ` +
		`${chips === 1 ? "ficha" : "fichas"}.`
	);
}

function betButton(roundId: string, bet: RouletteBet, style: ButtonStyle) {
	return button({ id: customId(ROULETTE_ID, "bet", roundId, spotKey(bet)), label: betName(bet), style });
}

const POCKET_EMOJI = { red: "🔴", black: "⚫", green: "🟢" } as const;

/** The last spins in words, for the reader who cannot see the strip drawn on the table. */
function historyLine(history: readonly number[]): string | null {
	if (history.length === 0) return null;
	const spins = history.map((pocket) => `${POCKET_EMOJI[pocketColour(pocket)]} **${String(pocket)}**`);
	return `-# Últimos giros, do mais novo para o mais antigo: ${spins.join(" · ")}`;
}

function historyParts(view: RoundView): ContainerPart[] {
	const line = historyLine(view.history);
	return line === null ? [] : [text(line)];
}

function boardFile(view: RoundView, pocket?: number): AttachmentBuilder {
	const image = rouletteBoard({
		chips: roundChips(view),
		history: view.history,
		...(pocket === undefined ? {} : { pocket }),
	});
	return new AttachmentBuilder(image, { name: "roulette-table.png" });
}

function finish(parts: ContainerPart[], files: AttachmentBuilder[]): ContainerMessageWithFiles {
	// An empty list drops the pictures the message carried before, so an edit never keeps a stale one.
	return { ...containerMessage(container({ category: "casino", parts })), files, attachments: [] };
}

/** The open table: a countdown the reader's own client keeps live, the board with every chip, and a button per bet. */
export function roundBettingMessage(view: RoundView): ContainerMessageWithFiles {
	const [outside, bands, columns] = BET_ROWS;
	const total = tableTotal(view);

	const parts: ContainerPart[] = [
		text(`## ${CASINO_GAME_EMOJI.roulette} Façam suas apostas!\n${accessLine(view)}`),
		text(
			(view.closesAt === null
				? `Esperando a primeira aposta. A roleta gira ${String(ROULETTE_ROUND.bettingMs / SECOND_MS)} segundos depois dela entrar.`
				: `A roleta gira ${discordTime(view.closesAt, "R")}. **${formatNumber(total)}** na mesa.`) +
				(view.private ? " Quem abriu a mesa pode apertar **Girar agora** depois de colocar uma ficha." : ""),
		),
		gallery("attachment://roulette-table.png", "A mesa de roleta, com todas as fichas colocadas até agora."),
		...historyParts(view),
		text(playersText(view)),
		row(
			...outside.map((choice) => betButton(view.id, choice.bet, choice.style)),
			button({ id: customId(ROULETTE_ID, "num", view.id), label: "Número…", emoji: "🎯", style: ButtonStyle.Success }),
		),
		row(...bands.map((choice) => betButton(view.id, choice.bet, choice.style))),
		row(
			...columns.map((choice) => betButton(view.id, choice.bet, choice.style)),
			button({
				id: customId(ROULETTE_ID, "chip", view.id),
				label: "Outras…",
				emoji: "🪙",
				style: ButtonStyle.Secondary,
			}),
			button({ id: customId(ROULETTE_ID, "clear", view.id), label: "Limpar as minhas", style: ButtonStyle.Danger }),
		),
		row(
			...ROULETTE_ROUND.chips.map((amount) =>
				button({
					id: customId(ROULETTE_ID, "chipto", view.id, String(amount)),
					label: formatNumber(amount),
					emoji: "🪙",
					style: ButtonStyle.Secondary,
				}),
			),
		),
		...(view.private
			? [
					row(
						button({
							id: customId(ROULETTE_ID, "spin", view.id),
							label: "Girar agora",
							emoji: CASINO_GAME_EMOJI.roulette,
							style: ButtonStyle.Success,
							disabled: roundChips(view).length === 0,
						}),
					),
				]
			: []),
		text(
			`-# Cada toque coloca uma ficha, de **${formatNumber(view.chip)}** a menos que você escolha outro valor nos botões 🪙, ` +
				`e o valor sai da sua carteira na hora. Até ${String(ROULETTE_ROUND.maxBets)} apostas por pessoa. ` +
				"Número paga 35 para 1, dúzia ou coluna 2 para 1, e o resto paga o dobro.",
		),
	];

	return finish(parts, [boardFile(view)]);
}

/** No more bets: the wheel turning over the table as it stood when betting closed. */
export function roundSpinningMessage(view: RoundView, gif: Buffer): ContainerMessageWithFiles {
	const parts: ContainerPart[] = [
		text(`## ${CASINO_GAME_EMOJI.roulette} Apostas encerradas!\n${accessLine(view)}`),
		gallery("attachment://roulette.gif", "A roleta girando."),
		gallery("attachment://roulette-table.png", "A mesa quando as apostas fecharam."),
		...historyParts(view),
		text(playersText(view)),
		text("-# A bolinha está rolando…"),
	];

	return finish(parts, [new AttachmentBuilder(gif, { name: "roulette.gif" }), boardFile(view)]);
}

/** Every outside bet a pocket pays, so the headline says what won as well as the number. */
function winningSpots(pocket: number): string[] {
	return ROULETTE_SPOTS.filter((spot) => spot.kind !== "number" && betWins(spot, pocket)).map(betName);
}

/** One line per spot a player covered, chips on the same spot added together. */
function betLines(player: RoundPlayer, pocket: number): string[] {
	const spots = new Map<string, { bet: RouletteBet; amount: number }>();
	for (const placed of player.bets) {
		const key = spotKey(placed.bet);
		const found = spots.get(key);
		spots.set(key, { bet: placed.bet, amount: (found?.amount ?? 0) + placed.amount });
	}

	return [...spots.values()].map(({ bet, amount }) => {
		const pays = rouletteReturn(bet.kind);
		const spot = `**${betName(bet)}** (${String(pays - 1)} para 1)`;
		return betWins(bet, pocket)
			? `> ✅ ${spot} · ${formatNumber(amount)} → **${formatNumber(amount * pays)}**`
			: `> ❌ ${spot} · ${formatNumber(amount)} perdidos`;
	});
}

function profitOf(result: PlayerResult): number {
	return result.returned - result.staked;
}

/** What happened to a player's money first, then how they bet it. */
function playerBlock(result: PlayerResult, pocket: number): string {
	const { player } = result;
	const name = `${seatEmoji(player.seat)} **${escapeMarkdown(player.name)}**`;
	const profit = profitOf(result);
	const headline =
		profit > 0
			? `${name} ganhou **${formatNumber(profit)}** 🎉`
			: profit < 0
				? `${name} perdeu **${formatNumber(-profit)}**`
				: `${name} ficou no zero a zero`;
	const spots = new Set(player.bets.map((placed) => spotKey(placed.bet))).size;
	const collected = result.returned === 0 ? "nada voltou" : `**${formatNumber(result.returned)}** voltaram`;

	return [
		headline,
		`-# Apostou ${formatNumber(result.staked)} em ${String(spots)} ${spots === 1 ? "casa" : "casas"} · ${collected}`,
		...betLines(player, pocket),
	].join("\n");
}

/** Grouped by where each player finished overall, biggest win and biggest loss first. */
function resultsText(view: RoundView, pocket: number): string[] {
	const results = roundResults(view, pocket);
	const winners = results.filter((result) => profitOf(result) > 0).sort((a, b) => profitOf(b) - profitOf(a));
	const even = results.filter((result) => profitOf(result) === 0);
	const losers = results.filter((result) => profitOf(result) < 0).sort((a, b) => profitOf(a) - profitOf(b));
	const share = LIST_TEXT / [winners, even, losers].filter((list) => list.length > 0).length;
	const section = (heading: string, list: PlayerResult[]): string =>
		`${heading}\n${fitted(
			list.map((result) => playerBlock(result, pocket)),
			"\n\n",
			share,
		)}`;

	const parts: string[] = [
		winners.length > 0
			? section("### 🏆 Ganhadores", winners)
			: "### 🏆 Ganhadores\n*Ninguém saiu na frente dessa vez. A casa leva a mesa.*",
	];
	if (even.length > 0) parts.push(section("### 🤝 No zero a zero", even));
	if (losers.length > 0) parts.push(section("### 💸 Perdedores", losers));

	const paid = results.reduce((sum, result) => sum + result.returned, 0);
	const players = results.length === 1 ? "1 jogador" : `${String(results.length)} jogadores`;
	parts.push(
		`-# ${accessLine(view)} · ${players} · ${formatNumber(tableTotal(view))} na mesa · ` +
			`${formatNumber(paid)} pagos. Os prêmios já estão na sua carteira.`,
	);
	return parts;
}

/** A private table's New round stays private and stays with its host; a public one is open to whoever presses. */
function playAgainRow(view: Pick<RoundView, "chip" | "private" | "hostId">): ContainerPart {
	return row(
		button({
			id: view.private
				? customId(ROULETTE_ID, "again", String(view.chip), "private", view.hostId)
				: customId(ROULETTE_ID, "again", String(view.chip), "public"),
			label: `Nova rodada · ficha de ${formatNumber(view.chip)}`,
			emoji: CASINO_GAME_EMOJI.roulette,
			style: ButtonStyle.Primary,
		}),
	);
}

/** Where the ball landed, the table with its winners picked out, what each player got, and a new round. */
export function roundSettledMessage(view: RoundView, still: Buffer | null): ContainerMessageWithFiles {
	const { pocket } = view;
	if (pocket === null || roundChips(view).length === 0) {
		return finish(
			[
				text(`## ${CASINO_GAME_EMOJI.roulette} Roleta\n${accessLine(view)}`),
				text("Ninguém apostou antes da hora de girar, então a roleta não girou."),
				playAgainRow(view),
			],
			[],
		);
	}

	const files = [boardFile(view, pocket)];
	const also = winningSpots(pocket);
	const parts: ContainerPart[] = [
		text(
			`# 🎯 ${String(pocket)} ${pocketColour(pocket)}` +
				(also.length === 0 ? "\n-# Zero: só paga quem tiver ficha no 0." : `\n-# Também pagou: ${also.join(" · ")}`),
		),
	];
	if (still !== null) {
		files.unshift(new AttachmentBuilder(still, { name: "roulette.png" }));
		parts.push(gallery("attachment://roulette.png", `A bolinha caiu no ${String(pocket)}.`));
	}
	parts.push(
		gallery("attachment://roulette-table.png", "A mesa, com as fichas vencedoras cercadas de dourado."),
		...historyParts(view),
		...resultsText(view, pocket).map((block) => text(block)),
		playAgainRow(view),
	);

	return finish(parts, files);
}
