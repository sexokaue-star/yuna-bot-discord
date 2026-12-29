import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import {
	applyCasinoSettings,
	CASINO_GAME_LABELS,
	CASINO_SETTINGS_ID,
	casinoSettingsPanel,
	parseLimits,
	readCasinoSettings,
} from "@lib/casino";
import { modalForm, redrawPanel, requireManageServer } from "@lib/discord";
import { type CasinoPatch, isCasinoGame } from "@testify/shared";

export default defineButton({
	id: CASINO_SETTINGS_ID,
	ownerOnly: true,

	async run(interaction, context) {
		const guildId = interaction.guildId;
		if (guildId === null) return;

		requireManageServer(interaction, "alterar o cassino");

		const current = await readCasinoSettings(guildId);
		let patch: CasinoPatch;
		let note: string;

		if (interaction.isButton()) {
			switch (context.action) {
				case "open":
				case "close":
					patch = { enabled: context.action === "open" };
					note = context.action === "open" ? "O cassino está aberto." : "O cassino está fechado.";
					break;
				case "game": {
					const game = context.args[0];
					if (game === undefined || !isCasinoGame(game)) return;
					patch = { games: { [game]: !current.games[game] } };
					note = `${CASINO_GAME_LABELS[game]} está ${current.games[game] ? "desativado" : "ativado"}.`;
					break;
				}
				case "limits":
					await interaction.showModal(
						modalForm({
							id: CASINO_SETTINGS_ID,
							action: "save-limits",
							args: [interaction.user.id],
							title: "Limites de aposta",
							fields: [
								{ id: "min", label: "Menor aposta", value: String(current.minBet) },
								{
									id: "max",
									label: "Maior aposta",
									value: current.maxBet === null ? "" : String(current.maxBet),
									placeholder: "Deixe em branco para não ter limite",
									required: false,
								},
							],
						}),
					);
					return;
				default:
					return;
			}
		} else if (interaction.isModalSubmit() && context.action === "save-limits") {
			const limits = parseLimits(
				interaction.fields.getTextInputValue("min"),
				interaction.fields.getTextInputValue("max"),
			);
			if (!limits.ok) throw new UserFacingError(limits.reason);
			patch = { minBet: limits.minBet, maxBet: limits.maxBet };
			note = "Os limites de aposta foram salvos.";
		} else {
			return;
		}

		const result = await applyCasinoSettings(guildId, patch, interaction.user.id);
		if ("problem" in result) throw new UserFacingError(result.problem);

		await redrawPanel(interaction, casinoSettingsPanel(result.settings, interaction.user.id, note));
	},
});
