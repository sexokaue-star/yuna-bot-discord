import { defineCommand, inGuild } from "@core/command";
import { credit, debitBank } from "@database/repositories/economyRepository";
import { getUserLevel } from "@database/repositories/levelRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, economyEmbed, fmt } from "@lib/economy";

export default defineCommand({
	name: "pay",
	description: "Envia coins do seu banco para outro usuário.",
	category: "economy",
	guildOnly: true,
	options: [
		{ name: "usuario", description: "Quem recebe os coins.", type: "user", required: true },
		{ name: "quantia", description: "Quantos coins enviar.", type: "integer", required: true, min: 1 },
	],
	async run(interaction) {
		const guild = inGuild(interaction);
		const target = interaction.options.getUser("usuario", true);
		const amount = interaction.options.getInteger("quantia", true);
		if (target.bot || target.id === interaction.user.id) {
			await replyAsBuilt(interaction, { content: "-# Escolha outro usuário para receber." });
			return;
		}
		const level = await getUserLevel(guild.id, interaction.user.id);
		if ((level?.level ?? 0) < 5) {
			await replyAsBuilt(interaction, { content: "-# Você precisa estar no nível 5 para usar o /pay." });
			return;
		}
		const debited = await debitBank(interaction.user.id, amount, "/pay");
		if (!debited) {
			await replyAsBuilt(interaction, { content: "-# Você não tem coins suficientes no banco." });
			return;
		}
		await credit(target.id, amount, "/pay");
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Pagamento enviado",
					`Você enviou ${coins(amount)} para <@${target.id}>.\nSeu novo saldo no banco: ${fmt(debited.bank)}`,
					"-# Requer nível 5",
				),
			],
		});
	},
});
