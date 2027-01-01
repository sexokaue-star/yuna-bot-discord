import { defineCommand, inGuild } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { renderSaldoCard } from "@lib/economy";

export default defineCommand({
	name: "saldo",
	description: "Mostra sua carteira e seu banco.",
	category: "economy",
	guildOnly: true,
	options: [{ name: "usuario", description: "De quem ver o saldo. Padrão: você.", type: "user" }],
	async run(interaction) {
		const guild = inGuild(interaction);
		const target = interaction.options.getUser("usuario") ?? interaction.user;
		await interaction.deferReply();
		const [account, member] = await Promise.all([
			getAccount(target.id),
			guild.members.fetch(target.id).catch(() => null),
		]);
		const card = await renderSaldoCard({
			displayName: member?.displayName ?? target.displayName,
			avatarUrl: (member ?? target).displayAvatarURL({ extension: "png", size: 256 }),
			wallet: account.wallet,
			bank: account.bank,
		});
		await replyAsBuilt(interaction, { files: [card] });
	},
});
