import {
	type ActionRowBuilder,
	type APIEmbed,
	type APIMessageComponent,
	type ButtonBuilder,
	type ColorResolvable,
	ComponentType,
	ContainerBuilder,
	type EmbedBuilder,
	MediaGalleryBuilder,
	MediaGalleryItemBuilder,
	type MessageActionRowComponentBuilder,
	MessageFlags,
	MessageFlagsBitField,
	type MessageFlagsResolvable,
	SectionBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	TextDisplayBuilder,
	ThumbnailBuilder,
} from "discord.js";
import { type Category } from "@config/categories";
import { kvEmojiText } from "@config/emojis";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { truncate } from "@lib/format/format.util";

const MAX_COMPONENTS = 40;

/** Payloads a command built in a chosen format (a black embed, a welcome card) that must leave as built. */
const asBuilt = new WeakSet<object>();

export function markAsBuilt<T extends object>(payload: T): T {
	asBuilt.add(payload);
	return payload;
}

export function isAsBuilt(payload: unknown): boolean {
	return typeof payload === "object" && payload !== null && asBuilt.has(payload);
}
/** Discord caps all TextDisplay content in a V2 message at 4,000 characters; leave room for a tidy note. */
const MAX_TEXT = 3_900;

export const MAX_ALT_TEXT = 1_024;

/** What Discord counts: the component, everything inside it, and the button or picture beside a section. */
function componentCount(component: APIMessageComponent): number {
	const inside = "components" in component ? component.components : [];
	const beside = "accessory" in component ? 1 : 0;
	return inside.reduce((total, child) => total + componentCount(child), 1 + beside);
}

