import { defineCommand } from "@core/command";
import { resetRewardCooldowns } from "@database/repositories/economyRepository";
import { reply, successEmbed } from "@lib/discord";

export default defineCommand({
	name: "reset-times",
	description: "Resets the daily, weekly and monthly economy cooldowns for a user.",
	category: "owner",
	private: true,
	ownerOnly: true,
	options: [{ name: "user", description: "Whose cooldowns to reset. Defaults to you.", type: "user" }],

	async run(interaction) {
		const target = interaction.options.getUser("user") ?? interaction.user;
		await resetRewardCooldowns(target.id);
		await reply(interaction, {
			embeds: [
				successEmbed(
					`Tempos de **${target.username}** resetados: /diario, /semanal e /mensal disponíveis de novo.`,
				),
			],
		});
	},
});
