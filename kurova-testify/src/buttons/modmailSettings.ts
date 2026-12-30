import { PermissionFlagsBits } from "discord.js";
import { defineButton } from "@core/button";
import { pickedChannelId, requireManageServer } from "@lib/discord";
import { applyModmailSettings, MODMAIL_SETTINGS_ID, modmailSettingsPanel, readModmailSettings } from "@lib/modmail";

export default defineButton({
	id: MODMAIL_SETTINGS_ID,
	ownerOnly: true,

	async run(interaction, context) {
		const guild = interaction.guild;
		if (guild === null || !interaction.isMessageComponent()) return;

		requireManageServer(interaction, "alterar o correio da moderação");

		const ownerId = interaction.user.id;
		const mentionsEveryRole = interaction.memberPermissions?.has(PermissionFlagsBits.MentionEveryone) === true;

		if (context.action === "channel") {
			const channelId = await pickedChannelId(interaction, guild);
			if (channelId === null) return;

			const settings = await applyModmailSettings(guild, { channelId }, ownerId, mentionsEveryRole);
			await interaction.update(modmailSettingsPanel(settings, ownerId, `Os tópicos serão criados em <#${channelId}>.`));
			return;
		}

		if (context.action === "ping" && interaction.isRoleSelectMenu()) {
			const pingRoleId = interaction.values[0] ?? null;
			const settings = await applyModmailSettings(guild, { pingRoleId }, ownerId, mentionsEveryRole);
			const note =
				pingRoleId === null ? "Ninguém é mencionado quando um abre." : `<@&${pingRoleId}> é mencionado quando um abre.`;
			await interaction.update(modmailSettingsPanel(settings, ownerId, note));
			return;
		}

		if (context.action === "signed" && interaction.isStringSelectMenu()) {
			const anonymous = interaction.values[0] === "anonymous";
			const settings = await applyModmailSettings(guild, { anonymous }, ownerId, mentionsEveryRole);
			const note = anonymous
				? "As respostas são assinadas como equipe do servidor."
				: "As respostas são assinadas com o nome de cada um.";
			await interaction.update(modmailSettingsPanel(settings, ownerId, note));
			return;
		}

		if (context.action === "toggle") {
			const current = await readModmailSettings(guild);
			const settings = await applyModmailSettings(guild, { enabled: !current.enabled }, ownerId, mentionsEveryRole);
			await interaction.update(
				modmailSettingsPanel(
					settings,
					ownerId,
					settings.enabled ? "O correio da moderação está ativado." : "O correio da moderação está desativado.",
				),
			);
		}
	},
});
