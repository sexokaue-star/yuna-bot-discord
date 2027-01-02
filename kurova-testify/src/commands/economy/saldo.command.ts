import { defineCommand } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { embed, replyAsBuilt } from "@lib/discord";
import { formatOldCoins, renderSaldoCard } from "@lib/economy";

export default defineCommand({
	name: "saldo",
	description: "Veja suas moedas na carteira e no banco",
	category: "economy",
	options: [{ name: "usuario", description: "Usuário (padrão: você)", type: "user" }],
	async run(interaction) {
		const target = interaction.options.getUser("usuario") ?? interaction.user;
		await interaction.deferReply();
		const account = await getAccount(target.id);
		try {
			const card = await renderSaldoCard({
				username: target.username,
				avatarUrl: target.displayAvatarURL({ extension: "png", size: 128 }),
				wallet: account.wallet,
				bank: account.bank,
			});
			await replyAsBuilt(interaction, { files: [card] });
		} catch {
			// The old fallback: if the image fails, the embed carries the same numbers.
			const fallback = embed({
				colour: 0x111111,
				author: { name: target.username, iconURL: target.displayAvatarURL() },
				title: `🪙 Saldo de ${target.tag}`,
				thumbnail: target.displayAvatarURL(),
				description:
					`**Carteira:** ${formatOldCoins(account.wallet)} moedas\n` +
					`**Banco:** ${formatOldCoins(account.bank)} moedas\n` +
					`**Total:** ${formatOldCoins(account.wallet + account.bank)} moedas`,
				timestamp: false,
			});
			await replyAsBuilt(interaction, { embeds: [fallback] });
		}
	},
});
