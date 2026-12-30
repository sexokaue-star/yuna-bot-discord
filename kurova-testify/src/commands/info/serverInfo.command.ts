import { defineCommand, inGuild } from "@core/command";
import { replyAsBuilt } from "@lib/discord";
import { userInfoLoading } from "@lib/info";
import { serverInfoCard } from "@lib/info/serverCards.util";

export default defineCommand({
	name: "serverinfo",
	description: "Displays information about this server.",
	category: "info",
	aliases: ["server", "guildinfo", "server-info", "info-servidor"],
	guildOnly: true,

	async run(interaction) {
		const guild = inGuild(interaction);
		await replyAsBuilt(interaction, userInfoLoading());
		const owner = await interaction.client.users.fetch(guild.ownerId).catch(() => null);
		await replyAsBuilt(
			interaction,
			serverInfoCard({
				guild,
				ownerName: owner?.username ?? guild.ownerId,
				viewerId: interaction.user.id,
				viewerName: interaction.user.username,
				viewerAvatar: interaction.user.displayAvatarURL({ size: 128 }),
			}),
		);
	},
});
