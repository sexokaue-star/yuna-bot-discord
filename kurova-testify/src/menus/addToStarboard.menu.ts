import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { defineContextMenu } from "@core/contextMenu";
import { containerPayload, successEmbed } from "@lib/discord";
import { channelUrl } from "@lib/format";
import { addToStarboard, STARBOARD_COMMAND } from "@lib/starboard";

export default defineContextMenu({
	name: "Add to starboard",
	description: "Coloca uma mensagem no quadro de estrelas, não importa quantas estrelas ela tenha.",
	type: "message",
	switchedBy: STARBOARD_COMMAND,
	permissions: [PermissionFlagsBits.ManageMessages],

	async run(interaction) {
		const { channelId, messageId } = await addToStarboard(interaction.targetMessage);
		const link = channelUrl(interaction.guildId, channelId, messageId);

		await interaction.reply(
			containerPayload({
				embeds: [successEmbed(`Ela está no quadro em <#${channelId}>: ${link}`)],
				flags: MessageFlags.Ephemeral,
			}),
		);
	},
});
