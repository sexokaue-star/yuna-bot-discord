import { ButtonStyle } from "discord.js";
import { customId } from "@core/button";
import { CASINO_SETTINGS_ID } from "@lib/casino/casino.constants";
import {
	CASINO_GAME_EMOJI,
	CASINO_GAME_LABELS,
	CASINO_GAMES,
	CASINO_LIMITS,
	limitsLine,
} from "@lib/casino/casinoSettings.util";
import { COINFLIP_RETURN, DICE_RETURNS } from "@lib/casino/chance.util";
import { HILO_EDGE } from "@lib/casino/hilo.util";
import { slotsReturnToPlayer } from "@lib/casino/slots.util";
import { button, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, text } from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { formatNumber } from "@lib/format/format.util";
import { type CasinoGame, type CasinoSettings } from "@testify/shared";

/** The casino's switch, its games and its limits, applied the moment each control is used. */

export function casinoSettingsPanel(settings: CasinoSettings, userId: string, note?: string): ContainerMessage {
	const parts: ContainerPart[] = [text("## 🎰 Configurações do cassino")];
	if (note !== undefined) parts.push(text(`-# ${note}`));

	parts.push(
		text(
			settings.enabled
				? "**Aberto.** Quem tiver conta na economia pode jogar com a carteira aqui."
				: "**Fechado.** Todos os jogos do cassino ficam bloqueados aqui até abrir de novo. Mãos já distribuídas ainda podem terminar.",
		),
		row(
			button({
				id: customId(CASINO_SETTINGS_ID, settings.enabled ? "close" : "open", userId),
				label: settings.enabled ? "Fechar o cassino" : "Abrir o cassino",
				emoji: settings.enabled ? "🚫" : "✅",
				style: settings.enabled ? ButtonStyle.Danger : ButtonStyle.Success,
			}),
		),
		divider(),
		text("### 🎲 Jogos\nAperte um jogo para ligar ou desligar."),
	);

	const gameButton = (game: CasinoGame): ReturnType<typeof button> =>
		button({
			id: customId(CASINO_SETTINGS_ID, "game", game, userId),
			label: CASINO_GAME_LABELS[game],
			emoji: settings.games[game] ? CASINO_GAME_EMOJI[game] : "🚫",
			style: settings.games[game] ? ButtonStyle.Success : ButtonStyle.Secondary,
			disabled: !settings.enabled,
		});

	parts.push(
		row(...CASINO_GAMES.slice(0, 3).map(gameButton)),
		row(...CASINO_GAMES.slice(3).map(gameButton)),
		divider(),
		text(`### 💰 Limites de aposta\n${limitsLine(settings)}`),
		row(
			button({
				id: customId(CASINO_SETTINGS_ID, "limits", userId),
				label: "Alterar os limites",
				emoji: "✏️",
				style: ButtonStyle.Secondary,
			}),
		),
	);

	return containerMessage(container({ category: "casino", parts }));
}

/** Reads the limits form: a blank largest bet means no ceiling. */
export function parseLimits(
	min: string,
	max: string,
): { ok: true; minBet: number; maxBet: number | null } | { ok: false; reason: string } {
	const whole = (raw: string): number | null => {
		const value = Number(raw.trim().replace(/[,_\s]/g, ""));
		return Number.isInteger(value) && value >= CASINO_LIMITS.minBet && value <= CASINO_LIMITS.maxBet ? value : null;
	};
	const range = `um número inteiro de ${formatNumber(CASINO_LIMITS.minBet)} a ${formatNumber(CASINO_LIMITS.maxBet)}`;

	const minBet = whole(min);
	if (minBet === null) return { ok: false, reason: `A menor aposta precisa ser ${range}.` };

	if (max.trim() === "") return { ok: true, minBet, maxBet: null };

	const maxBet = whole(max);
	if (maxBet === null)
		return { ok: false, reason: `A maior aposta precisa ser ${range}, ou ficar em branco para não ter limite.` };

	return { ok: true, minBet, maxBet };
}

const percent = (fraction: number): string => `${(fraction * 100).toFixed(1).replace(".", ",")}%`;

/** What each game pays and keeps, so a player can see the odds before sitting down. */
export function casinoLobby(settings: CasinoSettings): ContainerMessage {
	const lines: Record<CasinoGame, string> = {
		roulette:
			"Um zero só. Número paga 35 para 1, dúzia ou coluna 2 para 1, e vermelho, preto, ímpar, par, baixo e alto pagam o dobro.",
		blackjack: "O dealer para em todo 17. Um natural paga 3 para 2, e dá para dobrar nas duas primeiras cartas.",
		slots: `Três rolos. Três diamantes pagam 500×, e a máquina devolve ${percent(slotsReturnToPlayer())} ao longo do tempo.`,
		hilo: `Diga se a próxima carta é maior ou menor. Cada acerto paga suas chances menos ${percent(1 - HILO_EDGE)}; saque quando quiser.`,
		coinflip: `Escolha um lado. Acertar paga ${String(COINFLIP_RETURN).replace(".", ",")}× a sua aposta.`,
		dice: `Dois dados. Abaixo ou acima de 7 paga ${DICE_RETURNS.under}×, exatamente 7 paga ${DICE_RETURNS.seven}×.`,
	};

	const parts: ContainerPart[] = [
		text("## 🎰 O cassino"),
		text(
			settings.enabled
				? "Toda aposta sai direto da sua carteira, e todo prêmio volta direto para ela."
				: "**O cassino está fechado neste servidor.**",
		),
		divider(),
		...CASINO_GAMES.map((game) =>
			text(
				`**${CASINO_GAME_EMOJI[game]} ${CASINO_GAME_LABELS[game]}**${settings.games[game] ? "" : " · desativado aqui"}\n${lines[game]}`,
			),
		),
		divider(),
		text(limitsLine(settings)),
	];

	return containerMessage(container({ category: "casino", parts }));
}
