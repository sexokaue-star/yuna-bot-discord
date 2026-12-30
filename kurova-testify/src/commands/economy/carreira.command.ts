import { ECONOMY } from "@config/constants";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { getOrCreateAccount, setAccountFields } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, findJob, findJobByName, findShopItem, JOBS, jobLevel, levelBonus } from "@lib/economy";
import { formatNumber } from "@lib/format";

export default defineCommand({
	name: "carreira",
	description: "Shows your job and career level, or picks and quits a job.",
	category: "economy",
	private: true,
	guildOnly: true,
	options: [
		{
			name: "action",
			description: "View your career, choose a job, or quit it.",
			type: "string",
			choices: [
				{ name: "view", value: "view" },
				{ name: "choose", value: "choose" },
				{ name: "quit", value: "quit" },
			],
		},
		{
			name: "job",
			description: "The job to choose, with the choose action.",
			type: "string",
			choices: JOBS.map((job) => ({ name: job.name, value: job.id })),
		},
	],

	async run(interaction) {
		const guild = inGuild(interaction);
		const account = await getOrCreateAccount(guild.id, interaction.user.id);
		const action = interaction.options.getString("action") ?? "view";

		if (action === "quit") {
			if (findJobByName(account.job) === undefined) {
				throw new UserFacingError("Você não tem uma profissão para largar. Escolha uma com `/carreira`.");
			}
			await setAccountFields(guild.id, interaction.user.id, { job: "Unemployed", jobShifts: 0 });
			await replyAsBuilt(interaction, {
				embeds: [
					economyEmbed({
						user: interaction.user,
						tone: "warning",
						title: "💼 Você largou a profissão",
						description: `Você não é mais **${account.job}**. O /work volta a pagar bicos.`,
						subtext: ["Escolha outra profissão com `/carreira` ou na seção Empregos do `/shop`."],
					}),
				],
			});
			return;
		}

		if (action === "choose") {
			const picked = interaction.options.getString("job");
			const job = picked === null ? undefined : findJob(picked);
			if (job === undefined) {
				throw new UserFacingError("Escolha a profissão na opção `job`, ou veja as opções no `/shop`.");
			}
			if (account.job === job.name) throw new UserFacingError(`Você já é **${job.name}**.`);
			const owned = account.inventory.filter((entry) => entry.quantity > 0).map((entry) => entry.itemId);
			const missing = job.requirements.filter((required) => !owned.includes(required));
			if (missing.length > 0) {
				const names = missing.map((required) => findShopItem(required)?.name ?? required);
				throw new UserFacingError(`Você ainda precisa de: ${names.join(", ")}. Compre no \`/shop\`.`);
			}
			await setAccountFields(guild.id, interaction.user.id, { job: job.name, jobShifts: 0 });
			await replyAsBuilt(interaction, {
				embeds: [
					economyEmbed({
						user: interaction.user,
						tone: "success",
						title: `${job.emoji} Agora você é ${job.name}`,
						description: `Nível **1/${String(ECONOMY.jobMaxLevel)}** · paga **${formatNumber(job.basePay + levelBonus(job.basePay, 1))}** coins por turno no \`/work\`.`,
						subtext: [`A cada ${String(ECONOMY.shiftsPerLevel)} turnos você sobe um nível.`],
					}),
				],
			});
			return;
		}

		const job = findJobByName(account.job);
		const level = jobLevel(account);
		const shifts = account.jobShifts ?? 0;
		const left = ECONOMY.shiftsPerLevel - (shifts % ECONOMY.shiftsPerLevel);

		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: interaction.user,
					title: "💼 Carreira",
					description:
						job === undefined
							? "Você ainda não tem uma profissão. O `/work` te arranja bicos enquanto isso."
							: `${job.emoji} **${job.name}** — nível **${String(level)}/${String(ECONOMY.jobMaxLevel)}**`,
					fields: [
						{ name: "Profissão", value: job?.name ?? "Sem profissão", inline: true },
						{
							name: "Nível",
							value: job === undefined ? "—" : `${String(level)}/${String(ECONOMY.jobMaxLevel)}`,
							inline: true,
						},
						{ name: "Turnos na profissão", value: formatNumber(shifts), inline: true },
						{ name: "Turnos trabalhados", value: formatNumber(account.worked), inline: true },
						{
							name: "Pagamento por turno",
							value:
								job === undefined
									? `${formatNumber(ECONOMY.workMinPay)}–${formatNumber(ECONOMY.workMaxPay)} (bicos)`
									: `**${formatNumber(job.basePay + levelBonus(job.basePay, level))}** coins`,
							inline: true,
						},
						{
							name: "Próximo nível",
							value:
								job === undefined
									? "Escolha uma profissão"
									: level >= ECONOMY.jobMaxLevel
										? "Nível máximo"
										: `Faltam ${String(left)} ${left === 1 ? "turno" : "turnos"}`,
							inline: true,
						},
					],
					subtext: [
						"Profissões disponíveis: " + JOBS.map((one) => `${one.emoji} ${one.name}`).join(" · "),
						"Troque com `/carreira` na ação escolher, ou largue na ação sair.",
					],
				}),
			],
		});
	},
});
