import { defineCommand, inGuild } from "@core/command";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, readTreasure } from "@lib/economy";
import { formatDuration, formatNumber } from "@lib/format";

export default defineCommand({
	name: "drops",
	description: "Shows whether money drops are on in this server, and how they work.",
	category: "economy",
	private: true,
	guildOnly: true,

	async run(interaction) {
		const guild = inGuild(interaction);
		const settings = await readTreasure(guild.id);

		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: interaction.user,
					tone: settings.enabled ? "gold" : "warning",
					title: "💰 Drops de coins",
					description: settings.enabled
						? "Os drops estão **ligados** neste servidor. De tempos em tempos, quem manda a mensagem certa encontra coins no chat."
						: "Os drops estão **desligados** neste servidor. Um administrador pode ligar com `/tesouro configurar`.",
					fields: [
						{ name: "Status", value: settings.enabled ? "✅ Ligados" : "⏸️ Desligados", inline: true },
						{
							name: "Valor do drop",
							value: `${formatNumber(settings.minAmount)}–${formatNumber(settings.maxAmount)} coins`,
							inline: true,
						},
						{
							name: "Mensagens entre drops",
							value: `${formatNumber(settings.minMessages)}–${formatNumber(settings.maxMessages)}`,
							inline: true,
						},
						{ name: "Tempo mínimo entre drops", value: formatDuration(settings.cooldownMs), inline: true },
					],
					subtext: [
						"O drop cai direto na carteira de quem encontrou — não precisa apertar nada.",
						"Veja o que já caiu para você em `/transacoes`.",
					],
				}),
			],
		});
	},
});
