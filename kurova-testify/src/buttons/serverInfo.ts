import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { userInfoLoading } from "@lib/info";
import { serverInfoScreenCard, type ServerInfoScreen } from "@lib/info/serverCards.util";

const SCREENS = new Set(["info", "roles", "channels", "roleMembers", "emojis", "stickers", "boosters", "permissions"]);

export default defineButton({
	id: "serverinfo",
	ownerOnly: true,
	async run(interaction, { args, client }) {
		if (!interaction.isStringSelectMenu() || !interaction.guild) return;
		const guildId = args[0];
		if (guildId !== interaction.guild.id) throw new UserFacingError("Esse menu não é mais válido.");
		await interaction.update(userInfoLoading(true));
		const guild = interaction.guild;
		if (guild.members.cache.size < guild.memberCount) await guild.members.fetch().catch(() => null);
		const owner = await client.users.fetch(guild.ownerId).catch(() => null);
		const picked = interaction.values[0] ?? "info";
		const screen = (SCREENS.has(picked) ? picked : "info") as ServerInfoScreen;
		await interaction.editReply(
			serverInfoScreenCard(
				{
					guild,
					ownerName: owner?.username ?? guild.ownerId,
					viewerId: interaction.user.id,
					viewerName: interaction.user.username,
					viewerAvatar: interaction.user.displayAvatarURL({ size: 128 }),
				},
				screen,
			),
		);
	},
});
