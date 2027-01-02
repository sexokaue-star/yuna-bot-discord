import { defineCommand } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { buildInvestirMessage } from "@lib/economy";

export default defineCommand({
	name: "investir",
	description: "Invista suas moedas na bolsa da Kurova",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const account = await getAccount(interaction.user.id);
		await replyAsBuilt(
			interaction,
			buildInvestirMessage(account, {
				ownerId: interaction.user.id,
				avatarUrl: interaction.client.user?.displayAvatarURL({ size: 128 }) ?? null,
			}),
		);
	},
});
