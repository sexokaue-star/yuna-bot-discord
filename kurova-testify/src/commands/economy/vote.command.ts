import { ECONOMY, ECONOMY_COOLDOWNS } from "@config/constants";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { recordTransaction } from "@database/repositories/economyExtrasRepository";
import { claimCooldown, getOrCreateAccount } from "@database/repositories/economyRepository";
import { addXp } from "@database/repositories/levelRepository";
import { linkButton, replyAsBuilt, row } from "@lib/discord";
import { balanceFields, economyEmbed, readyAt } from "@lib/economy";
import { discordTime, formatNumber } from "@lib/format";

/** Kurova's own top.gg page; the reward is claimed here, on trust, until vote verification is wired up. */
const VOTE_URL = "https://top.gg/bot/1389241731077111961/vote";

export default defineCommand({
	name: "vote",
	description: "Vote for Kurova on top.gg and claim coins and XP.",
	category: "economy",
	private: true,
	guildOnly: true,

	async run(interaction) {
		const guild = inGuild(interaction);
		const account = await getOrCreateAccount(guild.id, interaction.user.id);
		const now = Date.now();

		const ready = readyAt(account, "vote");
		if (now < ready) {
			throw new UserFacingError(
				`Você já coletou o voto. Vote de novo em ${VOTE_URL} e volte ${discordTime(ready, "R")}.`,
			);
		}

		const gains = { wallet: ECONOMY.voteReward, votes: 1 };
		if (!(await claimCooldown(guild.id, interaction.user.id, "vote", account.lastVote ?? null, new Date(now), gains))) {
			throw new UserFacingError("Você acabou de coletar o voto.");
		}

		let xp = 0;
		try {
			await addXp(guild.id, interaction.user.id, ECONOMY.voteXp);
			xp = ECONOMY.voteXp;
		} catch {
			// The coins are already paid; a failed XP write never unpays them.
		}
		await recordTransaction(guild.id, interaction.user.id, { kind: "vote", amount: ECONOMY.voteReward });

		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: interaction.user,
					tone: "success",
					title: "🗳️ Voto coletado",
					description:
						`Você coletou **${formatNumber(ECONOMY.voteReward)}** coins` +
						`${xp > 0 ? ` e **+${formatNumber(xp)} XP**` : ""} pelo voto. Obrigado!`,
					fields: [
						...balanceFields({ wallet: account.wallet + ECONOMY.voteReward, bank: account.bank }),
						{ name: "Votos coletados", value: formatNumber((account.votes ?? 0) + 1), inline: true },
						{
							name: "Próximo voto",
							value: discordTime(now + ECONOMY_COOLDOWNS.vote, "R"),
							inline: true,
						},
					],
					subtext: [
						"Vote no botão abaixo. A Kurova ainda não confirma o voto automaticamente — a recompensa é coletada aqui, na confiança, uma vez a cada 12 horas.",
					],
				}),
			],
			components: [row(linkButton("Votar no top.gg", VOTE_URL, "🗳️"))],
		});
	},
});
