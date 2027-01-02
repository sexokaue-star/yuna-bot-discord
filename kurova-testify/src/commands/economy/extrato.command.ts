import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { buildExtratoMessage, parseExtratoPeriodo, parseExtratoTipo } from "@lib/economy";

export default defineCommand({
	name: "extrato",
	description: "Veja seu histórico de transferências",
	category: "economy",
	guildOnly: true,
	options: [
		{
			name: "tipo",
			description: "Quais transferências mostrar",
			type: "string",
			choices: [
				{ name: "Todas", value: "todas" },
				{ name: "Enviadas", value: "enviadas" },
				{ name: "Recebidas", value: "recebidas" },
			],
		},
		{
			name: "periodo",
			description: "Período",
			type: "string",
			choices: [
				{ name: "Hoje", value: "hoje" },
				{ name: "Últimos 7 dias", value: "7dias" },
				{ name: "Últimos 30 dias", value: "30dias" },
				{ name: "Tudo", value: "tudo" },
			],
		},
	],
	async run(interaction) {
		const account = await getAccount(interaction.user.id);
		const message = buildExtratoMessage(account, {
			tipo: parseExtratoTipo(interaction.options.getString("tipo")),
			periodo: parseExtratoPeriodo(interaction.options.getString("periodo")),
			pagina: 1,
			ownerId: interaction.user.id,
			avatarUrl: interaction.client.user?.displayAvatarURL({ size: 128 }) ?? null,
		});
		await replyAsBuilt(interaction, {
			...message,
			flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
		});
	},
});
