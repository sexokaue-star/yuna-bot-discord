import { defineCommand } from "@core/command";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed } from "@lib/economy";

export default defineCommand({
	name: "drops",
	description: "Mostra os drops de coins ativos.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Drops ativos",
					"Nenhum drop ativo agora.\nFique de olho no chat, drops aparecem do nada.",
					"-# Clique para coletar quando um drop aparecer",
				),
			],
		});
	},
});
