import { PermissionFlagsBits } from "discord.js";
import { MINUTE_MS } from "@config/constants";
import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { modalForm, pickedChannelId, redrawPanel } from "@lib/discord";
import { formatDuration } from "@lib/format";
import { ageFromText, applyRaidSettings, RAID_PANEL_ID, raidPanel, readRaidOverview, wholeNumber } from "@lib/raid";
import { recordsSettings } from "@lib/settings";
import { RAID_LIMITS, type RaidPatch } from "@testify/shared";

export default recordsSettings(
	["raid.update"],
	defineButton({
		id: RAID_PANEL_ID,
		ownerOnly: true,

		async run(interaction, context) {
			const guild = interaction.guild;
			if (guild === null) return;

			const permissions = interaction.memberPermissions;
			if (
				permissions?.has(PermissionFlagsBits.ManageGuild) !== true ||
				!permissions.has(PermissionFlagsBits.ModerateMembers)
			) {
				throw new UserFacingError(
					"Você precisa das permissões Gerenciar Servidor e Moderar Membros para alterar a proteção contra raids.",
				);
			}

			const ownerId = interaction.user.id;
			const current = await readRaidOverview(guild);

			if (interaction.isButton() && context.action === "age") {
				await interaction.showModal(
					modalForm({
						id: RAID_PANEL_ID,
						action: "save-age",
						args: [ownerId],
						title: "Idade mínima da conta",
						fields: [
							{
								id: "age",
								label: "Uma duração como 30m, 12h ou 7d; 0 para desligar",
								value:
									current.minAccountAgeMinutes === 0 ? "0" : formatDuration(current.minAccountAgeMinutes * MINUTE_MS),
								maxLength: 20,
							},
						],
					}),
				);
				return;
			}

			if (interaction.isButton() && context.action === "spike") {
				await interaction.showModal(
					modalForm({
						id: RAID_PANEL_ID,
						action: "save-spike",
						args: [ownerId],
						title: "Alerta de pico",
						fields: [
							{
								id: "joins",
								label: `Entradas, de ${String(RAID_LIMITS.minSpikeJoins)} a ${String(RAID_LIMITS.maxSpikeJoins)}`,
								value: String(current.spikeJoins),
								maxLength: 3,
							},
							{
								id: "minutes",
								label: `Em minutos, de ${String(RAID_LIMITS.minSpikeMinutes)} a ${String(RAID_LIMITS.maxSpikeMinutes)}`,
								value: String(current.spikeMinutes),
								maxLength: 2,
							},
						],
					}),
				);
				return;
			}

			let patch: RaidPatch;
			let note: string;

			if (interaction.isModalSubmit() && context.action === "save-age") {
				const minAccountAgeMinutes = ageFromText(interaction.fields.getTextInputValue("age"));
				if (minAccountAgeMinutes === null) {
					throw new UserFacingError(
						"Informe uma duração em minutos inteiros, como `30m`, `12h` ou `7d`, até `28d`, o maior silenciamento do Discord. `0` não segura ninguém.",
					);
				}
				patch = { minAccountAgeMinutes };
				note = minAccountAgeMinutes === 0 ? "Ninguém é segurado agora." : "A idade mínima da conta foi salva.";
			} else if (interaction.isModalSubmit() && context.action === "save-spike") {
				const spikeJoins = wholeNumber(
					interaction.fields.getTextInputValue("joins"),
					RAID_LIMITS.minSpikeJoins,
					RAID_LIMITS.maxSpikeJoins,
				);
				const spikeMinutes = wholeNumber(
					interaction.fields.getTextInputValue("minutes"),
					RAID_LIMITS.minSpikeMinutes,
					RAID_LIMITS.maxSpikeMinutes,
				);
				if (spikeJoins === null || spikeMinutes === null) {
					throw new UserFacingError(
						`Informe de ${String(RAID_LIMITS.minSpikeJoins)} a ${String(RAID_LIMITS.maxSpikeJoins)} entradas em ${String(RAID_LIMITS.minSpikeMinutes)} a ${String(RAID_LIMITS.maxSpikeMinutes)} minutos.`,
					);
				}
				patch = { spikeJoins, spikeMinutes };
				note = "O alerta de pico foi salvo.";
			} else if (interaction.isChannelSelectMenu() && context.action === "channel") {
				const alertChannelId = interaction.values.length === 0 ? null : await pickedChannelId(interaction, guild);
				patch = { alertChannelId };
				note =
					alertChannelId === null
						? "Os alertas estão desativados."
						: `Os alertas serão postados em <#${alertChannelId}>.`;
			} else if (interaction.isRoleSelectMenu() && context.action === "role") {
				const pingRoleId = interaction.values[0] ?? null;
				patch = { pingRoleId };
				note = pingRoleId === null ? "Um pico não menciona ninguém agora." : `Um pico vai mencionar <@&${pingRoleId}>.`;
			} else if (interaction.isButton() && context.action === "toggle") {
				patch = { enabled: !current.enabled };
				note = current.enabled ? "A proteção contra raids está desativada." : "A proteção contra raids está ativada.";
			} else {
				return;
			}

			const mentionsEveryRole = interaction.memberPermissions?.has(PermissionFlagsBits.MentionEveryone) === true;
			const saved = await applyRaidSettings(guild, patch, ownerId, mentionsEveryRole);
			await redrawPanel(interaction, raidPanel(saved, ownerId, note));
		},
	}),
);
