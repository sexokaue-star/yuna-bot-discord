import { defineCommand } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { cooldownText, economyEmbed } from "@lib/economy";

const WAITS: [string, string, number][] = [
	["Diário", "lastDailyAt", 24 * 60 * 60 * 1000],
	["Semanal", "lastWeeklyAt", 7 * 24 * 60 * 60 * 1000],
	["Mensal", "lastMonthlyAt", 30 * 24 * 60 * 60 * 1000],
	["Trabalho", "lastWorkAt", 60 * 60 * 1000],
	["Mendigar", "lastBegAt", 30 * 60 * 1000],
	["Roubar", "lastRobAt", 2 * 60 * 60 * 1000],
	["Caçar", "lastHuntAt", 30 * 60 * 1000],
	["Pescar", "lastFishAt", 30 * 60 * 1000],
	["Minerar", "lastMineAt", 30 * 60 * 1000],
	["Crime", "lastCrimeAt", 60 * 60 * 1000],
	["Caixa", "lastBoxAt", 6 * 60 * 60 * 1000],
	["Assalto", "lastHeistAt", 4 * 60 * 60 * 1000],
	["Tesouro", "lastTreasureAt", 6 * 60 * 60 * 1000],
];

export default defineCommand({
	name: "tempos-espera",
	description: "Mostra quanto falta para cada recompensa.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const account = (await getAccount(interaction.user.id)) as unknown as Record<string, Date | null>;
		const lines = WAITS.map(([label, field, cooldown]) => {
			const last = account[field]?.getTime() ?? 0;
			const nextAt = new Date(last + cooldown);
			return `**${label}** — ${Date.now() >= nextAt.getTime() ? "disponível" : `em ${cooldownText(nextAt)}`}`;
		});
		await replyAsBuilt(interaction, {
			embeds: [economyEmbed("Tempos de espera", lines.join("\n"), "-# Economia da Kurova")],
		});
	},
});
