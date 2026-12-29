import { defineButton } from "@core/button";
import { modalForm, pickedChannelId, redrawPanel, requireManageServer } from "@lib/discord";
import { recordsSettings } from "@lib/settings";
import {
	applyStarboardSettings,
	BOARD_NEEDS,
	parseThreshold,
	readStarboardSettings,
	STARBOARD_SETTINGS_ID,
	starboardSettingsPanel,
} from "@lib/starboard";
import { STARBOARD_LIMITS } from "@testify/shared";

export default recordsSettings(
	["starboard.update"],
	defineButton({
		id: STARBOARD_SETTINGS_ID,
		ownerOnly: true,

		async run(interaction, context) {
			const guild = interaction.guild;
			if (guild === null) return;

			requireManageServer(interaction, "alterar o quadro de estrelas");

			const ownerId = interaction.user.id;
			const current = await readStarboardSettings(guild);

			if (interaction.isButton() && context.action === "threshold") {
				await interaction.showModal(
					modalForm({
						id: STARBOARD_SETTINGS_ID,
						action: "save-threshold",
						args: [ownerId],
						title: "Estrelas necessárias",
						fields: [
							{
								id: "threshold",
								label: `Estrelas necessárias (${String(STARBOARD_LIMITS.minThreshold)} a ${String(STARBOARD_LIMITS.maxThreshold)})`,
								value: String(current.threshold),
								maxLength: 2,
							},
						],
					}),
				);
				return;
			}

			let settings;
			let note: string;

			if (interaction.isModalSubmit() && context.action === "save-threshold") {
				const threshold = parseThreshold(interaction.fields.getTextInputValue("threshold"));
				settings = await applyStarboardSettings(guild, { threshold }, ownerId);
				note = `Agora uma mensagem precisa de ${String(threshold)} ⭐.`;
			} else if (interaction.isChannelSelectMenu() && context.action === "channel") {
				const channelId = await pickedChannelId(interaction, guild, BOARD_NEEDS);
				if (channelId === null) return;
				settings = await applyStarboardSettings(guild, { channelId }, ownerId);
				note = `As mensagens com estrelas serão repostadas em <#${channelId}>.`;
			} else if (interaction.isButton() && context.action === "self") {
				settings = await applyStarboardSettings(guild, { selfStar: !current.selfStar }, ownerId);
				note = settings.selfStar ? "A estrela do próprio autor conta." : "A estrela do próprio autor não conta mais.";
			} else if (interaction.isButton() && context.action === "toggle") {
				settings = await applyStarboardSettings(guild, { enabled: !current.enabled }, ownerId);
				note = settings.enabled ? "O quadro de estrelas está ativado." : "O quadro de estrelas está desativado.";
			} else {
				return;
			}

			await redrawPanel(interaction, starboardSettingsPanel(settings, ownerId, note));
		},
	}),
);
