import { randomInt } from "node:crypto";
import { ECONOMY, ECONOMY_COOLDOWNS } from "@config/constants";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { recordTransaction } from "@database/repositories/economyExtrasRepository";
import { claimCooldown, getOrCreateAccount } from "@database/repositories/economyRepository";
import { getTuning } from "@database/repositories/tuningRepository";
import { replyAsBuilt } from "@lib/discord";
import { balanceFields, economyEmbed, findJobByName, jobLevel, levelBonus, readyAt } from "@lib/economy";
import { discordTime, formatNumber } from "@lib/format";
import { atRate } from "@testify/shared";

const SCENARIOS = [
	"Você cobriu um turno e ninguém percebeu que você estava no celular.",
	"Você consertou a máquina de café e todo mundo te tratou como herói.",
	"Você terminou um trabalho urgente antes do prazo.",
	"Você zerou as pendências e ganhou um bônus pequeno.",
	"Você fez turno dobrado e não se arrepende de nada.",
];

export default defineCommand({
	name: "work",
	description: "Works a shift for money.",
	category: "economy",
	private: true,
	guildOnly: true,
	aliases: ["trabalhar"],

	async run(interaction) {
		const guild = inGuild(interaction);
		const account = await getOrCreateAccount(guild.id, interaction.user.id);
		const now = Date.now();

		const ready = readyAt(account, "work");
		if (now < ready) {
			throw new UserFacingError(`Você ainda está cansado. Tenta de novo ${discordTime(ready, "R")}.`);
		}

		const job = findJobByName(account.job);
		const base = job?.basePay ?? randomInt(ECONOMY.workMinPay, ECONOMY.workMaxPay + 1);
		const level = jobLevel(account);
		const bonus = levelBonus(base, level);
		const pay = atRate(base + bonus, (await getTuning(guild.id)).payRate);

		const gains = { wallet: pay, worked: 1, hoursWorked: 1, ...(job === undefined ? {} : { jobShifts: 1 }) };
		if (!(await claimCooldown(guild.id, interaction.user.id, "work", account.lastWorked, new Date(now), gains))) {
			throw new UserFacingError("Você acabou de começar um turno.");
		}

		const jobShifts = (account.jobShifts ?? 0) + 1;
		const reached = jobLevel({ job: account.job, jobShifts });
		const promoted = reached > level ? `\n\n⬆️ Agora você é **nível ${String(reached)}** ${account.job}.` : "";
		const left = ECONOMY.shiftsPerLevel - (jobShifts % ECONOMY.shiftsPerLevel);
		const next = `${left === 1 ? "Falta" : "Faltam"} ${String(left)} ${left === 1 ? "turno" : "turnos"} para o nível ${String(reached + 1)}`;

		await recordTransaction(guild.id, interaction.user.id, { kind: "work", amount: pay, note: job?.name });
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: interaction.user,
					tone: "success",
					title: `${job?.emoji ?? "\u{1f4bc}"} ${job?.name ?? "Bicos"}`,
					description: `${SCENARIOS[randomInt(SCENARIOS.length)]}\n\nVocê ganhou **${formatNumber(pay)}** coins.${promoted}`,
					fields: [
						{ name: "Pagamento base", value: formatNumber(base), inline: true },
						...(job === undefined
							? []
							: [{ name: `Bônus do nível ${String(level)}`, value: formatNumber(bonus), inline: true }]),
						{ name: "Próximo turno", value: discordTime(now + ECONOMY_COOLDOWNS.work, "R"), inline: true },
						...balanceFields({ wallet: account.wallet + pay, bank: account.bank }),
					],
					subtext: [
						reached > 0 && reached < ECONOMY.jobMaxLevel
							? `${next} de ${account.job} (nível ${String(reached)}/${String(ECONOMY.jobMaxLevel)}).`
							: "Veja sua profissão com `/carreira`.",
					],
				}),
			],
		});
	},
});
