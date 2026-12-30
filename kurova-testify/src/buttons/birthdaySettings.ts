import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { countBirthdays } from "@database/repositories/birthdayRepository";
import { applyBirthdaySettings, BIRTHDAY_PANEL_ID, birthdaySettingsPanel, readBirthdaySettings } from "@lib/birthdays";
import { modalForm, pickedChannelId, redrawPanel, requireManageServer } from "@lib/discord";
import { recordsSettings } from "@lib/settings";
import { BIRTHDAY_LIMITS, sanitiseText } from "@testify/shared";

export default recordsSettings(
	["birthdays.update"],
	defineButton({
		id: BIRTHDAY_PANEL_ID,
		ownerOnly: true,

		async run(interaction, context) {
			const guild = interaction.guild;
			if (guild === null) return;

			requireManageServer(interaction, "alterar as postagens de aniversário");

			const ownerId = interaction.user.id;
			const current = await readBirthdaySettings(guild);

			if (interaction.isButton() && context.action === "edit") {
				await interaction.showModal(
					modalForm({
						id: BIRTHDAY_PANEL_ID,
						action: "save-message",
						args: [ownerId],
						title: "Mensagem de aniversário",
						fields: [
							{
								id: "message",
								label: "A mensagem",
								value: current.message,
								paragraph: true,
								maxLength: BIRTHDAY_LIMITS.maxMessage,
							},
						],
					}),
				);
				return;
			}

			let settings;
			let note: string;

			if (interaction.isModalSubmit() && context.action === "save-message") {
				const message = sanitiseText(interaction.fields.getTextInputValue("message"));
				if (message === "") throw new UserFacingError("Escreva algo para a postagem de aniversário dizer.");
				settings = await applyBirthdaySettings(guild, { message }, ownerId);
				note = "A mensagem de aniversário foi salva.";
			} else if (interaction.isChannelSelectMenu() && context.action === "channel") {
				const channelId = await pickedChannelId(interaction, guild);
				if (channelId === null) return;
				settings = await applyBirthdaySettings(guild, { channelId }, ownerId);
				note = `Os aniversários serão postados em <#${channelId}>.`;
			} else if (interaction.isButton() && context.action === "toggle") {
				settings = await applyBirthdaySettings(guild, { enabled: !current.enabled }, ownerId);
				note = settings.enabled
					? "As postagens de aniversário estão ativadas."
					: "As postagens de aniversário estão desativadas.";
			} else {
				return;
			}

			const shared = await countBirthdays(guild.id);
			await redrawPanel(interaction, birthdaySettingsPanel(settings, shared, ownerId, note));
		},
	}),
);
