import { PermissionFlagsBits } from "discord.js";
import { strings } from "@config/strings";
import { defineCommand, inTextChannel } from "@core/command";
import { UserFacingError } from "@core/errors";
import { reply, successEmbed } from "@lib/discord";
import { containsProfanity } from "@lib/moderation";

export default defineCommand({
	name: "impersonate",
	description: "Sends a message through a webhook that looks like another member.",
	category: "community",
	private: true,
	guildOnly: true,
	permissions: [PermissionFlagsBits.ManageWebhooks],
	botPermissions: [PermissionFlagsBits.ManageWebhooks],
	cooldown: 10_000,
	options: [
		{ name: "user", description: "Who to impersonate.", type: "user", required: true },
		{ name: "message", description: "What they should say.", type: "string", required: true, maxLength: 1_500 },
	],

	async run(interaction) {
		const channel = inTextChannel(interaction);
		if (!("createWebhook" in channel)) throw new UserFacingError("Não consigo criar um webhook neste canal.");

		const content = interaction.options.getString("message", true);
		if (containsProfanity(content)) throw new UserFacingError(strings.generic.profanity);

		const target = interaction.options.getUser("user", true);
		const member = interaction.guild ? await interaction.guild.members.fetch(target.id).catch(() => null) : null;

		const name = member?.displayName ?? target.username;
		if (/discord|clyde/i.test(name)) {
			throw new UserFacingError(
				"O Discord não deixa nenhum webhook usar um nome com `Discord` ou `Clyde`, e o dessa pessoa tem.",
			);
		}

		const webhook = await channel.createWebhook({
			name,
			reason: `Imitação solicitada por ${interaction.user.username}`,
		});

		try {
			await webhook.send({ content, avatarURL: target.displayAvatarURL(), allowedMentions: { parse: [] } });
		} finally {
			await webhook.delete(`Limpeza da imitação`).catch(() => null);
		}

		await reply(interaction, { embeds: [successEmbed("Mensagem enviada.")] });
	},
});
