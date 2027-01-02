import { defineCommand } from "@core/command";
import { readProfileHistory } from "@database/repositories/profileHistoryRepository";
import { replyAsBuilt } from "@lib/discord";
import {
	findBoostMember,
	nivelBoost,
	recordProfileView,
	snapshotProfile,
	userInfoLoading,
	userInfoZanyCard,
} from "@lib/info";

export default defineCommand({
	name: "userinfo",
	description: "Shows information about a user.",
	category: "info",
	aliases: ["whois", "ui", "user-info", "info-usuario"],
	options: [{ name: "user", description: "The user to look up. Defaults to you.", type: "user" }],

	async run(interaction, client) {
		await replyAsBuilt(interaction, userInfoLoading());
		const picked = interaction.options.getUser("user") ?? interaction.user;
		const target = await picked.fetch(true).catch(() => picked);
		const member = interaction.guild ? await interaction.guild.members.fetch(target.id).catch(() => null) : null;
		const boostMember = await findBoostMember(client, target.id, member).catch(() => member);
		await snapshotProfile(target, member).catch(() => undefined);
		await recordProfileView(target, interaction.user.id, interaction.guildId).catch(() => undefined);
		const rows = await readProfileHistory(target.id).catch(() => []);
		await replyAsBuilt(
			interaction,
			userInfoZanyCard({
				user: target,
				member,
				boostMember,
				boost: nivelBoost(boostMember?.premiumSince),
				viewerId: interaction.user.id,
				viewerName: interaction.user.username,
				rows,
			}),
		);
	},
});
