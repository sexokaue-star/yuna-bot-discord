import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { requireAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { balanceMessage, claimMonthly } from "@lib/economy";

export default defineCommand({
	name: "monthly",
	description: "Claims your monthly reward.",
	category: "economy",
	private: true,
	guildOnly: true,

	async run(interaction) {
		const guild = inGuild(interaction);
		const result = await claimMonthly(guild.id, interaction.user.id);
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
