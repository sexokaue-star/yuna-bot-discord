import { type APIEmbedField, type EmbedBuilder, type User } from "discord.js";
import { theme } from "@config/theme";
import { embed } from "@lib/discord/embeds.util";
import { formatNumber } from "@lib/format/format.util";

/**
 * Economy answers are coloured embeds, Zany-style, never containers: gold for the balance itself,
 * green for a gain, yellow for a warning and red for a refusal that cost something. Callers send
 * them with `replyAsBuilt` so the send boundary does not convert them back into a container.
 */

export type EconomyTone = "gold" | "success" | "warning" | "error";

const TONES = {
	gold: "Gold",
	success: theme.colours.success,
	warning: theme.colours.warning,
	error: theme.colours.error,
} as const;

export interface EconomyEmbedOptions {
	user?: Pick<User, "username" | "displayAvatarURL">;
	title?: string;
	description?: string;
	tone?: EconomyTone;
	fields?: APIEmbedField[];
	/** Small `-#` lines under the description, the way Zany tucks the fine print away. */
	subtext?: string[];
	thumbnail?: string;
	image?: string;
	footer?: string;
}

export function economyEmbed(options: EconomyEmbedOptions): EmbedBuilder {
	const lines = [
		...(options.description === undefined ? [] : [options.description]),
		...(options.subtext ?? []).map((line) => `-# ${line}`),
	];
	return embed({
		colour: TONES[options.tone ?? "gold"],
		...(options.user === undefined
			? {}
			: { author: { name: options.user.username, iconURL: options.user.displayAvatarURL?.() } }),
		...(options.title === undefined ? {} : { title: options.title }),
		...(lines.length === 0 ? {} : { description: lines.join("\n") }),
		...(options.fields === undefined ? {} : { fields: options.fields }),
		...(options.thumbnail === undefined ? {} : { thumbnail: options.thumbnail }),
		...(options.image === undefined ? {} : { image: options.image }),
		footer: options.footer ?? "Kurova • Economia",
	});
}

/** Carteira, Banco and Total side by side, as `/saldo` shows them. */
export function balanceFields(balances: { wallet?: number | undefined; bank?: number | undefined }): APIEmbedField[] {
	const wallet = balances.wallet ?? 0;
	const bank = balances.bank ?? 0;
	return [
		{ name: "Carteira", value: `**${formatNumber(wallet)}** coins`, inline: true },
		{ name: "Banco", value: `**${formatNumber(bank)}** coins`, inline: true },
		{ name: "Total", value: `**${formatNumber(wallet + bank)}** coins`, inline: true },
	];
}
