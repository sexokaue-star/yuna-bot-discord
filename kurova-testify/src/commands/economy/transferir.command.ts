import { MessageFlags } from "discord.js";
import { defineCommand, inGuild } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { fmt, oldTransferPanel } from "@lib/economy";

export default defineCommand({
	name: "transferir",
	description: "Envie moedas para outro usuário",
	category: "economy",
	guildOnly: true,
	options: [
		{ name: "usuario", description: "Para quem enviar", type: "user", required: true },
		{ name: "valor", description: "Quanto enviar", type: "integer", required: true, min: 1 },
		{ name: "descricao", description: "Descrição da transferência (opcional)", type: "string", maxLength: 200 },
	],
	async run(interaction) {
		const guild = inGuild(interaction);
		const destino = interaction.options.getUser("usuario", true);
		const valor = interaction.options.getInteger("valor", true);
		const descricao = interaction.options.getString("descricao") ?? "";
		const aviso = async (content: string) =>
			replyAsBuilt(interaction, { content, flags: MessageFlags.Ephemeral });
		if (destino.id === interaction.user.id) return aviso("Você não pode transferir para você mesmo.");
		if (destino.bot) return aviso("Não é possível transferir para um bot.");
		const membro = await guild.members.fetch(destino.id).catch(() => null);
		if (!membro) return aviso("Essa pessoa não está neste servidor.");
		const account = await getAccount(interaction.user.id);
		if (account.wallet < valor) {
			return aviso(`Você só tem **${fmt(account.wallet)} moedas** na carteira.`);
		}
		const panel = oldTransferPanel({
			remetenteId: interaction.user.id,
			destinatarioId: destino.id,
			valor,
			descricao,
			saldoAntes: account.wallet,
			avatarUrl: interaction.user.displayAvatarURL({ size: 128 }),
			expiraEm: Date.now() + 5 * 60 * 1000,
		});
		await replyAsBuilt(interaction, { ...panel, flags: panel.flags | MessageFlags.Ephemeral });
	},
});
