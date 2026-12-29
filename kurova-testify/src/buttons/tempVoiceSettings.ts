import { defineButton } from "@core/button";
import { modalForm, redrawPanel, requireManageServer } from "@lib/discord";
import { recordsSettings } from "@lib/settings";
import {
	applyTempVoiceSettings,
	makeLobby,
	parseNameTemplate,
	parseUserLimit,
	readTempVoiceSettings,
	TEMP_VOICE_SETTINGS_ID,
	tempVoiceSettingsPanel,
} from "@lib/tempVoice";
import { TEMP_VOICE_LIMITS, type TempVoiceSettings } from "@testify/shared";

export default recordsSettings(
	["temp-voice.update"],
	defineButton({
		id: TEMP_VOICE_SETTINGS_ID,
		ownerOnly: true,

		async run(interaction, context) {
			const guild = interaction.guild;
			if (guild === null) return;

			requireManageServer(interaction, "alterar os canais temporários de voz");

			const ownerId = interaction.user.id;
			const current = await readTempVoiceSettings(guild);

			if (interaction.isButton() && (context.action === "name" || context.action === "limit")) {
				const naming = context.action === "name";
				await interaction.showModal(
					modalForm({
						id: TEMP_VOICE_SETTINGS_ID,
						action: naming ? "save-name" : "save-limit",
						args: [ownerId],
						title: naming ? "Nome dos novos canais" : "Pessoas por canal",
						fields: [
							naming
								? {
										id: "value",
										label: "Nome, com {user} para o nome da pessoa",
										value: current.nameTemplate,
										maxLength: TEMP_VOICE_LIMITS.maxTemplate,
									}
								: {
										id: "value",
										label: `Pessoas por canal (0 para sem limite)`,
										value: String(current.userLimit),
										maxLength: 2,
									},
						],
					}),
				);
				return;
			}

			let settings: TempVoiceSettings;
			let note: string;

			if (interaction.isModalSubmit() && context.action === "save-name") {
				const nameTemplate = parseNameTemplate(interaction.fields.getTextInputValue("value"));
				settings = await applyTempVoiceSettings(guild, { nameTemplate }, ownerId);
				note = "Os novos canais usarão esse nome.";
			} else if (interaction.isModalSubmit() && context.action === "save-limit") {
				const userLimit = parseUserLimit(interaction.fields.getTextInputValue("value"));
				settings = await applyTempVoiceSettings(guild, { userLimit }, ownerId);
				note = userLimit === 0 ? "Os novos canais não têm limite." : `Os novos canais comportam ${String(userLimit)}.`;
			} else if (interaction.isChannelSelectMenu() && context.action === "lobby") {
				const [lobbyChannelId = null] = interaction.values;
				if (lobbyChannelId === null) return;
				settings = await applyTempVoiceSettings(guild, { lobbyChannelId }, ownerId);
				note = `Entrar em <#${lobbyChannelId}> vai criar um canal.`;
			} else if (interaction.isChannelSelectMenu() && context.action === "category") {
				const [categoryId = null] = interaction.values;
				settings = await applyTempVoiceSettings(guild, { categoryId }, ownerId);
				note =
					categoryId === null
						? "Os novos canais ficam ao lado do saguão."
						: `Os novos canais vão para <#${categoryId}>.`;
			} else if (interaction.isButton() && context.action === "make-lobby") {
				settings = await makeLobby(guild, ownerId);
				note = `Criado <#${settings.lobbyChannelId ?? ""}>. Ative quando estiver pronto.`;
			} else if (interaction.isButton() && context.action === "toggle") {
				settings = await applyTempVoiceSettings(guild, { enabled: !current.enabled }, ownerId);
				note = settings.enabled ? "Entrar para criar está ativado." : "Entrar para criar está desativado.";
			} else {
				return;
			}

			await redrawPanel(interaction, tempVoiceSettingsPanel(settings, ownerId, note));
		},
	}),
);
