import { PermissionFlagsBits } from "discord.js";
import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { formValue, modalForm, pickedChannelId } from "@lib/discord";
import {
	applyHoneypot,
	HONEYPOT_PANEL_ID,
	honeypotPanel,
	readHoneypotOverview,
	repostHoneypotWarning,
	trapChannelGone,
} from "@lib/honeypot";
import { recordsSettings } from "@lib/settings";
import {
	HONEYPOT_CLEANUP_HOURS,
	HONEYPOT_LIMITS,
	type HoneypotOverview,
	type HoneypotPatch,
	isHoneypotExempt,
	sanitiseText,
} from "@testify/shared";

export default recordsSettings(
	["honeypot.update"],
	defineButton({
		id: HONEYPOT_PANEL_ID,
		ownerOnly: true,

		async run(interaction, context) {
			const guild = interaction.guild;
			if (guild === null) return;

			const permissions = interaction.memberPermissions;
			if (
				permissions?.has(PermissionFlagsBits.ManageGuild) !== true ||
				!permissions.has(PermissionFlagsBits.BanMembers)
			) {
				throw new UserFacingError(
					"Você precisa das permissões Gerenciar Servidor e Banir Membros para alterar a armadilha.",
				);
			}

			const ownerId = interaction.user.id;
			const show = async (trap: HoneypotOverview, note: string): Promise<void> => {
				const channelGone = trapChannelGone(guild, trap.channelId);
				await interaction.editReply(honeypotPanel(trap, ownerId, { channelGone, note }));
			};

			if (interaction.isButton() && context.action === "message") {
				const { message } = await readHoneypotOverview(guild);
				await interaction.showModal(
					modalForm({
						id: HONEYPOT_PANEL_ID,
						action: "save-message",
						args: [ownerId],
						title: "O aviso no canal",
						fields: [
							{
								id: "message",
								label: "O que ele diz; vazio para o aviso padrão",
								paragraph: true,
								required: false,
								maxLength: HONEYPOT_LIMITS.maxMessage,
								value: message,
							},
						],
					}),
				);
				return;
			}

			// Checking a channel reads its messages, which can take longer than Discord waits for an answer.
			await interaction.deferUpdate();

			if (interaction.isButton() && context.action === "repost") {
				await show(await repostHoneypotWarning(guild), "O aviso foi postado de novo.");
				return;
			}

			let patch: HoneypotPatch;
			let note: string;

			if (interaction.isModalSubmit() && context.action === "save-message") {
				patch = { message: sanitiseText(formValue(interaction, "message")) };
				note = "O aviso foi salvo.";
			} else if (interaction.isChannelSelectMenu() && context.action === "channel") {
				const channelId = interaction.values.length === 0 ? null : await pickedChannelId(interaction, guild);
				patch = { channelId };
				note =
					channelId === null
						? "Não há canal-armadilha agora, então está desativada."
						: `A armadilha é <#${channelId}>.`;
			} else if (interaction.isStringSelectMenu() && context.action === "exempt") {
				const [chosen = ""] = interaction.values;
				if (!isHoneypotExempt(chosen)) return;
				patch = { exemptPermission: chosen };
				note = "Quem pode postar lá foi salvo.";
			} else if (interaction.isStringSelectMenu() && context.action === "cleanup") {
				const cleanupHours = HONEYPOT_CLEANUP_HOURS.find((hours) => String(hours) === interaction.values[0]);
				if (cleanupHours === undefined) return;
				patch = { cleanupHours };
				note = "A quantidade apagada foi salva.";
			} else if (interaction.isButton() && (context.action === "on" || context.action === "off")) {
				const enabled = context.action === "on";
				const { enabled: already } = await readHoneypotOverview(guild);
				patch = { enabled };
				if (already === enabled) note = `A armadilha já está ${enabled ? "ativada" : "desativada"}.`;
				else if (enabled) note = "A armadilha está ativada e o aviso foi postado.";
				else note = "A armadilha está desativada e o aviso foi removido.";
			} else {
				return;
			}

			await show(await applyHoneypot(guild, patch, ownerId), note);
		},
	}),
);
