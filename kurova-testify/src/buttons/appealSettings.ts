import { defineButton } from "@core/button";
import { APPEAL_SETTINGS_ID, appealSettingsPanel, applyAppealSettings, readAppealSettings } from "@lib/appeals";
import { pickedChannelId, requireManageServer } from "@lib/discord";
import { APPEAL_LIMITS } from "@testify/shared";

export default defineButton({
	id: APPEAL_SETTINGS_ID,
	ownerOnly: true,

	async run(interaction, context) {
		const guild = interaction.guild;
		if (guild === null || !interaction.isMessageComponent()) return;

		requireManageServer(interaction, "alterar os recursos de banimento");

		const { client } = context;
		const ownerId = interaction.user.id;

		if (context.action === "channel") {
			const channelId = await pickedChannelId(interaction, guild);
			if (channelId === null) return;

			const settings = await applyAppealSettings(client, guild, { channelId }, ownerId);
			await interaction.update(
				appealSettingsPanel(settings, ownerId, `Os recursos serão mostrados em <#${channelId}>.`),
			);
			return;
		}

		if (context.action === "cooldown" && interaction.isStringSelectMenu()) {
			const days = APPEAL_LIMITS.cooldownChoices.find((choice) => String(choice) === interaction.values[0]);
			if (days === undefined) return;

			const settings = await applyAppealSettings(client, guild, { cooldownDays: days }, ownerId);
			await interaction.update(
				appealSettingsPanel(settings, ownerId, `Depois de uma recusa, a pessoa espera ${String(days)} dias.`),
			);
			return;
		}

		if (context.action === "toggle") {
			const current = await readAppealSettings(client, guild);
			const settings = await applyAppealSettings(client, guild, { enabled: !current.enabled }, ownerId);
			await interaction.update(
				appealSettingsPanel(
					settings,
					ownerId,
					settings.enabled ? "Os recursos de banimento estão ativados." : "Os recursos de banimento estão desativados.",
				),
			);
		}
	},
});
