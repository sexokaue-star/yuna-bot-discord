import { MessageFlags } from "discord.js";
import { defineCommand, inGuild } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { getUserLevel } from "@database/repositories/levelRepository";
import { replyAsBuilt } from "@lib/discord";
import { jobsPanel, professionById } from "@lib/economy";

export default defineCommand({
	name: "trabalhos",
	description: "Veja as profissões e escolha a sua",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const guild = inGuild(interaction);
		const account = await getAccount(interaction.user.id);
		const level = (await getUserLevel(guild.id, interaction.user.id))?.level ?? 0;
		const panel = jobsPanel({
			level,
			currentId: professionById(account.profession).id,
			ownerId: interaction.user.id,
			botAvatarUrl: (interaction.client.user ?? interaction.user).displayAvatarURL({ size: 128 }),
		});
		await replyAsBuilt(interaction, { ...panel, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
	},
});
