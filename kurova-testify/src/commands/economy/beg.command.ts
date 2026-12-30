import { randomInt } from "node:crypto";
import { ECONOMY, ECONOMY_COOLDOWNS } from "@config/constants";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { recordTransaction } from "@database/repositories/economyExtrasRepository";
import { claimCooldown, getOrCreateAccount } from "@database/repositories/economyRepository";
import { getTuning } from "@database/repositories/tuningRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, readyAt } from "@lib/economy";
import { discordTime, formatNumber } from "@lib/format";
import { atRate } from "@testify/shared";

export default defineCommand({
	name: "beg",
	description: "Asks strangers for spare change.",
	category: "economy",
	private: true,
	guildOnly: true,

	async run(interaction) {
		const guild = inGuild(interaction);
		const account = await getOrCreateAccount(guild.id, interaction.user.id);
		const now = Date.now();

		const ready = readyAt(account, "beg");
		if (now < ready) throw new UserFacingError(`Dá um tempo. Tenta de novo ${discordTime(ready, "R")}.`);

		const amount = atRate(randomInt(ECONOMY.begMin, ECONOMY.begMax + 1), (await getTuning(guild.id)).payRate);
		const gains = { wallet: amount, begged: 1 };
		if (!(await claimCooldown(guild.id, interaction.user.id, "beg", account.lastBegged, new Date(now), gains))) {
			throw new UserFacingError("Você acabou de pedir. Espera uns minutinhos.");
		}

		if (amount > 0) await recordTransaction(guild.id, interaction.user.id, { kind: "beg", amount });
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: interaction.user,
					tone: amount > 0 ? "success" : "warning",
					title: "🙏 Mendigando",
					description:
						amount > 0
							? `Alguém ficou com dó de você e te deu **${formatNumber(amount)}** coins.`
							: "Ninguém te deu nada. Mais sorte da próxima vez.",
					fields: [{ name: "Próxima tentativa", value: discordTime(now + ECONOMY_COOLDOWNS.beg, "R"), inline: true }],
					subtext: ["Trabalhar com `/work` paga bem mais."],
				}),
			],
		});
	},
});
