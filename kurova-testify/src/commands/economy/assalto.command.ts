import { defineCommand } from "@core/command";
import { claimReward, debitWallet, getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, cooldownText, economyEmbed, fmt, randomBetween, inventoryQty } from "@lib/economy";

export default defineCommand({
	name: "assalto",
	description: "Assalta um banco. Alto risco, alta recompensa.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const account = await getAccount(interaction.user.id);
		const hasCrowbar = inventoryQty(account.inventory, "pe-de-cabra") > 0;
		const chance = hasCrowbar ? 0.55 : 0.4;
		const success = Math.random() < chance;
		const amount = success ? randomBetween(50000, 250000) : 0;
		const result = await claimReward(interaction.user.id, "lastHeistAt", 4 * 60 * 60 * 1000, amount, "/assalto");
		if (!result.account) {
			await replyAsBuilt(interaction, {
				content: `-# A polícia ainda está de olho. Volte em ${cooldownText(result.nextAt)}.`,
			});
			return;
		}
		if (!success) {
			const fine = Math.min(account.wallet, randomBetween(10000, 50000));
			if (fine > 0) await debitWallet(interaction.user.id, fine, "/assalto multa");
			await replyAsBuilt(interaction, {
				embeds: [
					economyEmbed("Assalto frustrado", `A polícia chegou e você pagou ${coins(fine)} de multa.`, "-# Volte em 4h"),
				],
			});
			return;
		}
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Assalto bem-sucedido",
					`Você fugiu com ${coins(amount)}.${hasCrowbar ? "\nO pé de cabra ajudou." : ""}\nCarteira: ${fmt(result.account.wallet)}`,
					"-# Volte em 4h",
				),
			],
		});
	},
});
