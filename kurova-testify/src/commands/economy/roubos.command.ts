import { strings } from "@config/strings";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { requireAccountOf } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, readyAt } from "@lib/economy";
import { discordTime, escapeMarkdown, formatNumber } from "@lib/format";

export default defineCommand({
	name: "roubos",
	description: "Shows robbery stats: successes, failures and the next try.",
	category: "economy",
	private: true,
	guildOnly: true,
	options: [{ name: "user", description: "Whose stats to check. Defaults to you.", type: "user" }],

	async run(interaction) {
		const guild = inGuild(interaction);
		const target = interaction.options.getUser("user") ?? interaction.user;
		if (target.bot) throw new UserFacingError(strings.economy.botTarget);

		const account = await requireAccountOf(guild.id, target, interaction.user.id);
		const total = account.robberySuccess + account.robberyFailed;
		const rate = total === 0 ? null : Math.round((account.robberySuccess / total) * 100);
		const ready = readyAt(account, "rob");
		const own = target.id === interaction.user.id;

		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: target,
					title: `🥷 Roubos de ${escapeMarkdown(target.username)}`,
					description:
						total === 0
							? own
								? "Você ainda não tentou roubar ninguém. Tente com `/roubar`."
								: `${escapeMarkdown(target.username)} ainda não tentou roubar ninguém.`
							: `**${formatNumber(total)}** ${total === 1 ? "tentativa" : "tentativas"} de roubo.`,
					fields: [
						{ name: "✅ Deram certo", value: formatNumber(account.robberySuccess), inline: true },
						{ name: "❌ Deram errado", value: formatNumber(account.robberyFailed), inline: true },
						{ name: "Taxa de sucesso", value: rate === null ? "—" : `${String(rate)}%`, inline: true },
						{ name: "Assaltos certos", value: formatNumber(account.heistSuccess), inline: true },
						{ name: "Assaltos errados", value: formatNumber(account.heistFailed), inline: true },
						{
							name: "Próxima tentativa",
							value: own ? (Date.now() < ready ? discordTime(ready, "R") : "✅ Pronto") : "—",
							inline: true,
						},
					],
					subtext: ["Coins no banco não podem ser roubados — só os da carteira."],
					thumbnail: target.displayAvatarURL(),
				}),
			],
		});
	},
});
