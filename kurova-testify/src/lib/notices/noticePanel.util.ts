import { type ButtonBuilder, ButtonStyle, type EmbedBuilder } from "discord.js";
import { botName } from "@core/brand";
import { customId } from "@core/button";
import { button, option, row, select } from "@lib/discord/components.util";
import {
	container,
	containerMessage,
	divider,
	sectionWithButton,
	text,
	withoutPings,
} from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { embed } from "@lib/discord/embeds.util";
import { discordTime, escapeMarkdown, formatNumber, inlineCode } from "@lib/format/format.util";
import { NOTICE_ACK_ID, NOTICE_PANEL_ID } from "@lib/notices/notices.constants";
import { settingsScreen, type ScreenAction, type ScreenRow } from "@lib/settings/settingsScreen.util";
import {
	type FeedNotice,
	isNoticeLive,
	isScheduled,
	type Notice,
	NOTICE_LIMITS,
	NOTICE_TONES,
	type NoticeAcks,
	type NoticeTone,
} from "@testify/shared";

export type QuietPanel = ContainerMessage & { allowedMentions: { parse: [] } };

const NOTICE_TONE_LOOK: Record<NoticeTone, { emoji: string; label: string }> = {
	info: { emoji: "📣", label: "Aviso" },
	problem: { emoji: "⚠️", label: "Problema" },
	fixed: { emoji: "✅", label: "Corrigido" },
};

/** An edit within this long of posting is the same moment, not an edit worth mentioning. */
const EDIT_GRACE_MS = 60_000;

export function nextTone(tone: NoticeTone): NoticeTone {
	return NOTICE_TONES[(NOTICE_TONES.indexOf(tone) + 1) % NOTICE_TONES.length] ?? "info";
}

const stamp = (iso: string, style: "R" | "f" = "R"): string => discordTime(Date.parse(iso), style);

const fullStamp = (iso: string): string => `${stamp(iso, "f")} (${stamp(iso)})`;

function noticeText(notice: Notice, now: Date): string {
	const look = NOTICE_TONE_LOOK[notice.tone];
	const edited = Date.parse(notice.updatedAt) - Date.parse(notice.publishedAt) > EDIT_GRACE_MS;
	const when = isScheduled(notice, now)
		? `⏳ entra no ar ${stamp(notice.publishedAt)}`
		: `postada ${stamp(notice.publishedAt)}${edited ? ` · editada ${stamp(notice.updatedAt)}` : ""}`;
	const ends = notice.endsAt === null ? "" : ` · sai do ar ${stamp(notice.endsAt)}`;

	return [`### ${look.emoji} ${escapeMarkdown(notice.title)}`, notice.body, `-# ${look.label} · ${when}${ends}`].join(
		"\n",
	);
}

function ackButton(notice: FeedNotice): ButtonBuilder {
	const count = formatNumber(notice.ackCount);

	return button({
		id: customId(NOTICE_ACK_ID, "give", notice.id),
		emoji: "👍",
		label: notice.acknowledged
			? `Você deu joinha nisto · ${count}`
			: notice.ackCount === 0
				? "Joinha"
				: `Joinha · ${count}`,
		style: notice.acknowledged ? ButtonStyle.Success : ButtonStyle.Secondary,
		disabled: notice.acknowledged,
	});
}

/** Every notification, newest first; one of the bot's owners also gets the controls, so `ownerId` is null for anybody else. */
export function noticeBoard(
	notices: readonly FeedNotice[],
	ownerId: string | null,
	note?: string,
	now = new Date(),
): QuietPanel {
	const parts: ContainerPart[] = [text(`## 📣 Notificações do bot\n-# Das pessoas que cuidam do ${botName()}.`)];
	if (note !== undefined) parts.push(text(`-# ${note}`));

	if (notices.length === 0) {
		parts.push(
			text(
				ownerId === null
					? "Nada para te contar agora."
					: "Nada está no ar. Poste uma e todo mundo que usa o bot fica sabendo na próxima vez que usar um comando ou abrir o painel.",
			),
		);
	}
	for (const notice of notices) {
		parts.push(
			divider(),
			isNoticeLive(notice, now)
				? sectionWithButton(noticeText(notice, now), ackButton(notice))
				: text(noticeText(notice, now)),
		);
	}

	if (ownerId !== null) {
		const full = notices.length >= NOTICE_LIMITS.maxActive;
		parts.push(divider());

		if (notices.length > 0) {
			parts.push(
				row(
					select({
						id: customId(NOTICE_PANEL_ID, "open", ownerId),
						placeholder: "Escolha uma para alterar ou remover…",
						options: notices.map((notice) =>
							option({
								label: notice.title,
								value: notice.id,
								description: `${isScheduled(notice, now) ? "Entra no ar depois · " : ""}${notice.body.replace(/\s+/g, " ")}`,
								emoji: NOTICE_TONE_LOOK[notice.tone].emoji,
							}),
						),
					}),
				),
			);
		}

		parts.push(
			row(
				...NOTICE_TONES.map((tone) =>
					button({
						id: customId(NOTICE_PANEL_ID, "new", tone, ownerId),
						label: `Postar: ${NOTICE_TONE_LOOK[tone].label}`,
						emoji: NOTICE_TONE_LOOK[tone].emoji,
						style: tone === "info" ? ButtonStyle.Success : ButtonStyle.Secondary,
						disabled: full,
					}),
				),
			),
			text(
				full
					? `-# ${String(NOTICE_LIMITS.maxActive)} é o máximo que pode ficar no ar ao mesmo tempo. Remova uma para postar outra.`
					: "-# Só os donos do bot veem estes controles. Uma nova notificação é mencionada uma vez para todo mundo, após o próximo comando e no painel.",
			),
		);
	}

	return withoutPings(containerMessage(container({ category: "info", parts })));
}

