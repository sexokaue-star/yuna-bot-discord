import { z } from "zod";
import { snowflake } from "./schemas";
import { plainText } from "./text";
import { WELCOME_LIMITS } from "./welcome";

export const GOODBYE_STYLES = ["text", "embed", "container"] as const;

export type GoodbyeStyle = (typeof GOODBYE_STYLES)[number];

export const DEFAULT_GOODBYE_MESSAGE = "**{username}** saiu de **{server}**. Agora somos **{count}**.";

export interface GoodbyeSettings {
	enabled: boolean;
	channelId: string | null;
	message: string;
	style: GoodbyeStyle;
	/** False when the bot cannot post in the channel. */
	canSend: boolean;
}

export const goodbyePatch = z
	.object({
		enabled: z.boolean().optional(),
		channelId: snowflake.nullable().optional(),
		message: plainText(1, WELCOME_LIMITS.maxMessage).optional(),
		style: z.enum(GOODBYE_STYLES).optional(),
	})
	.refine((patch) => Object.values(patch).some((value) => value !== undefined), "nothing to change");

export type GoodbyePatch = z.infer<typeof goodbyePatch>;
