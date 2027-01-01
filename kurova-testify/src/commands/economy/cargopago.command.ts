import { PermissionFlagsBits } from "discord.js";
import { defineCommand, inGuild } from "@core/command";
import { debitWallet, listPaidRoles, upsertPaidRole } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, economyEmbed, fmt } from "@lib/economy";

export default defineCommand({
	name: "cargopago",
	description: "Compra um cargo pago ou configura um cargo pago.",
	category: "economy",
	guildOnly: true,
	options: [
		{ name: "cargo", description: "O cargo pago.", type: "role", required: true },
		{ name: "preco", description: "Preço em coins (só equipe, para configurar).", type: "integer", min: 1 },
		{ name: "dias", description: "Duração em dias (só equipe, para configurar).", type: "integer", min: 1 },
	],
	async run(interaction) {
		const guild = inGuild(interaction);
		const role = interaction.options.getRole("cargo", true);
		const price = interaction.options.getInteger("preco");
		const days = interaction.options.getInteger("dias") ?? 30;
		const member = await guild.members.fetch(interaction.user.id).catch(() => null);
		if (price !== null) {
			if (!member?.permissions.has(PermissionFlagsBits.ManageRoles)) {
				await replyAsBuilt(interaction, { content: "-# Só a equipe pode configurar cargo pago." });
				return;
			}
			await upsertPaidRole(guild.id, role.id, price, days);
			await replyAsBuilt(interaction, {
				embeds: [
					economyEmbed(
						"Cargo pago",
						`Cargo: <@&${role.id}> · ${fmt(price)} coins\nDuração: ${days} dias`,
						"-# Configurado pela equipe",
					),
				],
			});
			return;
		}
		const roles = await listPaidRoles(guild.id);
		const paid = roles.find((entry) => entry.roleId === role.id);
		if (!paid) {
			await replyAsBuilt(interaction, { content: "-# Esse cargo não está à venda neste servidor." });
			return;
		}
		const debited = await debitWallet(interaction.user.id, paid.price, "/cargopago");
		if (!debited) {
			await replyAsBuilt(interaction, {
				content: `-# Você precisa de ${fmt(paid.price)} coins na carteira.`,
			});
			return;
		}
		await member?.roles.add(role.id).catch(() => null);
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Cargo pago",
					`Você comprou <@&${role.id}> por ${coins(paid.price)}.\nDuração: ${paid.days} dias`,
					"-# Transação concluída",
				),
			],
		});
	},
});
