import { ECONOMY } from "@config/constants";
import { strings } from "@config/strings";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { recordTransaction } from "@database/repositories/economyExtrasRepository";
import { requireAccount, transfer } from "@database/repositories/economyRepository";
import { personText, replyAsBuilt } from "@lib/discord";
import { balanceFields, economyEmbed } from "@lib/economy";
import { formatNumber, resolveAmount } from "@lib/format";

export default defineCommand({
	name: "transfer",
	description: "Sends money from your wallet to someone else.",
	category: "economy",
	aliases: ["transferir", "pagar"],
	guildOnly: true,
	cooldown: 5_000,
	options: [
		{ name: "user", description: "Who to pay.", type: "user", required: true },
		{ name: "amount", description: "An amount, or `all`.", type: "string", required: true },
	],

	async run(interaction) {
		const guild = inGuild(interaction);
		const target = interaction.options.getUser("user", true);

		if (target.id === interaction.user.id) throw new UserFacingError(strings.economy.selfTarget);
		if (target.bot) throw new UserFacingError(strings.economy.botTarget);

		const account = await requireAccount(guild.id, interaction.user.id);
		const amount = resolveAmount(interaction.options.getString("amount", true), account.wallet);
		if (amount < ECONOMY.transferMin) throw new UserFacingError(strings.economy.amountPositive);

		const moved = await transfer(guild.id, interaction.user.id, target.id, amount);
		if (!moved) throw new UserFacingError(strings.economy.insufficientWallet(amount - account.wallet));

		await recordTransaction(guild.id, interaction.user.id, {
			kind: "pay",
			amount: -amount,
			counterpartyId: target.id,
		});
		await recordTransaction(guild.id, target.id, { kind: "pay", amount, counterpartyId: interaction.user.id });
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: interaction.user,
					tone: "success",
					title: "✅ Pagamento enviado",
					description: `Você enviou **${formatNumber(amount)}** coins para ${personText(target)}.`,
					fields: balanceFields({ wallet: account.wallet - amount, bank: account.bank }),
					subtext: ["O valor saiu da sua carteira."],
				}),
			],
			allowedMentions: { parse: [] },
		});
	},
});
