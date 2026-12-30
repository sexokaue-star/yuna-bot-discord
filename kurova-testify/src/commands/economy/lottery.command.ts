import { PermissionFlagsBits } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { strings } from "@config/strings";
import { defineCommand, inGuild, textChannelOption } from "@core/command";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import { type LotteryFrequency } from "@database/models/lottery.schema";
import { adjustWallet, debitWallet, requireAccount } from "@database/repositories/economyRepository";
import {
	addEntry,
	deleteLottery,
	freezeLottery,
	getLottery,
	intervalFor,
	saveLottery,
} from "@database/repositories/lotteryRepository";
import { embed, replyAsBuilt, requirePostable, successEmbed } from "@lib/discord";
import { discordTime, formatNumber } from "@lib/format";
import { recordsSettings } from "@lib/settings";
import { LOTTERY_LIMITS } from "@testify/shared";

const FREQUENCIES: LotteryFrequency[] = ["hourly", "daily", "weekly"];

export default recordsSettings(
	["lottery.update"],
	defineCommand({
		name: "lottery",
		description: "Runs and enters the server lottery.",
		category: "economy",
		guildOnly: true,
		subcommands: [
			{
				name: "info",
				description: "Show the current lottery.",
				async run(interaction) {
					const guild = inGuild(interaction);
					const lottery = await getLottery(guild.id);
					if (!lottery) throw new UserFacingError("Não tem nenhuma loteria configurada neste servidor.");

					const tickets = lottery.entries.reduce((total, entry) => total + entry.tickets, 0);
					const mine = lottery.entries.find((entry) => entry.userId === interaction.user.id)?.tickets ?? 0;

					await replyAsBuilt(interaction, {
						embeds: [
							embed({
								category: "economy",
								title: "\u{1f39f}\ufe0f Loteria do servidor",
								fields: [
									{ name: "Prêmio acumulado", value: `**${formatNumber(lottery.prizePool)}**`, inline: true },
									{ name: "Taxa de entrada", value: formatNumber(lottery.entryFee), inline: true },
									{ name: "Ganhadores por sorteio", value: formatNumber(lottery.maxWinners), inline: true },
									{ name: "Bilhetes vendidos", value: formatNumber(tickets), inline: true },
									{ name: "Seus bilhetes", value: formatNumber(mine), inline: true },
									{
										name: "Sorteios",
										value:
											lottery.frequency === "hourly"
												? "De hora em hora"
												: lottery.frequency === "daily"
													? "Todo dia"
													: "Toda semana",
										inline: true,
									},
									{ name: "Próximo sorteio", value: discordTime(lottery.nextDrawTime, "R"), inline: true },
									{
										name: "Status",
										value: lottery.isFrozen
											? `${KV_EMOJIS.info} Congelada`
											: lottery.isActive
												? `${KV_EMOJIS.sucesso} Rolando`
												: `${KV_EMOJIS.relogio} Parada`,
										inline: true,
									},
								],
							}),
						],
					});
				},
			},
			{
				name: "enter",
				private: true,
				description: "Buy lottery tickets.",
				options: [{ name: "tickets", description: "How many tickets to buy.", type: "integer", min: 1, max: 100 }],
				async run(interaction) {
					const guild = inGuild(interaction);
					const lottery = await getLottery(guild.id);
					if (!lottery) throw new UserFacingError("Não tem nenhuma loteria configurada neste servidor.");
					if (!lottery.isActive) throw new UserFacingError("A loteria não está rolando agora.");
					if (lottery.isFrozen) throw new UserFacingError("A loteria está congelada e não está aceitando entradas.");

					const tickets = interaction.options.getInteger("tickets") ?? 1;
					const cost = lottery.entryFee * tickets;

					const account = await requireAccount(guild.id, interaction.user.id);
					const paid = await debitWallet(guild.id, interaction.user.id, cost);
					if (!paid) throw new UserFacingError(strings.economy.insufficientWallet(cost - account.wallet));

					const updated = await addEntry(
						guild.id,
						{ userId: interaction.user.id, userTag: interaction.user.username, tickets },
						cost,
					);
					if (!updated) {
						await adjustWallet(guild.id, interaction.user.id, cost);
						throw new UserFacingError("A loteria fechou antes da sua entrada cair. Seu dinheiro foi devolvido.");
					}

					await replyAsBuilt(interaction, {
						embeds: [
							successEmbed(
								`Você comprou **${formatNumber(tickets)}** ${tickets === 1 ? "bilhete" : "bilhetes"} por **${formatNumber(cost)}**. O prêmio acumulado agora é **${formatNumber(updated.prizePool)}**.`,
							),
						],
					});
				},
			},
			{
				name: "setup",
				private: true,
				permissions: [PermissionFlagsBits.ManageGuild],
				description: "Create or reconfigure the lottery.",
				options: [
					{
						name: "entry-fee",
						description: "Cost of one ticket.",
						type: "integer",
						required: true,
						min: LOTTERY_LIMITS.minEntryFee,
						max: LOTTERY_LIMITS.maxEntryFee,
					},
					{ name: "channel", description: "Where draws are announced.", type: "channel", required: true },
					{
						name: "frequency",
						description: "How often the draw runs.",
						type: "string",
						choices: FREQUENCIES.map((frequency) => ({ name: frequency, value: frequency })),
					},
					{
						name: "winners",
						description: "How many winners per draw.",
						type: "integer",
						min: LOTTERY_LIMITS.minWinners,
						max: LOTTERY_LIMITS.maxWinners,
					},
					{
						name: "base-pool",
						description: "Prize money seeded into every round.",
						type: "integer",
						min: LOTTERY_LIMITS.minBasePool,
						max: LOTTERY_LIMITS.maxBasePool,
					},
				],
				async run(interaction) {
					const guild = inGuild(interaction);
					const channel = textChannelOption(interaction, "channel");
					if (!channel?.isTextBased() || !channel.isSendable()) {
						throw new UserFacingError("Escolhe um canal de texto onde eu consiga postar os resultados.");
					}
					requirePostable(channel, readerLanguage(interaction), [PermissionFlagsBits.EmbedLinks]);

					const typed = interaction.options.getString("frequency");
					const frequency = FREQUENCIES.find((one) => one === typed) ?? "weekly";
					const basePrizePool = interaction.options.getInteger("base-pool") ?? 0;

					await saveLottery(guild.id, {
						isActive: true,
						isFrozen: false,
						entryFee: interaction.options.getInteger("entry-fee", true),
						maxWinners: interaction.options.getInteger("winners") ?? 1,
						frequency,
						basePrizePool,
						nextDrawTime: new Date(Date.now() + intervalFor(frequency)),
						announcementChannelId: channel.id,
						lastModifiedBy: interaction.user.id,
					});

					await replyAsBuilt(interaction, {
						embeds: [
							successEmbed(
								`A loteria está rolando. O sorteio acontece ${frequency === "hourly" ? "de hora em hora" : frequency === "daily" ? "todo dia" : "toda semana"} em ${channel.toString()}, e o primeiro sorteio é ${discordTime(Date.now() + intervalFor(frequency), "R")}. Os membros entram com \`/loteria participar\`.`,
							),
						],
					});
				},
			},
			{
				name: "freeze",
				private: true,
				permissions: [PermissionFlagsBits.ManageGuild],
				description: "Pause or resume the lottery.",
				options: [{ name: "frozen", description: "Whether the lottery is frozen.", type: "boolean", required: true }],
				async run(interaction) {
					const guild = inGuild(interaction);
					const frozen = interaction.options.getBoolean("frozen", true);
					const changed = await freezeLottery(guild.id, frozen, interaction.user.id);
					if (!changed) throw new UserFacingError("Não tem nenhuma loteria configurada neste servidor.");

					await replyAsBuilt(interaction, {
						embeds: [successEmbed(frozen ? "A loteria foi congelada." : "A loteria voltou a rolar.")],
					});
				},
			},
			{
				name: "delete",
				private: true,
				permissions: [PermissionFlagsBits.ManageGuild],
				description: "Remove the lottery entirely.",
				async run(interaction) {
					const guild = inGuild(interaction);
					const removed = await deleteLottery(guild.id);
					if (!removed) throw new UserFacingError("Não tem nenhuma loteria configurada neste servidor.");

					await replyAsBuilt(interaction, { embeds: [successEmbed("A loteria foi apagada.")] });
				},
			},
		],
	}),
);
