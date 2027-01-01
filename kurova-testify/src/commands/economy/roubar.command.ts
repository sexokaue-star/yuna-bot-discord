import { defineCommand } from "@core/command";
import { credit, debitWallet, getAccount, recordRob } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, cooldownText, economyEmbed } from "@lib/economy";

export default defineCommand({
	name: "roubar",
	description: "Tenta roubar metade da carteira de outro usuário.",
	category: "economy",
	guildOnly: true,
	options: [{ name: "usuario", description: "Quem você quer roubar.", type: "user", required: true }],
	async run(interaction) {
		const target = interaction.options.getUser("usuario", true);
		if (target.bot || target.id === interaction.user.id) {
			await replyAsBuilt(interaction, { content: "-# Escolha outro usuário para roubar." });
			return;
		}
		const mine = await getAccount(interaction.user.id);
		if (mine.lastRobAt && Date.now() - mine.lastRobAt.getTime() < 60 * 60 * 1000) {
			const nextAt = new Date(mine.lastRobAt.getTime() + 60 * 60 * 1000);
			await replyAsBuilt(interaction, { content: `-# Você já tentou roubar. Volte em ${cooldownText(nextAt)}.` });
			return;
		}
		const theirs = await getAccount(target.id);
		const amount = Math.floor(theirs.wallet / 2);
		if (amount < 1) {
			await recordRob(interaction.user.id, false, 0);
			await replyAsBuilt(interaction, { content: `-# <@${target.id}> não tem coins na carteira.` });
			return;
		}
		if (Math.random() < 0.5) {
			await recordRob(interaction.user.id, false, 0);
			await replyAsBuilt(interaction, {
				content: `-# Você foi pego tentando roubar <@${target.id}> e não levou nada.`,
			});
			return;
		}
		const debited = await debitWallet(target.id, amount, "/roubar");
		if (!debited) {
			await recordRob(interaction.user.id, false, 0);
			await replyAsBuilt(interaction, { content: `-# <@${target.id}> não tem coins na carteira.` });
			return;
		}
		await credit(interaction.user.id, amount, "/roubar");
		await recordRob(interaction.user.id, true, amount);
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Roubo realizado",
					`Você roubou ${coins(amount)} de <@${target.id}>.\nCuidado: ele pode se vingar.`,
					"-# Próxima tentativa em 1h",
				),
			],
		});
	},
});
