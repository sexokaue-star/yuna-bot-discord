import { ButtonStyle } from "discord.js";
import { customId } from "@core/button";
import { option, row, select } from "@lib/discord/components.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { TUNING_PANEL_ID } from "@lib/economy/economy.constants";
import { formatDurationLong, formatNumber } from "@lib/format/format.util";
import { settingsScreen } from "@lib/settings/settingsScreen.util";
import { type ServerTuning, TUNING_RATES, XP_COOLDOWN_SECONDS } from "@testify/shared";

function rateSelect(action: string, current: number, ownerId: string, describe: (rate: number) => string) {
	return row(
		select({
			id: customId(TUNING_PANEL_ID, action, ownerId),
			options: TUNING_RATES.map((rate) =>
				option({ label: describe(rate), value: String(rate), selected: rate === current }),
			),
		}),
	);
}

/** `/economy settings`: pay, starting money, robbing and the XP rate, each applied on the press. */
export function tuningPanel(tuning: ServerTuning, ownerId: string, note?: string): ContainerMessage {
	return settingsScreen({
		id: TUNING_PANEL_ID,
		ownerId,
		category: "economy",
		title: "⚙️ Taxas de economia e XP",
		status: "Como o dinheiro e o XP deste servidor diferem dos números padrão do bot.",
		...(note !== undefined ? { note } : {}),
		rows: [
			{
				label: "Contas novas começam com",
				value: formatNumber(tuning.startingWallet),
				action: { action: "wallet", label: "Alterar", style: ButtonStyle.Secondary },
			},
			{
				label: "Roubos",
				value: tuning.robbing ? "Ligado — os membros podem usar `/rob` uns nos outros" : "Desligado",
				action: {
					action: "robbing",
					label: tuning.robbing ? "Desativar" : "Ativar",
					style: tuning.robbing ? ButtonStyle.Danger : ButtonStyle.Success,
				},
			},
		],
		pickers: [
			{
				label: "Pagamento",
				hint: "Ajusta /daily, /work e /beg.",
				control: rateSelect("pay", tuning.payRate, ownerId, (rate) => `${String(rate)}% do pagamento normal`),
			},
			{
				label: "XP",
				hint: "Ajusta o XP que cada mensagem rende, antes de qualquer cargo de bônus.",
				control: rateSelect("xp", tuning.xpRate, ownerId, (rate) => `${String(rate)}% do XP normal`),
			},
			{
				label: "Espera do XP",
				hint: "Quanto tempo depois de uma mensagem a próxima pode render XP.",
				control: row(
					select({
						id: customId(TUNING_PANEL_ID, "cooldown", ownerId),
						options: XP_COOLDOWN_SECONDS.map((seconds) =>
							option({
								label: formatDurationLong(seconds * 1_000),
								value: String(seconds),
								selected: seconds === tuning.xpCooldownSeconds,
							}),
						),
					}),
				),
			},
		],
		footer: "Um novo valor inicial vale para contas abertas a partir de agora.",
	});
}
