import { defineCommand } from "@core/command";
import { readProfileHistory } from "@database/repositories/profileHistoryRepository";
import { replyAsBuilt } from "@lib/discord";
import { recordProfileView, snapshotProfile, userInfoLoading, userInfoZanyCard } from "@lib/info";

export default defineCommand({
	name: "userinfo",
	description: "Shows information about a user.",
	category: "info",
	private: true,
	aliases: ["whois", "ui", "user-info", "info-usuario"],
	options: [{ name: "user", description: "The user to look up. Defaults to you.", type: "user" }],

	async run(interaction) {
		await replyAsBuilt(interaction, userInfoLoading());
		const picked = interaction.options.getUser("user") ?? interaction.user;
		const target = await picked.fetch(true).catch(() => picked);
		const member = interaction.guild ? await interaction.guild.members.fetch(target.id).catch(() => null) : null;
		await snapshotProfile(target, member).catch(() => undefined);
		await recordProfileView(target, interaction.user.id, interaction.guildId).catch(() => undefined);
		const rows = await readProfileHistory(target.id).catch(() => []);
		await replyAsBuilt(
			interaction,
			userInfoZanyCard({
				user: target,
				member,
				viewerId: interaction.user.id,
				viewerName: interaction.user.username,
				rows,
			}),
		);
	},
});
