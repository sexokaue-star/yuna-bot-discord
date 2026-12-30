import { strings } from "@config/strings";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { recordTransaction } from "@database/repositories/economyExtrasRepository";
import { requireAccount, withdraw } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { amountPanel, balanceFields, economyEmbed } from "@lib/economy";
import { formatNumber, resolveAmount } from "@lib/format";

export default defineCommand({
	name: "withdraw",
	description: "Moves money from the bank into your wallet.",
	category: "economy",
	private: true,
	aliases: ["with"],
	guildOnly: true,
	options: [{ name: "amount", description: "An amount, or `all`. Leave blank to pick from buttons.", type: "string" }],

	async run(interaction) {
		const guild = inGuild(interaction);
		const account = await requireAccount(guild.id, interaction.user.id);
		const typed = interaction.options.getString("amount");

		if (typed === null) {
			await replyAsBuilt(interaction, amountPanel("wit", account, interaction.user.id, "command", interaction.user));
			return;
		}

		const amount = resolveAmount(typed, account.bank);

		const updated = await withdraw(guild.id, interaction.user.id, amount);
		if (!updated) throw new UserFacingError(strings.economy.insufficientBank(amount - account.bank));

		await recordTransaction(guild.id, interaction.user.id, { kind: "withdraw", amount: -amount });
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: interaction.user,
					tone: "success",
					title: "✅ Sacado",
					description: `Você sacou **${formatNumber(amount)}** coins.`,
					fields: balanceFields(updated),
					subtext: ["Use `/saldo` para ver tudo de novo."],
				}),
			],
		});
	},
});
