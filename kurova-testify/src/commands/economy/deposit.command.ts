import { strings } from "@config/strings";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { recordTransaction } from "@database/repositories/economyExtrasRepository";
import { deposit, requireAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { amountPanel, balanceFields, economyEmbed } from "@lib/economy";
import { formatNumber, resolveAmount } from "@lib/format";

export default defineCommand({
	name: "deposit",
	description: "Moves money from your wallet into the bank.",
	category: "economy",
	private: true,
	aliases: ["dep"],
	guildOnly: true,
	options: [{ name: "amount", description: "An amount, or `all`. Leave blank to pick from buttons.", type: "string" }],

	async run(interaction) {
		const guild = inGuild(interaction);
		const account = await requireAccount(guild.id, interaction.user.id);
		const typed = interaction.options.getString("amount");

		if (typed === null) {
			await replyAsBuilt(interaction, amountPanel("dep", account, interaction.user.id, "command", interaction.user));
			return;
		}

		const amount = resolveAmount(typed, account.wallet);

		const updated = await deposit(guild.id, interaction.user.id, amount);
		if (!updated) throw new UserFacingError(strings.economy.insufficientWallet(amount - account.wallet));

		await recordTransaction(guild.id, interaction.user.id, { kind: "deposit", amount });
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: interaction.user,
					tone: "success",
					title: "✅ Depositado",
					description: `Você depositou **${formatNumber(amount)}** coins.`,
					fields: balanceFields(updated),
					subtext: ["Use `/saldo` para ver tudo de novo."],
				}),
			],
		});
	},
});