interface NoticeEditorState {
	notice: Notice;
	note?: string;
	confirmingRemove?: boolean;
	acks?: NoticeAcks;
}

function ackRow(acks: NoticeAcks): ScreenRow {
	if (acks.ackCount === 0) return { label: "👍 Joinha", value: "Ninguém ainda." };

	const names = acks.ackedBy.map((acker) => (acker.name === null ? `\`${acker.id}\`` : escapeMarkdown(acker.name)));
	const more = acks.ackCount - acks.ackedBy.length;
	return {
		label: `👍 Joinha · ${formatNumber(acks.ackCount)}`,
		value: `${names.join(", ")}${more > 0 ? ` e mais ${formatNumber(more)}` : ""}`,
	};
}

/** One notification, for the bot's owners: its words, its kind and when it goes up and comes down, each applied on the press. */
export function noticeEditor(state: NoticeEditorState, ownerId: string, now = new Date()): QuietPanel {
	const { notice } = state;
	const args = [notice.id];
	const look = NOTICE_TONE_LOOK[notice.tone];
	const waiting = isScheduled(notice, now);

	const actions: ScreenAction[] = state.confirmingRemove
		? [
				{ action: "remove-yes", label: "Remover", style: ButtonStyle.Danger, args },
				{ action: "remove-no", label: "Manter", args },
			]
		: [
				waiting
					? { action: "again", label: "Postar agora", emoji: "📣", style: ButtonStyle.Success, args }
					: { action: "again", label: "Avisar todo mundo de novo", emoji: "🔔", args },
				{ action: "remove", label: "Remover", style: ButtonStyle.Danger, args },
				{ action: "board", label: "Todas as notificações" },
			];

	return withoutPings(
		settingsScreen({
			id: NOTICE_PANEL_ID,
			ownerId,
			category: "info",
			title: "📣 Notificação",
			status: state.confirmingRemove
				? "Remover esta notificação? Ninguém a vê depois disso."
				: "Toda alteração vale no momento em que você faz. Mudar o texto não avisa ninguém de novo.",
			...(state.note !== undefined ? { note: state.note } : {}),
			rows: [
				{ label: "Título", value: escapeMarkdown(notice.title), action: { action: "edit", label: "Editar", args } },
				{
					label: "Tipo",
					value: `${look.emoji} ${look.label}`,
					action: { action: "tone", label: "Alterar", args },
				},
				{ label: "Mensagem", value: notice.body },
				waiting
					? {
							label: "Entra no ar",
							value: fullStamp(notice.publishedAt),
							action: { action: "start", label: "Alterar", args },
						}
					: { label: "Entrou no ar", value: stamp(notice.publishedAt) },
				{
					label: "Sai do ar",
					value: notice.endsAt === null ? "Quando for removida" : fullStamp(notice.endsAt),
					action: { action: "end", label: "Alterar", args },
				},
				...(waiting || state.acks === undefined ? [] : [ackRow(state.acks)]),
			],
			actions,
		}),
	);
}

/** Said once after somebody's command, for each notification new to them. */
export function noticeHint(unread: number, command: string): EmbedBuilder {
	const what = unread === 1 ? "Há 1 nova notificação" : `Há ${String(unread)} novas notificações`;

	return embed({
		category: "info",
		description: `📣 ${what} das pessoas que cuidam do ${botName()}. Use ${inlineCode(command)} para ler.`,
	});
}
