import { defineCommand } from "@core/command";
import { replyAsBuilt } from "@lib/discord";
import { buildProfilePayload } from "@lib/economy";

export default defineCommand({
	name: "perfil",
	description: "Veja o perfil de um usuário neste servidor",
	category: "economy",
	guildOnly: true,
	options: [{ name: "usuario", description: "Usuário (padrão: você)", type: "user" }],
	async run(interaction) {
		const user = interaction.options.getUser("usuario") ?? interaction.user;
		await interaction.deferReply();
		const payload = await buildProfilePayload(user, interaction.guildId, interaction.user.id);
		await replyAsBuilt(interaction, payload);
	},
});
