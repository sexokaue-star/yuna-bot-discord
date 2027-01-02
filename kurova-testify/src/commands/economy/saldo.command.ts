import { defineCommand } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { renderSaldoCard } from "@lib/economy";

export default defineCommand({
	name: "saldo",
	description: "Veja suas moedas na carteira e no banco.",
	category: "economy",
	guildOnly: true,
	options: [{ name: "usuario", description: "Usuário (padrão: você).", type: "user" }],
	async run(interaction) {
		const target = interaction.options.getUser("usuario") ?? interaction.user;
		await interaction.deferReply();
		const account = await getAccount(target.id);
		const card = await renderSaldoCard({
			username: target.username,
			avatarUrl: target.displayAvatarURL({ extension: "png", size: 128 }),
			wallet: account.wallet,
			bank: account.bank,
		});
		await replyAsBuilt(interaction, { files: [card] });
	},
});
