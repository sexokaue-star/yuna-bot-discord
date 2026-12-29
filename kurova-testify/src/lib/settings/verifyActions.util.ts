import { ButtonStyle, type Guild, PermissionFlagsBits } from "discord.js";
import { type BotLanguage } from "@config/languages";
import { theme } from "@config/theme";
import { customId } from "@core/button";
import { UserFacingError } from "@core/errors";
import { requirePostable } from "@lib/discord/channels.util";
import { button, row } from "@lib/discord/components.util";
import { containerPayload } from "@lib/discord/containers.util";
import { embed } from "@lib/discord/embeds.util";
import { type VerifyConfig } from "@lib/settings/settings.types";

/** What the Discord panel and the dashboard both do to verification, so neither can drift from the other. */

/** Discord refuses a role at or above the bot's own, and says nothing until the moment it has to grant it. */
export function roleTooHigh(guild: Guild, roleId: string | null): boolean {
	if (roleId === null) return false;

	const role = guild.roles.cache.get(roleId);
	const me = guild.members.me;
	if (role === undefined || me === null) return false;

	return role.managed || role.position >= me.roles.highest.position;
}

/** Posts the public panel, or edits the one already there, and answers with the message it left behind. */
export async function publishVerifyPanel(
	guild: Guild,
	config: VerifyConfig,
	language: BotLanguage = "en",
): Promise<string> {
	if (config.channelId === null) throw new UserFacingError("Escolha um canal primeiro.");

	const channel = await guild.channels.fetch(config.channelId).catch(() => null);
	if (channel?.isSendable() !== true || !channel.isTextBased()) {
		throw new UserFacingError("Não consigo mais postar nesse canal. Escolha outro.");
	}
	// Access can be taken away after the channel was picked, and Discord would refuse the post with "Missing Access".
	requirePostable(channel, language, [PermissionFlagsBits.EmbedLinks]);

	const icon = guild.iconURL();
	const payload = containerPayload({
		embeds: [
			embed({
				category: "settings",
				title: `${theme.emoji.verify} Verificação`,
				description: config.message,
				...(icon === null ? {} : { thumbnail: icon }),
			}),
		],
		components: [
			row(
				button({
					id: customId("verify", "start"),
					label: "Verificar",
					emoji: theme.emoji.verify,
					style: ButtonStyle.Success,
				}),
			),
		],
	});

	if (config.messageId !== null) {
		const existing = await channel.messages.fetch(config.messageId).catch(() => null);
		if (existing !== null) {
			await existing.edit(payload);
			return existing.id;
		}
	}

	return (await channel.send(payload)).id;
}
