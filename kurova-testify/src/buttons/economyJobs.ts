import { MessageFlags } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { defineButton } from "@core/button";
import { getAccount, setProfession } from "@database/repositories/economyRepository";
import { getUserLevel } from "@database/repositories/levelRepository";
import { ECONOMY_JOBS_ID, jobsPanel, WORK_PROFESSIONS, professionById } from "@lib/economy";

export default defineButton({
	id: ECONOMY_JOBS_ID,
	ownerOnly: true,

	async run(interaction) {
		if (!interaction.isStringSelectMenu() || interaction.guild === null) return;
		const guild = interaction.guild;
		const userId = interaction.user.id;
		const chosen = WORK_PROFESSIONS.find((profession) => profession.id === interaction.values[0]);
		if (chosen === undefined) {
			await interaction.reply({
				content: "Não foi possível encontrar essa profissão.",
				flags: MessageFlags.Ephemeral,
			});
			return;
		}

		const level = (await getUserLevel(guild.id, userId))?.level ?? 0;
		if (level < chosen.nivelMin) {
			const faltam = chosen.nivelMin - level;
			await interaction.reply({
				content: `${KV_EMOJIS.cadeado} ${chosen.icone} **${chosen.nome}** exige nível **${chosen.nivelMin}** — faltam **${faltam} ${faltam === 1 ? "nível" : "níveis"}** (você está no nível ${level}). Continue ganhando XP no servidor!`,
				flags: MessageFlags.Ephemeral,
			});
			return;
		}

		await setProfession(userId, chosen.id);
		const account = await getAccount(userId);
		await interaction.update(
			jobsPanel({
				level,
				currentId: professionById(account.profession).id,
				ownerId: userId,
				botAvatarUrl: interaction.client.user.displayAvatarURL({ size: 128 }),
			}),
		);
	},
});
