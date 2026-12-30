import { ButtonStyle } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { theme } from "@config/theme";
import { customId } from "@core/button";
import { type StoredAppeal } from "@database/repositories/appealRepository";
import { APPEAL_ID, APPEAL_SETTINGS_ID } from "@lib/appeals/appeals.constants";
import { button, channelSelect, option, row, select } from "@lib/discord/components.util";
import { container, containerMessage, divider, text } from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { blockquote, discordTime, escapeMarkdown, profileLink } from "@lib/format/format.util";
import { settingsScreen, statusDot, switchAction } from "@lib/settings/settingsScreen.util";
import { APPEAL_LIMITS, type AppealSettings } from "@testify/shared";

function statusLine(appeal: StoredAppeal): string {
	if (appeal.status === "open") return `${KV_EMOJIS.aviso} **Aguardando** alguém com Banir membros decidir.`;

	const word = appeal.status === "accepted" ? "✅ **Aceita** — o banimento foi removido" : "❌ **Recusada**";
	const by = appeal.decidedByName === null ? "" : ` por ${escapeMarkdown(appeal.decidedByName)}`;
	const when = appeal.decidedAt === null ? "" : ` ${discordTime(appeal.decidedAt, "R")}`;
	const line = `${word}${by}${when}`;

	return appeal.reason === "" ? line : `${line}\n${blockquote(appeal.reason)}`;
}

/** What staff are shown in the appeals channel; the buttons go once it is decided. */
export function appealPost(appeal: StoredAppeal): ContainerMessage {
	const parts: ContainerPart[] = [
		text(`## ⚖️ Apelação de banimento\n${blockquote(appeal.text)}`),
		text(
			`-# De ${profileLink(appeal.userId, appeal.username)} · ${appeal.userId} · ${discordTime(appeal.createdAt, "R")}`,
		),
		divider(),
		text(statusLine(appeal)),
	];

	if (appeal.status === "open") {
		parts.push(
			row(
				button({
					id: customId(APPEAL_ID, "accept", appeal.id),
					label: "Aceitar e desbanir",
					style: ButtonStyle.Success,
				}),
				button({ id: customId(APPEAL_ID, "refuse", appeal.id), label: "Recusar", style: ButtonStyle.Danger }),
			),
		);
	}

	const accent = appeal.status === "accepted" ? theme.colours.success : theme.colours.error;
	return containerMessage(container(appeal.status === "open" ? { category: "moderation", parts } : { accent, parts }));
}

/** The direct message the person gets; they may share no server with the bot any more, so it often cannot arrive. */
export function appealDecisionText(appeal: StoredAppeal, guildName: string): string {
	const server = escapeMarkdown(guildName);
	const lines = [
		appeal.status === "accepted"
			? `⚖️ Sua apelação para **${server}** foi aceita e seu banimento foi removido.`
			: `⚖️ Sua apelação para **${server}** foi recusada.`,
	];
	if (appeal.reason !== "") lines.push(blockquote(appeal.reason));

	return lines.join("\n");
}

function cooldownLabel(days: number): string {
	return `${String(days)} dias após uma recusa`;
}

/** `/appeals`: the switch, the staff channel and the pause after a refusal, each applied on the press. */
export function appealSettingsPanel(settings: AppealSettings, ownerId: string, note?: string): ContainerMessage {
	const status = !settings.dashboard
		? `${statusDot(false)} — as apelações são escritas no painel web, que este bot não tem.`
		: settings.enabled
			? `${statusDot(true)} — as apelações são mostradas para a equipe em <#${settings.channelId ?? ""}>.`
			: settings.channelId === null
				? `${statusDot(false)} — escolha um canal abaixo e depois ative.`
				: `${statusDot(false)} — membros banidos ainda não podem apelar.`;

	return settingsScreen({
		id: APPEAL_SETTINGS_ID,
		ownerId,
		category: "moderation",
		title: "⚖️ Apelações de banimento",
		status,
		...(note !== undefined ? { note } : {}),
		rows: [
			{ label: "Aguardando uma decisão", value: String(settings.open) },
			...(settings.channelId !== null && !settings.canSend
				? [{ label: "⚠️ Não consigo postar lá", value: "Deixe-me enviar mensagens nesse canal ou escolha outro." }]
				: []),
		],
		pickers: [
			{
				label: "Mostradas para a equipe em",
				hint: "Cada apelação é postada aqui, com botões para aceitar ou recusar. Deixe só para a equipe.",
				control: row(
					channelSelect({
						id: customId(APPEAL_SETTINGS_ID, "channel", ownerId),
						placeholder: "Canal das apelações…",
						...(settings.channelId === null ? {} : { defaultChannelIds: [settings.channelId] }),
					}),
				),
			},
			{
				label: "Após uma recusa",
				hint: "Quanto tempo a pessoa espera antes de poder apelar de novo.",
				control: row(
					select({
						id: customId(APPEAL_SETTINGS_ID, "cooldown", ownerId),
						options: APPEAL_LIMITS.cooldownChoices.map((days) =>
							option({
								label: cooldownLabel(days),
								value: String(days),
								selected: days === settings.cooldownDays,
							}),
						),
					}),
				),
			},
		],
		actions: [switchAction(settings.enabled, settings.channelId !== null && settings.dashboard)],
		footer:
			"Um membro banido entra no painel e escreve uma apelação lá. A equipe com Banir membros aceita ou recusa, e aceitar remove o banimento.",
	});
}
