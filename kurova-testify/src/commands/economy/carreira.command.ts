import { defineCommand } from "@core/command";
import { getAccount, setProfession } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, PROFESSIONS } from "@lib/economy";

export default defineCommand({
	name: "carreira",
	description: "Mostra sua carreira ou escolhe uma profissão.",
	category: "economy",
	guildOnly: true,
	options: [
		{
			name: "profissao",
			description: "A profissão que você quer seguir.",
			type: "string",
			choices: PROFESSIONS.map((name) => ({ name, value: name })),
		},
	],
	async run(interaction) {
		const choice = interaction.options.getString("profissao");
		const account = choice ? await setProfession(interaction.user.id, choice) : await getAccount(interaction.user.id);
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Sua carreira",
					`Profissão: **${account.profession ?? "nenhuma escolhida"}**\nNível **${account.careerLevel}/30** · XP ${account.careerXp}/500`,
					account.profession ? "-# Trabalhe com /work" : "-# Escolha uma profissão com /carreira profissao:",
				),
			],
		});
	},
});
