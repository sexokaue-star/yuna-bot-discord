import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { shopHubMessage } from "@lib/economy";

export default defineCommand({
	name: "loja",
	description: "Compre temas, banners e decorações e personalize seu perfil",
	category: "economy",
	guildOnly: true,
	private: true,
	async run(interaction) {
		const account = await getAccount(interaction.user.id);
		await replyAsBuilt(interaction, {
			...shopHubMessage({
				account,
				ownerId: interaction.user.id,
				secao: "inicio",
				nomeUsuario: interaction.user.displayName,
			}),
			flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
		});
	},
});
