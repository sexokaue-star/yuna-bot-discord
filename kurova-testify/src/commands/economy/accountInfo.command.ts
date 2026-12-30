import { ECONOMY } from "@config/constants";
import { defineCommand, inGuild } from "@core/command";
import { getGuildTotals, requireAccountOf } from "@database/repositories/economyRepository";
import { embed, peopleById, replyAsBuilt } from "@lib/discord";
import { hourlyIncome, jobLevel, petCondition } from "@lib/economy";
import { discordTime, escapeMarkdown, formatNumber } from "@lib/format";

const MOODS: Record<string, string> = {
	Starving: "Morrendo de fome",
	Miserable: "Muito triste",
	Hungry: "Com fome",
	Bored: "Entediado",
	Happy: "Feliz",
};

export default defineCommand({
	name: "economy-info",
	description: "Detailed economy information.",
	category: "economy",
	private: true,
	guildOnly: true,
	subcommands: [
		{
			name: "account",
			description: "Everything about one account.",
			options: [{ name: "user", description: "Whose account. Defaults to you.", type: "user" }],
			async run(interaction) {
				const guild = inGuild(interaction);
				const target = interaction.options.getUser("user") ?? interaction.user;
				const account = await requireAccountOf(guild.id, target, interaction.user.id);

				const level = jobLevel(account);
				const pet = account.pet;
				const petLine =
					pet && pet.petId !== null
						? (() => {
								const status = petCondition(pet);
								return `${pet.emoji ?? ""} **${escapeMarkdown(pet.name ?? "Sem nome")}** \u2014 ${status.emoji} ${MOODS[status.mood] ?? status.mood}`;
							})()
						: "Nenhum pet";

				await replyAsBuilt(interaction, {
					embeds: [
						embed({
							category: "economy",
							author: { name: target.username, iconURL: target.displayAvatarURL() },
							title: `👛 Conta de ${escapeMarkdown(target.username)}`,
							description: "-# Carteira, banco e total em coins.",
							fields: [
								{ name: "Carteira", value: `**${formatNumber(account.wallet)}**`, inline: true },
								{ name: "Banco", value: `**${formatNumber(account.bank)}**`, inline: true },
								{ name: "Total", value: `**${formatNumber(account.wallet + account.bank)}**`, inline: true },
								{
									name: "Emprego",
									value: level === 0 ? account.job : `${account.job} · nível ${String(level)}`,
									inline: true,
								},
								{
									name: "Sequência diária",
									value: `${formatNumber(account.dailyStreak)} ${account.dailyStreak === 1 ? "dia" : "dias"}`,
									inline: true,
								},
								{ name: "Turnos trabalhados", value: formatNumber(account.worked), inline: true },
								{
									name: "Roubos",
									value: `\u2705 ${account.robberySuccess} \u00b7 \u274c ${account.robberyFailed}`,
									inline: true,
								},
								{
									name: "Assaltos",
									value: `\u2705 ${account.heistSuccess} \u00b7 \u274c ${account.heistFailed}`,
									inline: true,
								},
								{ name: "Apostas feitas", value: formatNumber(account.gambled), inline: true },
								{
									name: "Casa",
									value: account.house ? `${account.house.emoji} ${account.house.name}` : "Nenhuma",
									inline: true,
								},
								{
									name: `Negócios (${account.businesses.length})`,
									value: account.businesses.map((entry) => `${entry.emoji} ${entry.name}`).join(", ") || "Nenhum",
									inline: true,
								},
								{ name: "Pet", value: petLine, inline: true },
								{
									name: "Melhorias do banco",
									value: `${String(account.bankUpgrades ?? 0)} de ${String(ECONOMY.bankUpgradeMax)}`,
									inline: true,
								},
								{
									name: "Renda passiva",
									value: `**${formatNumber(Math.round(hourlyIncome(account)))}** por hora`,
									inline: true,
								},
								{
									name: "Inventário",
									value: account.inventory.length === 0 ? "Vazio" : `${String(account.inventory.length)} tipos de item`,
									inline: true,
								},
								{ name: "Conta criada em", value: discordTime(account.createdAt, "D"), inline: true },
							],
							thumbnail: target.displayAvatarURL(),
						}),
					],
				});
			},
		},
		{
			name: "server",
			description: "Economy totals across this server.",
			async run(interaction) {
				const guild = inGuild(interaction);
				const totals = await getGuildTotals(guild.id);
				const icon = guild.iconURL();

				await replyAsBuilt(interaction, {
					embeds: [
						embed({
							category: "economy",
							title: `🏦 Economia de ${escapeMarkdown(guild.name)}`,
							fields: [
								{ name: "Contas", value: formatNumber(totals.accounts), inline: true },
								{ name: "Nas carteiras", value: formatNumber(totals.wallet), inline: true },
								{ name: "Nos bancos", value: formatNumber(totals.bank), inline: true },
								{ name: "Total em circulação", value: formatNumber(totals.wallet + totals.bank), inline: true },
								{
									name: "Patrimônio médio",
									value: formatNumber(
										totals.accounts > 0 ? Math.round((totals.wallet + totals.bank) / totals.accounts) : 0,
									),
									inline: true,
								},
								{
									name: "Quem tem mais",
									value: totals.richest
										? (await peopleById(interaction.client, [totals.richest.userId]))(totals.richest.userId)
										: "Ninguém ainda",
									inline: true,
								},
							],
							...(icon === null ? {} : { thumbnail: icon }),
						}),
					],
				});
			},
		},
	],
});
