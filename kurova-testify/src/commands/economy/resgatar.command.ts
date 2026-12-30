import { PermissionFlagsBits } from "discord.js";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { createRedeemCode, redeemCode } from "@database/repositories/economyExtrasRepository";
import { findAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { balanceFields, economyEmbed } from "@lib/economy";
import { formatNumber } from "@lib/format";

const REFUSALS = {
	missing: "Esse código não existe neste servidor. Confere se digitou certinho.",
	used: "Esse código já foi usado todas as vezes que podia.",
	already: "Você já resgatou esse código.",
	expired: "Esse código já expirou.",
} as const;

export default defineCommand({
	name: "resgatar",
	description: "Redeems a coin code. Staff create codes with a value.",
	category: "economy",
	private: true,
	guildOnly: true,
	options: [
		{ name: "code", description: "The code to redeem, or to create with a value.", type: "string", maxLength: 64 },
		{ name: "amount", description: "Staff only: coins the new code pays.", type: "integer", min: 1, max: 1_000_000 },
		{
			name: "uses",
			description: "Staff only: how many members can redeem it. 1 unless you say.",
			type: "integer",
			min: 1,
			max: 10_000,
		},
	],

	async run(interaction) {
		const guild = inGuild(interaction);
		const code = interaction.options.getString("code")?.trim() ?? "";
		const amount = interaction.options.getInteger("amount");

		if (code === "") {
			await replyAsBuilt(interaction, {
				embeds: [
					economyEmbed({
						user: interaction.user,
						title: "🎁 Resgatar código",
						description: "Informe o código na opção `code` para coletar as coins dele.",
						subtext: [
							"Códigos são criados pela staff do servidor.",
							"O VIP da Kurova ainda não está ativo, então nenhum código concede VIP por enquanto.",
						],
					}),
				],
			});
			return;
		}

		if (amount !== null) {
			if (interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) !== true) {
				throw new UserFacingError("Só quem tem Gerenciar servidor pode criar códigos.");
			}
			const uses = interaction.options.getInteger("uses") ?? 1;
			const created = await createRedeemCode(guild.id, code, amount, uses, interaction.user.id);
			if (created === null) throw new UserFacingError("Já existe um código com esse texto neste servidor.");
			await replyAsBuilt(interaction, {
				embeds: [
					economyEmbed({
						user: interaction.user,
						tone: "success",
						title: "🎁 Código criado",
						description: `O código paga **${formatNumber(amount)}** coins, para **${formatNumber(uses)}** ${uses === 1 ? "membro" : "membros"}.`,
						subtext: [
							"O código em si não fica guardado — só um hash dele. Guarde o texto para distribuir.",
							"Quem tiver o código resgata com `/resgatar`.",
						],
					}),
				],
			});
			return;
		}

		const outcome = await redeemCode(guild.id, interaction.user.id, code);
		if (!outcome.ok) throw new UserFacingError(REFUSALS[outcome.reason]);

		const account = await findAccount(guild.id, interaction.user.id);
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: interaction.user,
					tone: "success",
					title: "🎁 Código resgatado",
					description: `Você coletou **${formatNumber(outcome.amount)}** coins.`,
					...(account === null ? {} : { fields: balanceFields(account) }),
					subtext: ["O resgate aparece no seu `/transacoes`."],
				}),
			],
		});
	},
});
