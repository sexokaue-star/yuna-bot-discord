import { type ColorResolvable } from "discord.js";
import { CATEGORIES, type Category } from "@config/categories";
import { arrowEmoji, KV_EMOJIS } from "@config/emojis";

export const theme = {
	/** The only place a colour is written. Everything else names one of these. */
	colours: {
		default: "#000000",
		error: "Red",
		success: "Green",
		warning: "Yellow",
		info: "#c0c0c0",
		audit: "#808080",
		/** A moderator acted, rather than something merely changing. */
		severe: "DarkRed",
		/** Something left or ran out, which is neither a success nor a failure. */
		notice: "#c0c0c0",
	} satisfies Record<string, ColorResolvable>,

	/** Emojis personalizados cinza da Kurova; setas personalizadas. */
	emoji: {
		error: KV_EMOJIS.erro,
		success: KV_EMOJIS.sucesso,
		warning: KV_EMOJIS.aviso,
		info: KV_EMOJIS.info,
		arrow: "➜",
		auditLog: KV_EMOJIS.log,
		confetti: KV_EMOJIS.presente,
		counting: KV_EMOJIS.grafico,
		moderation: KV_EMOJIS.moderacao,
		verify: KV_EMOJIS.chave,
		first: "⏮️",
		get previous() { return arrowEmoji("previous"); },
		get next() { return arrowEmoji("next"); },
		last: "⏭️",
		tick: KV_EMOJIS.sucesso,
		maintenance: KV_EMOJIS.engrenagem,
	},
} as const;

export function categoryColour(category: Category): ColorResolvable {
	return CATEGORIES[category].colour;
}
