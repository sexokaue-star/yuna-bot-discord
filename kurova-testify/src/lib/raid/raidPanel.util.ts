import { customId } from "@core/button";
import { channelSelect, roleSelect, row } from "@lib/discord/components.util";
import { withoutPings } from "@lib/discord/containers.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { RAID_PANEL_ID } from "@lib/raid/raid.constants";
import { ageWords } from "@lib/raid/raidActions.util";
import { type ScreenRow, settingsScreen, statusDot, switchAction } from "@lib/settings/settingsScreen.util";
import { type RaidOverview, raidHasWork } from "@testify/shared";

const minutes = (count: number): string => (count === 1 ? "minute" : `${String(count)} minutos`);

function warnings(raid: RaidOverview): ScreenRow[] {
	const rows: ScreenRow[] = [];
	if (raid.minAccountAgeMinutes > 0 && !raid.canHold) {
		rows.push({ label: "⚠️ Não consigo segurar ninguém", value: "Me dê a permissão Moderar membros." });
	}
	if (raid.alertChannelId !== null && !raid.canSend) {
		rows.push({
			label: "⚠️ Não consigo postar alertas lá",
			value: "Deixe-me enviar mensagens nesse canal ou escolha outro.",
		});
	}
	if (!raid.canPing) {
		rows.push({
			label: "⚠️ Esse cargo não será marcado",
			value: "Torne-o mencionável ou me dê Mencionar @everyone, @here e todos os cargos.",
		});
	}
	return rows;
}

export function raidPanel(
	raid: RaidOverview,
	ownerId: string,
	note?: string,
): ContainerMessage & { allowedMentions: { parse: [] } } {
	const status = raid.enabled
		? "${statusDot(true)} — as novas entradas estão sendo vigiadas."
		: raidHasWork(raid)
			? `${statusDot(false)} — nada está sendo vigiado ainda.`
			: `${statusDot(false)} — defina uma idade mínima de conta ou escolha um canal de alertas e depois ative.`;

	return withoutPings(
		settingsScreen({
			id: RAID_PANEL_ID,
			ownerId,
			category: "moderation",
			title: "🛡️ Proteção contra raid",
			status,
			...(note !== undefined ? { note } : {}),
			rows: [
				{
					label: "Idade mínima da conta",
					value:
						raid.minAccountAgeMinutes === 0
							? "Desligado — ninguém é segurado."
							: `Contas mais novas que **${ageWords(raid.minAccountAgeMinutes)}** são silenciadas até terem idade suficiente e avisadas do porquê.`,
					action: { action: "age", label: "Editar" },
				},
				{
					label: "Alerta de pico",
					value:
						raid.alertChannelId === null
							? `Escolha um canal abaixo para ser avisado quando **${String(raid.spikeJoins)}** membros entrarem em ${minutes(raid.spikeMinutes)}.`
							: `Postado em <#${raid.alertChannelId}> quando **${String(raid.spikeJoins)}** membros entrarem em ${minutes(raid.spikeMinutes)}${raid.pingRoleId === null ? "" : `, marcando <@&${raid.pingRoleId}>`}.`,
					action: { action: "spike", label: "Editar" },
				},
				...warnings(raid),
			],
			pickers: [
				{
					label: "Alertas vão para",
					hint: "Onde um pico e cada conta segurada são relatados. Deixe vazio para nenhum alerta.",
					control: row(
						channelSelect({
							id: customId(RAID_PANEL_ID, "channel", ownerId),
							placeholder: "Canal dos alertas…",
							minValues: 0,
							...(raid.alertChannelId === null ? {} : { defaultChannelIds: [raid.alertChannelId] }),
						}),
					),
				},
				{
					label: "Marcar em um pico",
					hint: "A única coisa que um alerta marca. Deixe vazio para não marcar ninguém.",
					control: row(
						roleSelect({
							id: customId(RAID_PANEL_ID, "role", ownerId),
							placeholder: "Cargo da equipe para marcar…",
							minValues: 0,
							...(raid.pingRoleId === null ? {} : { defaultRoleIds: [raid.pingRoleId] }),
						}),
					),
				},
			],
			actions: [switchAction(raid.enabled, raidHasWork(raid))],
			footer:
				"Nada aqui expulsa ou bane. Remova uma contenção antes com `/unmute`. As entradas são contadas na memória e nunca guardadas.",
		}),
	);
}
