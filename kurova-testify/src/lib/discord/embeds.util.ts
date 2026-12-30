import { type APIEmbedField, type ColorResolvable, EmbedBuilder } from "discord.js";
import { CATEGORIES, type Category } from "@config/categories";
import { LIMITS } from "@config/constants";
import { theme } from "@config/theme";
import { botName } from "@core/brand";
import { truncate } from "@lib/format/format.util";

interface EmbedOptions {
	category?: Category | undefined;
	colour?: ColorResolvable | undefined;
	title?: string | undefined;
	description?: string | undefined;
	url?: string | undefined;
	fields?: APIEmbedField[] | undefined;
	thumbnail?: string | undefined;
	image?: string | undefined;
	footer?: string | undefined;
	footerIcon?: string | undefined;
	author?: { name: string; iconURL?: string | undefined; url?: string | undefined } | undefined;
	timestamp?: boolean | undefined;
}

/**
 * Every embed comes from here, and embeds are the one message shape that carries colour: an explicit `colour`
 * wins, then the category's, then the default. Most are converted into a colourless Components V2 container at
 * the send boundary (`containerPayload`); the colour shows on the ones sent as embeds.
 */
export function embed(options: EmbedOptions): EmbedBuilder {
	const builder = new EmbedBuilder().setColor(
		options.colour ?? (options.category === undefined ? theme.colours.default : CATEGORIES[options.category].colour),
	);

	if (written(options.title)) builder.setTitle(truncate(options.title, LIMITS.embedTitle));
	if (written(options.description)) builder.setDescription(truncate(options.description, LIMITS.embedDescription));
	if (options.url !== undefined) builder.setURL(options.url);
	// Discord refuses the whole message for one field with nothing in it, so a field with no value is left out.
	if (options.fields !== undefined) {
		builder.addFields(...options.fields.filter((field) => written(field.value)).map(clampField));
	}
	if (options.thumbnail !== undefined) builder.setThumbnail(options.thumbnail);
	if (options.image !== undefined) builder.setImage(options.image);

	if (options.author && written(options.author.name)) {
		builder.setAuthor({
			name: truncate(options.author.name, LIMITS.embedTitle),
			...(options.author.iconURL !== undefined ? { iconURL: options.author.iconURL } : {}),
			...(options.author.url !== undefined ? { url: options.author.url } : {}),
		});
	}

	builder.setFooter({
		// Discord rejects an empty footer, so a blank string falls back to the name.
		text: truncate(written(options.footer) ? options.footer : botName(), LIMITS.embedTitle),
		...(options.footerIcon !== undefined ? { iconURL: options.footerIcon } : {}),
	});

	if (options.timestamp !== false) builder.setTimestamp();

	return builder;
}

/** discord.js throws on an empty title, description or author, and a name or a remote server's text can be empty. */
function written(text: string | undefined): text is string {
	return text !== undefined && text.trim() !== "";
}

function clampField(field: APIEmbedField): APIEmbedField {
	return {
		...field,
		// A zero-width space, which is how a field is given no heading.
		name: written(field.name) ? truncate(field.name, LIMITS.embedTitle) : "\u200b",
		value: truncate(field.value, LIMITS.embedFieldValue),
	};
}

export function errorEmbed(message: string): EmbedBuilder {
	return embed({ colour: theme.colours.error, description: `${theme.emoji.error} ${message}` });
}

/** A refusal with a heading is a state rather than a mistake, so it reads as a warning rather than an error. */
export function refusalEmbed(
	refusal:
		string | { title: string; message: string; fields?: { name: string; value: string }[]; tone?: "notice" | "error" },
): EmbedBuilder {
	if (typeof refusal === "string") return errorEmbed(refusal);
	return embed({
		colour: refusal.tone === "error" ? theme.colours.error : theme.colours.warning,
		title: refusal.title,
		description: refusal.message,
		...(refusal.fields === undefined ? {} : { fields: refusal.fields }),
	});
}

export function successEmbed(message: string): EmbedBuilder {
	return embed({ colour: theme.colours.success, description: `${theme.emoji.success} ${message}` });
}

export function warningEmbed(message: string): EmbedBuilder {
	return embed({ colour: theme.colours.warning, description: `${theme.emoji.warning} ${message}` });
}

/** Puts "Page 2 of 5" in front of whatever the footer already says. */
export function withPageFooter(builder: EmbedBuilder, page: number, total: number): EmbedBuilder {
	const { text: existing, icon_url: iconURL } = builder.data.footer ?? {};
	const pageText = `Página ${page + 1} de ${Math.max(1, total)}`;
	return builder.setFooter({
		text: existing ? `${pageText} • ${existing}` : pageText,
		...(iconURL === undefined ? {} : { iconURL }),
	});
}
