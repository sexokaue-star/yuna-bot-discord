import { type ComponentInteraction, defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { formValue, modalForm, pressedPrivately, redrawPanel } from "@lib/discord";
import { parseDuration } from "@lib/format";
import {
	changeNotice,
	nextTone,
	NOTICE_PANEL_ID,
	noticeBoardFor,
	noticeEditor,
	postNotice,
	readNotice,
	removeNotice,
	whoAcknowledged,
} from "@lib/notices";
import { isScheduled, type Notice, NOTICE_LIMITS, NOTICE_TONES, type NoticeTone } from "@testify/shared";

const KEEP_PLACEHOLDER = "Em branco fica no ar até você remover. Ou 6h, 3d";
const START_PLACEHOLDER = "Em branco posta agora. Ou 30m, 2h, 1d";

function noticeForm(action: string, args: string[], notice?: Notice): ReturnType<typeof modalForm> {
	const timing =
		notice === undefined
			? [
					{ id: "start", label: "Publicar em", required: false, placeholder: START_PLACEHOLDER },
					{ id: "keep", label: "Manter no ar por", required: false, placeholder: KEEP_PLACEHOLDER },
				]
			: [];

	return modalForm({
		id: NOTICE_PANEL_ID,
		action,
		args,
		title: notice === undefined ? "Nova notificação" : "Notificação",
		fields: [
			{
				id: "title",
				label: "Título",
				maxLength: NOTICE_LIMITS.maxTitle,
				placeholder: "A música está fora do ar por enquanto",
				value: notice?.title ?? "",
			},
			{
				id: "body",
				label: "O que todo mundo precisa saber",
				paragraph: true,
				maxLength: NOTICE_LIMITS.maxBody,
				placeholder: "O YouTube está recusando o bot. O SoundCloud continua tocando enquanto isso é resolvido.",
				value: notice?.body ?? "",
			},
			...timing,
		],
	});
}

function timeForm(
	action: string,
	args: string[],
	field: { label: string; placeholder: string },
): ReturnType<typeof modalForm> {
	return modalForm({
		id: NOTICE_PANEL_ID,
		action,
		args,
		title: "Notificação",
		fields: [{ id: "time", required: false, ...field }],
	});
}

function typedLength(interaction: ComponentInteraction, id: string, label: string): number | null {
	const value = formValue(interaction, id).trim();
	if (value === "") return null;

	const ms = parseDuration(value);
	if (ms === null) {
		throw new UserFacingError(
			`**${label}** pede uma duração, como \`30m\`, \`2h\` ou \`3d\`, ou pode ficar em branco.`,
		);
	}
	return ms;
}

const isoAfter = (from: number, ms: number): string => new Date(from + ms).toISOString();

/** Counted from when it goes up while it waits, and from now once it is up. */
const endLabel = (waiting: boolean): string => (waiting ? "Manter no ar por, depois de publicar" : "Tirar do ar em");

const relative = (iso: string): string => `<t:${String(Math.floor(Date.parse(iso) / 1_000))}:R>`;

function typed(interaction: ComponentInteraction): { title: string; body: string } {
	return { title: formValue(interaction, "title"), body: formValue(interaction, "body") };
}

function toneOf(value: string | undefined): NoticeTone {
	return NOTICE_TONES.find((tone) => tone === value) ?? "info";
}

export default defineButton({
	id: NOTICE_PANEL_ID,
	ownerOnly: true,

	async run(interaction, context) {
		// The panel is private to whoever ran it, and ownership is read from the env on every press as well.
		if (!context.client.isOwner(interaction.user.id)) {
			throw new UserFacingError("Só os donos do bot podem alterar as notificações dele.");
		}

		const ownerId = interaction.user.id;
		const [first = ""] = context.args;
		const board = async (note?: string): Promise<void> =>
			redrawPanel(
				interaction,
				await noticeBoardFor({ ownerId, readerId: pressedPrivately(interaction) ? ownerId : null }, note),
			);
		const editor = async (notice: Notice, shown: { note?: string; confirmingRemove?: boolean } = {}): Promise<void> => {
			const acks = pressedPrivately(interaction) ? await whoAcknowledged(context.client.users, notice.id) : undefined;
			await redrawPanel(
				interaction,
				noticeEditor({ notice, ...shown, ...(acks === undefined ? {} : { acks }) }, ownerId),
			);
		};

		switch (context.action) {
			case "new":
				if (interaction.isButton()) await interaction.showModal(noticeForm("create", [toneOf(first), ownerId]));
				return;

			case "create": {
				const now = Date.now();
				const startIn = typedLength(interaction, "start", "Publicar em");
				const keepFor = typedLength(interaction, "keep", "Manter no ar por");
				const startsAt = startIn === null ? now : now + startIn;
				const notice = await postNotice(
					{
						...typed(interaction),
						tone: toneOf(first),
						...(startIn === null ? {} : { startsAt: isoAfter(now, startIn) }),
						endsAt: keepFor === null ? null : isoAfter(startsAt, keepFor),
					},
					ownerId,
					new Date(now),
				);
				await board(
					startIn === null
						? "Publicada. Todo mundo fica sabendo depois do próximo comando e no painel."
						: `Agendada. Ela entra no ar ${relative(notice.publishedAt)} e todo mundo fica sabendo depois do próximo comando a partir daí.`,
				);
				return;
			}

			case "open":
				if (interaction.isStringSelectMenu()) await editor(await readNotice(interaction.values[0] ?? ""));
				return;

			case "edit":
				if (interaction.isButton()) {
					await interaction.showModal(noticeForm("save", [first, ownerId], await readNotice(first)));
				}
				return;

			case "save":
				await editor(await changeNotice(first, typed(interaction)), { note: "Salvo." });
				return;

			case "tone":
				await editor(await changeNotice(first, { tone: nextTone((await readNotice(first)).tone) }));
				return;

			case "again": {
				const waiting = isScheduled(await readNotice(first), new Date());
				await editor(await changeNotice(first, { notifyAgain: true }), {
					note: waiting
						? "Publicada. Todo mundo fica sabendo depois do próximo comando."
						: "Todo mundo fica sabendo de novo depois do próximo comando.",
				});
				return;
			}

			case "start":
				if (interaction.isButton()) {
					await interaction.showModal(
						timeForm("start-save", [first, ownerId], { label: "Publicar em", placeholder: START_PLACEHOLDER }),
					);
				}
				return;

			case "start-save": {
				const now = Date.now();
				const startIn = typedLength(interaction, "time", "Publicar em");
				await editor(
					await changeNotice(
						first,
						startIn === null ? { notifyAgain: true } : { startsAt: isoAfter(now, startIn) },
						new Date(now),
					),
					{ note: startIn === null ? "Publicada. Todo mundo fica sabendo depois do próximo comando." : "Movida." },
				);
				return;
			}

			case "end":
				if (interaction.isButton()) {
					const label = endLabel(isScheduled(await readNotice(first), new Date()));
					await interaction.showModal(timeForm("end-save", [first, ownerId], { label, placeholder: KEEP_PLACEHOLDER }));
				}
				return;

			case "end-save": {
				const now = Date.now();
				const current = await readNotice(first);
				const waiting = isScheduled(current, new Date(now));
				const keepFor = typedLength(interaction, "time", endLabel(waiting));
				const from = waiting ? Date.parse(current.publishedAt) : now;
				await editor(
					await changeNotice(first, { endsAt: keepFor === null ? null : isoAfter(from, keepFor) }, new Date(now)),
					{ note: keepFor === null ? "Ela fica no ar até você remover." : "Salvo." },
				);
				return;
			}

			case "remove":
			case "remove-no":
				await editor(await readNotice(first), { confirmingRemove: context.action === "remove" });
				return;

			case "remove-yes":
				await removeNotice(first);
				await board("Removida. Ninguém mais vê.");
				return;

			case "board":
				await board();
				return;
		}
	},
});
