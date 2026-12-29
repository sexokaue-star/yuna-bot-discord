import { defineCommand } from "@core/command";
import { reply } from "@lib/discord";
import { recordProfileView, snapshotProfile, userInfoCard } from "@lib/info";

export default defineCommand({
	name: "userinfo",
	description: "Shows information about a user.",
	category: "info",
	private: true,
	aliases: ["whois", "ui", "user-info", "info-usuario"],
	options: [{ name: "user", description: "The user to look up. Defaults to you.", type: "user" }],

	async run(interaction) {
		const target = interaction.options.getUser("user") ?? interaction.user;
		const member = interaction.guild ? await interaction.guild.members.fetch(target.id).catch(() => null) : null;

		await snapshotProfile(target, member).catch(() => undefined);
		await recordProfileView(target, interaction.user.id, interaction.guildId).catch(() => undefined);
		await reply(interaction, userInfoCard(target, member, interaction.user.id));
	},
});
