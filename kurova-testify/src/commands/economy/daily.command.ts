import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { requireAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { balanceMessage, claimDaily } from "@lib/economy";

export default defineCommand({
	name: "daily",
	description: "Claims your daily reward.",
	category: "economy",
	private: true,
	guildOnly: true,
	aliases: ["diario"],

	async run(interaction) {
		const guild = inGuild(interaction);
		const result = await claimDaily(guild.id, interaction.user.id);
		if (!result.claimed) throw new UserFacingError(result.message);

		const account = await requireAccount(guild.id, interaction.user.id);
		// Drawing the saldo card can outlast Discord's three-second window.
		await interaction.deferReply();
		await replyAsBuilt(
			interaction,
			await balanceMessage(account, interaction.user, interaction.user.id, result.message),
		);
	},
});
