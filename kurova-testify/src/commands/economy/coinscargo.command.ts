import { asMember, defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import {
	claimRolePay,
	listRolePay,
	recordTransaction,
	rolePayClaims,
} from "@database/repositories/economyExtrasRepository";
import { adjustWallet, getOrCreateAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { balanceFields, economyEmbed } from "@lib/economy";
import { discordTime, formatNumber } from "@lib/format";

export default defineCommand({
	name: "coinscargo",
	description: "Claims the coins your roles pay in this server.",
	category: "economy",
	private: true,
	guildOnly: true,

	async run(interaction) {
		const guild = inGuild(interaction);
		const member = asMember(interaction);
		const configs = await listRolePay(guild.id);
		const mine = configs.filter((config) => member.roles.cache.has(config.roleId));

		if (configs.length === 0) {
			throw new UserFacingError("Nenhum cargo paga coins neste servidor ainda.");
		}
		if (mine.length === 0) {
			throw new UserFacingError(
				"Você não tem nenhum dos cargos que pagam coins aqui: " +
					configs.map((config) => `<@&${config.roleId}>`).join(", ") +
					".",
			);
		}

		const now = new Date();
		const claimed: { roleId: string; amount: number }[] = [];
		for (const config of mine) {
			if (await claimRolePay(guild.id, interaction.user.id, config, now)) {
				claimed.push({ roleId: config.roleId, amount: config.amount });
			}
		}

		if (claimed.length === 0) {
			const last = await rolePayClaims(guild.id, interaction.user.id);
			const next = Math.min(
				...mine.map((config) => {
					const at = last.get(config.roleId);
					return at === undefined ? now.getTime() : at.getTime() + config.intervalHours * 60 * 60 * 1_000;
				}),
			);
			throw new UserFacingError(`Você já coletou os coins dos seus cargos. Volte ${discordTime(next, "R")}.`);
		}

		const total = claimed.reduce((sum, entry) => sum + entry.amount, 0);
		const account = await getOrCreateAccount(guild.id, interaction.user.id);
		const updated = await adjustWallet(guild.id, interaction.user.id, total);
		for (const entry of claimed) {
			await recordTransaction(guild.id, interaction.user.id, {
				kind: "role-pay",
				amount: entry.amount,
				note: `<@&${entry.roleId}>`,
			});
		}

		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: interaction.user,
					tone: "success",
					title: "👑 Coins de cargo coletados",
					description:
						claimed.map((entry) => `<@&${entry.roleId}> — **+${formatNumber(entry.amount)}** coins`).join("\n") +
						`\n\nTotal: **${formatNumber(total)}** coins.`,
					fields: balanceFields({ wallet: updated.wallet, bank: account.bank }),
					subtext: ["Cada cargo paga de novo depois do intervalo dele."],
				}),
			],
			allowedMentions: { parse: [] },
		});
	},
});