/** Wraps a container into a payload that is safe to `reply()`, `update()` or `send()`. */
export function containerMessage(container: ContainerBuilder): ContainerMessage {
	const count = componentCount(container.toJSON());
	if (count > MAX_COMPONENTS) {
		throw new Error(`A message holds ${String(MAX_COMPONENTS)} components, and this one has ${String(count)}.`);
	}
	return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

/** For a panel showing text somebody typed, which would otherwise ping whoever it names when posted in the open. */
export function withoutPings<Message extends object>(message: Message): Message & { allowedMentions: { parse: [] } } {
	return { ...message, allowedMentions: { parse: [] } };
}

export function text(markdown: string): TextDisplayBuilder {
	return new TextDisplayBuilder().setContent(kvEmojiText(markdown));
}

export function divider(options: { large?: boolean; spacer?: boolean } = {}): SeparatorBuilder {
	return new SeparatorBuilder()
		.setDivider(options.spacer !== true)
		.setSpacing(options.large === true ? SeparatorSpacingSize.Large : SeparatorSpacingSize.Small);
}

/** Text with a button on the right — the layout an embed cannot do. */
export function sectionWithButton(markdown: string, accessory: ButtonBuilder): SectionBuilder {
	return new SectionBuilder().addTextDisplayComponents(text(markdown)).setButtonAccessory(accessory);
}

/** Text with a small image on the right, for album art and avatars. */
export function sectionWithThumbnail(markdown: string, imageUrl: string, description?: string): SectionBuilder {
	const thumbnail = new ThumbnailBuilder().setURL(imageUrl);
	if (description !== undefined) thumbnail.setDescription(truncate(description, MAX_ALT_TEXT));

	return new SectionBuilder().addTextDisplayComponents(text(markdown)).setThumbnailAccessory(thumbnail);
}

/** One full-width image, for a drawn card; the description is what a screen reader says instead. */
export function gallery(imageUrl: string, description?: string): MediaGalleryBuilder {
	const item = new MediaGalleryItemBuilder().setURL(imageUrl);
	if (description !== undefined) item.setDescription(truncate(description, MAX_ALT_TEXT));

	return new MediaGalleryBuilder().addItems(item);
}

/**
 * A container with no accent colour, ever: `category` and `accent` are accepted so existing panels keep
 * compiling, but neither paints a stripe down its side. Colour belongs to embeds alone.
 */
export function container(options: {
	category?: Category;
	accent?: ColorResolvable | null | undefined;
	parts: ContainerPart[];
}): ContainerBuilder {
	const built = new ContainerBuilder();

	for (const part of options.parts) {
		if (part instanceof TextDisplayBuilder) built.addTextDisplayComponents(part);
		else if (part instanceof SectionBuilder) built.addSectionComponents(part);
		else if (part instanceof SeparatorBuilder) built.addSeparatorComponents(part);
		else if (part instanceof MediaGalleryBuilder) built.addMediaGalleryComponents(part);
		else built.addActionRowComponents(part);
	}

	return built;
}

/** An embed as built here, as Discord sent it back, or as a plain API object. */
export type EmbedLike = EmbedBuilder | APIEmbed | { data: APIEmbed };

interface EmbedShape {
	title: string | undefined;
	description: string | undefined;
	url: string | undefined;
	author: { name: string | undefined; url: string | undefined };
	fields: { name: string; value: string; inline?: boolean }[] | undefined;
	thumbnailUrl: string | undefined;
	imageUrl: string | undefined;
	footerText: string | undefined;
	timestamp: string | number | undefined;
}

function shapeOf(embed: EmbedLike): EmbedShape {
	const raw = ((embed as { data?: unknown }).data ?? embed) as Record<string, unknown>;
	const record = (value: unknown): Record<string, unknown> =>
		typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
	const str = (value: unknown): string | undefined => (typeof value === "string" && value !== "" ? value : undefined);
	const author = record(raw.author);
	const footer = record(raw.footer);
	const thumbnail = record(raw.thumbnail);
	const image = record(raw.image);
	const timestamp = raw.timestamp;

	return {
		title: str(raw.title),
		description: str(raw.description),
		url: str(raw.url),
		author: { name: str(author.name), url: str(author.url) },
		fields: Array.isArray(raw.fields)
			? (raw.fields as { name: string; value: string; inline?: boolean }[]).filter(
					(field) => typeof field.value === "string" && field.value.trim() !== "",
				)
			: undefined,
		thumbnailUrl: str(thumbnail.url),
		imageUrl: str(image.url),
		footerText: str(footer.text),
		timestamp: typeof timestamp === "string" || typeof timestamp === "number" ? timestamp : undefined,
	};
}

/** A title or author name is plain text in an embed; as Markdown it must not be able to start a link of its own. */
function linkText(value: string): string {
	return value.replaceAll("[", "\\[").replaceAll("]", "\\]");
}

function linked(value: string, url: string | undefined): string {
	return url !== undefined && /^https?:\/\//.test(url) ? `[${linkText(value)}](${url})` : value;
}

/** An embed in three bands — heading, fields, small print — so the container can rule lines between them. */
function embedSections(shape: EmbedShape): { head: string; fields: string; footer: string } {
	const head: string[] = [];
	if (shape.author.name !== undefined) head.push(`-# ${linked(shape.author.name, shape.author.url)}`);
	if (shape.title !== undefined) head.push(`## ${linked(shape.title, shape.url)}`);
	if (shape.description !== undefined) head.push(shape.description);

	// Inline fields stay inline: label and value on one line, neighbours sharing it, as an embed laid them out.
	const fieldLines: string[] = [];
	let inlineRun: string[] = [];
	const flushInline = (): void => {
		if (inlineRun.length > 0) fieldLines.push(inlineRun.join("  •  "));
		inlineRun = [];
	};
	for (const field of shape.fields ?? []) {
		const name = field.name.trim();
		const labelled = name === "" || name === "\u200b" ? field.value : `**${name}:** ${field.value}`;
		if (field.inline === true && !field.value.includes("\n")) {
			if (inlineRun.length === 3 || inlineRun.join("  •  ").length + labelled.length > 110) flushInline();
			inlineRun.push(labelled);
		} else {
			flushInline();
			fieldLines.push(name === "" || name === "\u200b" ? field.value : `**${name}**\n${field.value}`);
		}
	}
	flushInline();
	const fields = fieldLines;

	const stamp =
		shape.timestamp === undefined
			? undefined
			: Math.floor((typeof shape.timestamp === "number" ? shape.timestamp : Date.parse(shape.timestamp)) / 1_000);
	const shownStamp = stamp !== undefined && Number.isFinite(stamp) ? `<t:${String(stamp)}:f>` : undefined;
	const footer = [shape.footerText, shownStamp].filter((part) => part !== undefined).join(" • ");

	return {
		head: head.join("\n\n"),
		fields: fields.join("\n\n"),
		footer: footer === "" ? "" : `-# ${footer}`,
	};
}

function embedMarkdown(shape: EmbedShape): string {
	const { head, fields, footer } = embedSections(shape);
	return [head, fields, footer].filter((part) => part !== "").join("\n\n");
}

type Row = ActionRowBuilder<MessageActionRowComponentBuilder>;

/**
 * One container holding what an embed (or several, plus any message content) said: author and title as
 * headings, fields as bold-labelled lines, thumbnail beside the text, image as a gallery, footer as small print,
 * and the caller's action rows inside the container, where V2 requires them to live.
 */
export function embedContainer(
	embeds: readonly EmbedLike[],
	rows: readonly Row[] = [],
	content?: string,
	accent?: ColorResolvable | null | undefined,
): ContainerBuilder {
	const shapes = embeds.map(shapeOf);
	const budget = Math.max(400, Math.floor(MAX_TEXT / Math.max(1, shapes.length + (content ? 1 : 0))));

	const build = (withMedia: boolean, merged: boolean): ContainerBuilder => {
		const parts: ContainerPart[] = [];
		if (content !== undefined && content !== "") parts.push(text(truncate(content, budget)));

		if (merged) {
			const all = shapes
				.map(embedMarkdown)
				.filter((part) => part !== "")
				.join("\n\n");
			if (all !== "") parts.push(text(truncate(all, MAX_TEXT - (content ? budget : 0))));
		} else {
			for (const shape of shapes) {
				const sections = embedSections(shape);
				let remaining = budget;
				const head = truncate(sections.head, remaining);
				remaining -= head.length;
				const fields = truncate(sections.fields, Math.max(0, remaining));
				remaining -= fields.length;
				const footer = truncate(sections.footer, Math.max(0, remaining));

				const bands: ContainerPart[] = [];
				if (head !== "") {
					bands.push(
						withMedia && shape.thumbnailUrl !== undefined
							? sectionWithThumbnail(head, shape.thumbnailUrl, shape.title)
							: text(head),
					);
				}
				if (fields !== "") {
					if (bands.length > 0) bands.push(divider());
					bands.push(text(fields));
				}
				if (footer !== "") {
					if (bands.length > 0) bands.push(divider());
					bands.push(text(footer));
				}
				parts.push(...(bands.length > 0 ? bands : [text("\u200b")]));
				if (withMedia && shape.imageUrl !== undefined) parts.push(gallery(shape.imageUrl, shape.title));
			}
		}

		if (parts.length === 0) parts.push(text("\u200b"));
		parts.push(...rows);
		return container({ accent, parts });
	};

	// Ten embeds with pictures and five button rows pass Discord's 40-component cap; shed media, then merge text.
	for (const attempt of [build(true, false), build(false, false), build(false, true)]) {
		if (componentCount(attempt.toJSON()) <= MAX_COMPONENTS) return attempt;
	}
	return build(false, true);
}

function isRow(component: unknown): component is Row {
	if (typeof component !== "object" || component === null) return false;
	const data = (component as { data?: { type?: number }; type?: number }).data;
	return data?.type === ComponentType.ActionRow || (component as { type?: number }).type === ComponentType.ActionRow;
}

/**
 * Rewrites a message payload that carries `content` and/or `embeds` into the same message as a Components V2
 * container, preserving files, action rows (moved inside), ephemeral and every other option. Payloads that are
 * already V2, carry a poll or stickers (which V2 cannot hold), or say nothing at all are returned untouched.
 *
 * Mentions: embed text never pinged, so converted embeds ping nobody unless the caller named `allowedMentions`
 * itself; user mentions in the original `content`, which did ping, keep pinging.
 */
/**
 * What `containerPayload` hands back: the caller's other options, no `content` or `embeds`, the container,
 * and flags carrying IsComponentsV2 (plus whatever the caller set, such as Ephemeral, which every send door that
 * accepts the caller's own flags accepts alongside it).
 */
export type ConvertedPayload<T extends object> = Omit<T, "content" | "embeds" | "components" | "flags"> & {
	components: ContainerBuilder[];
	flags: MessageFlags.IsComponentsV2;
};

export function containerPayload<T extends object>(
	options: T,
	convert: { accent?: ColorResolvable | null | undefined } = {},
): ConvertedPayload<T> {
	const payload = options as Record<string, unknown>;
	if ("poll" in payload || "stickers" in payload) return options as unknown as ConvertedPayload<T>;

	const flags = new MessageFlagsBitField((payload.flags ?? 0) as MessageFlagsResolvable);
	if (flags.has(MessageFlags.IsComponentsV2)) return options as unknown as ConvertedPayload<T>;

	const embeds = Array.isArray(payload.embeds) ? (payload.embeds as EmbedLike[]) : [];
	const content = typeof payload.content === "string" && payload.content !== "" ? payload.content : undefined;
	if (embeds.length === 0 && content === undefined) return options as unknown as ConvertedPayload<T>;

	const components: unknown[] = Array.isArray(payload.components) ? payload.components : [];
	const rows = components.filter(isRow);
	const rest = components.filter((component) => !isRow(component));

	const { content: _content, embeds: _embeds, components: _components, flags: _flags, ...kept } = payload;
	const converted: Record<string, unknown> = {
		...kept,
		components: [embedContainer(embeds, rows, content, convert.accent), ...rest],
		flags: flags.remove(MessageFlags.SuppressEmbeds).add(MessageFlags.IsComponentsV2).bitfield,
	};

	if (embeds.length > 0 && payload.allowedMentions === undefined) {
		const pinged = content === undefined ? [] : [...content.matchAll(/<@!?(\d+)>/g)].map((match) => match[1]!);
		converted.allowedMentions = { parse: [], ...(pinged.length > 0 ? { users: [...new Set(pinged)] } : {}) };
	}

	return converted as unknown as ConvertedPayload<T>;
}
