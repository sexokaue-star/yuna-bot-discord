import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { replyAsBuilt } from "@lib/discord";
import { girarRoleta, ROLETA, roletaPanel, type RoletaCor } from "@lib/economy";

export default defineCommand({
	name: "roleta",
	description: "Aposte moedas no vermelho, preto ou verde",
	category: "economy",
	guildOnly: true,
	options: [
		{
			name: "valor",
			description: `Quanto apostar (${ROLETA.apostaMin} a ${ROLETA.apostaMax} moedas da carteira)`,
			type: "integer",
			required: true,
			min: ROLETA.apostaMin,
			max: ROLETA.apostaMax,
		},
		{
			name: "cor",
			description: "Cor da aposta: vermelho e preto pagam 2×, verde paga 14×",
			type: "string",
			required: true,
			choices: [
				{ name: "Vermelho (2×)", value: "vermelho" },
				{ name: "Preto (2×)", value: "preto" },
				{ name: "Verde (14×)", value: "verde" },
			],
		},
	],
	async run(interaction) {
		const valor = interaction.options.getInteger("valor", true);
		const cor = interaction.options.getString("cor", true) as RoletaCor;
		const result = await girarRoleta(interaction.user.id, valor, cor);
		const panel = roletaPanel(interaction.user.id, valor, result);
		await replyAsBuilt(
			interaction,
			result.ok ? panel : { ...panel, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral },
		);
	},
});
