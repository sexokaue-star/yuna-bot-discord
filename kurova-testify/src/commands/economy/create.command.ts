import { PermissionFlagsBits } from "discord.js";
import { asMember, defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { createAccount, deleteAccount, findAccount } from "@database/repositories/economyRepository";
import { getTuning } from "@database/repositories/tuningRepository";
import { embed, reply, replyAsBuilt, successEmbed } from "@lib/discord";
import { closableAt, sellShopRole, tuningPanel, withdrawShopRole } from "@lib/economy";
import { discordTime, escapeMarkdown, formatNumber } from "@lib/format";
import { SHOP_ROLE_LIMITS } from "@testify/shared";

export default defineCommand({
	name: "economy",
	description: "Manages your economy account.",
	category: "economy",
	private: true,
	guildOnly: true,
	subcommands: [
		{
			name: "create",
			description: "Open an economy account in this server.",
			async run(interaction) {
				const guild = inGuild(interaction);
				const account = await createAccount(guild.id, interaction.user.id);
				if (!account) throw new UserFacingError("Você já tem uma conta aqui.");

				await replyAsBuilt(interaction, {
					embeds: [
						successEmbed(
							`Sua conta foi aberta com **${formatNumber(account.wallet)}** na carteira. Agora tenta o \`/daily\`.`,
						),
					],
				});
			},
		},
		{
			name: "delete",
			description: "Close your account and erase your balance.",
			async run(interaction) {
				const guild = inGuild(interaction);
				const account = await findAccount(guild.id, interaction.user.id);
				if (!account) throw new UserFacingError("Você não tem uma conta aqui.");

				const readyAt = closableAt(account);
				if (Date.now() < readyAt) {
					throw new UserFacingError(
						`Você pode fechar esta conta ${discordTime(readyAt, "R")}: a conta fica aberta por um dia e até os tempos de espera acabarem.`,
					);
				}

				const deleted = await deleteAccount(guild.id, interaction.user.id);
				if (!deleted) throw new UserFacingError("Você não tem uma conta aqui.");

				await replyAsBuilt(interaction, { embeds: [successEmbed("Sua conta de economia foi apagada.")] });
			},
		},
		{
			name: "settings",
			description: "Sets this server's pay, starting money, robbing and XP rate.",
			permissions: [PermissionFlagsBits.ManageGuild],
			async run(interaction) {
				const guild = inGuild(interaction);
				await reply(interaction, tuningPanel(await getTuning(guild.id), interaction.user.id));
			},
		},
		{
			name: "shop-role",
			description: "Puts a role on sale in the shop, changes its price, or takes it off with a price of 0.",
			permissions: [PermissionFlagsBits.ManageRoles],
			options: [
				{ name: "role", description: "The role to sell.", type: "role", required: true },
				{
					name: "price",
					description: "What it costs. 0 takes it off sale.",
					type: "integer",
					required: true,
					min: 0,
					max: SHOP_ROLE_LIMITS.maxPrice,
				},
			],
			async run(interaction) {
				const guild = inGuild(interaction);
				const role = interaction.options.getRole("role", true);
				const price = interaction.options.getInteger("price", true);
				const actor = asMember(interaction);

				if (price === 0) {
					await withdrawShopRole(guild, actor, role.id);
					await replyAsBuilt(interaction, {
						embeds: [successEmbed(`**${escapeMarkdown(role.name)}** não está mais à venda.`)],
					});
					return;
				}

				await sellShopRole(guild, actor, role.id, price, interaction.user.id);
				await replyAsBuilt(interaction, {
					embeds: [
						successEmbed(`**${escapeMarkdown(role.name)}** está à venda na loja por **${formatNumber(price)}**.`),
					],
				});
			},
		},
		{
			name: "status",
			description: "Check whether you have an account.",
			async run(interaction) {
				const guild = inGuild(interaction);
				const account = await findAccount(guild.id, interaction.user.id);

				await replyAsBuilt(interaction, {
					embeds: [
						embed({
							category: "economy",
							title: "Status da conta",
							description: account
								? `Aberta desde <t:${Math.floor(account.createdAt.getTime() / 1_000)}:D>.`
								: "Você ainda não tem uma conta. Usa o `/economia criar`.",
						}),
					],
				});
			},
		},
	],
});
