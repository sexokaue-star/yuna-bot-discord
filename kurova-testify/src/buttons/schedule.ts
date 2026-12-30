import { defineButton } from "@core/button";
import { formValue, modalForm, pickedChannelId, redrawPanel, requireManageServer } from "@lib/discord";
import {
	changeSchedule,
	nextRepeat,
	postIn,
	readSchedule,
	readSchedules,
	removeSchedule,
	SCHEDULE_PANEL_ID,
	scheduleEditor,
	scheduleHub,
} from "@lib/scheduledMessages";
import { SCHEDULE_LIMITS } from "@testify/shared";

export default defineButton({
	id: SCHEDULE_PANEL_ID,
	ownerOnly: true,

	async run(interaction, context) {
		const guild = interaction.guild;
		if (guild === null) return;

		requireManageServer(interaction, "alterar as mensagens agendadas");

		const ownerId = interaction.user.id;
		const [id = ""] = context.args;
		const editor = async (note?: string, confirmingDelete = false): Promise<void> =>
			redrawPanel(
				interaction,
				scheduleEditor(
					{
						schedule: await readSchedule(guild, id),
						...(note === undefined ? {} : { note }),
						confirmingDelete,
					},
					ownerId,
				),
			);

		switch (context.action) {
			case "open": {
				if (!interaction.isStringSelectMenu()) return;
				const schedule = await readSchedule(guild, interaction.values[0] ?? "");
				await redrawPanel(interaction, scheduleEditor({ schedule }, ownerId));
				return;
			}

			case "time":
				if (interaction.isButton()) {
					await interaction.showModal(
						modalForm({
							id: SCHEDULE_PANEL_ID,
							action: "save-time",
							args: [id, ownerId],
							title: "Quando postar",
							fields: [{ id: "in", label: "Daqui a quanto tempo", placeholder: "30m, 2h ou 3d" }],
						}),
					);
				}
				return;

			case "save-time":
				await changeSchedule(guild, id, { nextAt: postIn(formValue(interaction, "in")) }, ownerId);
				await editor("Movida.");
				return;

			case "edit":
				if (interaction.isButton()) {
					await interaction.showModal(
						modalForm({
							id: SCHEDULE_PANEL_ID,
							action: "save-message",
							args: [id, ownerId],
							title: "Mensagem agendada",
							fields: [
								{
									id: "message",
									label: "O que postar",
									paragraph: true,
									maxLength: SCHEDULE_LIMITS.maxMessage,
									value: (await readSchedule(guild, id)).message,
								},
							],
						}),
					);
				}
				return;

			case "save-message":
				await changeSchedule(guild, id, { message: formValue(interaction, "message") }, ownerId);
				await editor("Salvo.");
				return;

			case "repeat": {
				const current = await readSchedule(guild, id);
				await changeSchedule(guild, id, { repeat: nextRepeat(current.repeat) }, ownerId);
				await editor();
				return;
			}

			case "channel": {
				const channelId = await pickedChannelId(interaction, guild);
				if (channelId === null) return;
				await changeSchedule(guild, id, { channelId }, ownerId);
				await editor(`Ela será postada em <#${channelId}>.`);
				return;
			}

			case "delete":
			case "delete-no":
				await editor(undefined, context.action === "delete");
				return;

			case "delete-yes":
				await removeSchedule(guild, id);
				await redrawPanel(
					interaction,
					scheduleHub((await readSchedules(guild)).messages, ownerId, "Apagada. Ela não será postada."),
				);
				return;

			case "hub":
				await redrawPanel(interaction, scheduleHub((await readSchedules(guild)).messages, ownerId));
				return;
		}
	},
});
