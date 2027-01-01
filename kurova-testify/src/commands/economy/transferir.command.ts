import { defineCommand } from "@core/command";
import { credit, debitWallet } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, economyEmbed, fmt } from "@lib/economy";

export default defineCommand({
	name: "transferir",
	description: "Transfere coins da sua carteira para outro usuário.",
	category: "economy",
	guildOnly: true,
	options: [
		{ name: "usuario", description: "Quem recebe os coins.", type: "user", required: true },
		{ name: "quantia", description: "Quantos coins transferir.", type: "integer", required: true, min: 1 },
	],
	async run(interaction) {
		const target = interaction.options.getUser("usuario", true);
		const amount = interaction.options.getInteger("quantia", true);
		if (target.bot || target.id === interaction.user.id) {
			await replyAsBuilt(interaction, { content: "-# Escolha outro usuário para receber." });
			return;
		}
		const debited = await debitWallet(interaction.user.id, amount, "/transferir");
		if (!debited) {
			await replyAsBuilt(interaction, { content: "-# Você não tem coins suficientes na carteira." });
			return;
		}
		await credit(target.id, amount, "/transferir");
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Transferência enviada",
					`Você transferiu ${coins(amount)} para <@${target.id}>.\nSua carteira: ${fmt(debited.wallet)}`,
				),
			],
		});
	},
});
