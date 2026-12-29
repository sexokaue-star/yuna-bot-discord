import { ComponentType, EmbedBuilder } from "discord.js";
import { theme } from "@config/theme";
import { defineButton } from "@core/button";
import { ERROR_TRIAGE_ID, isTriageState, triageRow } from "@lib/bot";
import {
	container,
	containerMessage,
	containerPayload,
	type ContainerPart,
	gallery,
	sectionWithThumbnail,
	text,
} from "@lib/discord";
import { truncate } from "@lib/format";

/** The words and pictures an error post already shows, read back out of its black container. */
function shownIn(component: unknown, found: { texts: string[]; thumbnail: string | null; images: string[] }): void {
	if (typeof component !== "object" || component === null) return;
	const node = component as {
		type?: number;
		content?: string;
		components?: unknown[];
		accessory?: unknown;
		media?: { url?: string };
		items?: { media?: { url?: string } }[];
	};

	if (node.type === ComponentType.TextDisplay && typeof node.content === "string") found.texts.push(node.content);
	if (node.type === ComponentType.Thumbnail && typeof node.media?.url === "string") found.thumbnail = node.media.url;
	if (node.type === ComponentType.MediaGallery) {
		for (const item of node.items ?? []) {
			if (typeof item.media?.url === "string") found.images.push(item.media.url);
		}
	}
	for (const child of node.components ?? []) shownIn(child, found);
	if (node.accessory !== undefined) shownIn(node.accessory, found);
}

export default defineButton({
	id: ERROR_TRIAGE_ID,

	async run(interaction, context) {
		if (!interaction.isButton() || !isTriageState(context.action)) return;

		const state = { pending: "pendente", solved: "resolvido", unsolved: "não resolvido" }[context.action];
		const marked = `-# Marcado como ${state} por ${interaction.user.username}`;
		const original = interaction.message.embeds[0];

		// A report posted before the black containers still carries its embed; a newer one is read back as text.
		if (original !== undefined) {
			const updated = EmbedBuilder.from(original)
				.setColor(theme.colours.default)
				.setFooter({ text: `Marcado como ${state} por ${interaction.user.username}` });

			await interaction.update(containerPayload({ embeds: [updated], components: [triageRow(context.action)] }));
			return;
		}

		const found: { texts: string[]; thumbnail: string | null; images: string[] } = {
			texts: [],
			thumbnail: null,
			images: [],
		};
		for (const component of interaction.message.components) shownIn(component.toJSON(), found);
		if (found.texts.length === 0) return;

		const body = truncate(
			found.texts
				.filter((line) => !line.startsWith("-# Marcado como ") && !line.startsWith("-# Marked as "))
				.join("\n\n"),
			3_800,
		);
		const parts: ContainerPart[] = [
			found.thumbnail === null ? text(body) : sectionWithThumbnail(body, found.thumbnail),
			...found.images.map((url) => gallery(url)),
			text(marked),
			triageRow(context.action),
		];

		await interaction.update(containerMessage(container({ parts })));
	},
});
