import { type WelcomeSettings } from "@database/models/welcome.schema";
import { escapeMarkdown } from "@lib/format/format.util";
import { type WelcomeConfig } from "@lib/welcome/welcome.types";
import {
	DEFAULT_WELCOME_MESSAGE,
	fillTemplate,
	isWelcomeStyle,
	WELCOME_LIMITS,
	WELCOME_PLACEHOLDERS,
	type WelcomePlaceholder,
} from "@testify/shared";

/** The rules of the welcome system, with no Discord objects in sight. */

// Declared in `@testify/shared` so the dashboard's form validates against the same rules.
export { DEFAULT_WELCOME_MESSAGE, fillTemplate, isWelcomeStyle, WELCOME_LIMITS, WELCOME_PLACEHOLDERS };

const PLACEHOLDER_HELP: Record<WelcomePlaceholder, string> = {
	"{user}": "menciona a pessoa",
	"{username}": "o nome da pessoa, sem link",
	"{server}": "o nome deste servidor",
	"{count}": "quantos membros há agora",
};

export const PLACEHOLDER_LINE = `Variáveis: ${WELCOME_PLACEHOLDERS.map((token) => `\`${token}\` ${PLACEHOLDER_HELP[token]}`).join(" · ")}.`;

const CODE_OR_LINK = /(```[\s\S]*?```|`[^`\n]+`|https?:\/\/\S+)/;

/** Fills a template for Discord with names shown as written: escaped in the text, but not in code or a link, where an escape shows. */
export function fillPost(template: string, context: Parameters<typeof fillTemplate>[1]): string {
	const escaped = {
		...context,
		username: escapeMarkdown(context.username),
		serverName: escapeMarkdown(context.serverName),
	};
	return template
		.split(CODE_OR_LINK)
		.map((part, index) => fillTemplate(part, index % 2 === 1 ? context : escaped))
		.join("");
}

export type StoredWelcomeSettings = Omit<WelcomeSettings, "style" | "background"> & {
	style?: WelcomeSettings["style"];
	/** Its bytes are missing when it was read with `picture: false`. */
	background?: Partial<NonNullable<WelcomeSettings["background"]>> | null;
};

/** The English default saved before pt-BR; a manager's own words are never touched. */
const LEGACY_WELCOME_MESSAGE = "Welcome to **{server}**, {user}! You are member **{count}**.";

export function welcomeMessage(message: string): string {
	return message.trim() === LEGACY_WELCOME_MESSAGE ? DEFAULT_WELCOME_MESSAGE : message;
}

/** Folds the old `isEmbed` flag into the three-way style, so no other file knows it existed. */
export function normaliseWelcome(settings: StoredWelcomeSettings | null): WelcomeConfig | null {
	if (settings === null) return null;
	const { background = null } = settings;

	return {
		channelId: settings.channelId,
		message: welcomeMessage(settings.message),
		style: settings.style ?? (settings.isEmbed ? "embed" : "text"),
		hasBackground: background !== null && background.data?.byteLength !== 0,
	};
}

interface BackgroundCheck {
	ok: boolean;
	reason?: string;
}

export function checkBackground(file: {
	contentType: string | null;
	size: number;
	width?: number | null;
}): BackgroundCheck {
	if (!file.contentType?.startsWith("image/")) {
		return { ok: false, reason: "Isso não é uma imagem. Envie um PNG, JPG ou WebP." };
	}

	if (file.contentType.includes("gif")) {
		return {
			ok: false,
			reason: "GIFs animados não podem ser usados — o cartão é uma imagem parada. Tente um PNG ou JPG.",
		};
	}

	if (file.size > WELCOME_LIMITS.maxBackgroundBytes) {
		const megabytes = Math.round(WELCOME_LIMITS.maxBackgroundBytes / 1024 / 1024);
		return { ok: false, reason: `Essa imagem é grande demais. Mantenha abaixo de ${megabytes} MB.` };
	}

	return { ok: true };
}
