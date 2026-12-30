import { PermissionFlagsBits } from "discord.js";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { listRolePay, removeRolePay, saveRolePay } from "@database/repositories/economyExtrasRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed } from "@lib/economy";
import { escapeMarkdown, formatNumber } from "@lib/format";

export default defineCommand({
	name: "cargopago",
	description: "Sets a role that pays coins to its holders, claimed with /coinscargo.",
	category: "economy",
	private: true,
	guildOnly: true,
	permissions: [PermissionFlagsBits.ManageGuild],
	options: [
		{ name: "role", description: "The role that pays. Leave blank to list them.", type: "role" },
		{ name: "amount", description: "Coins each claim pays.", type: "integer", min: 1, max: 1_000_000 },
		{ name: "hours", description: "Hours between claims. 24 unless you say.", type: "integer", min: 1, max: 720 },
		{ name: "remove", description: "Take this role's pay away instead.", type: "boolean" },
	],

	async run(interaction) {
		const guild = inGuild(interaction);
		const role = interaction.options.getRole("role");

		if (role === null) {
			const configs = await listRolePay(guild.id);
			await replyAsBuilt(interaction, {
				embeds: [
					economyEmbed({
						user: interaction.user,
						title: "👑 Cargos que pagam coins",
						description:
							configs.length === 0
								? "Nenhum cargo paga coins ainda.\n-# Configure um com `/cargopago` escolhendo o cargo e o valor."
								: configs
										.map(
											(config) =>
												`<@&${config.roleId}> — **${formatNumber(config.amount)}** coins a cada ${String(config.intervalHours)}h`,
										)
										.join("\n"),
						subtext: ["Quem tem o cargo coleta com `/coinscargo`."],
					}),
				],
				allowedMentions: { parse: [] },
			});
			return;
		}

		if (interaction.options.getBoolean("remove") === true) {
			const removed = await removeRolePay(guild.id, role.id);
			if (!removed) throw new UserFacingError(`**${escapeMarkdown(role.name)}** não pagava coins.`);
			await replyAsBuilt(interaction, {
				embeds: [
					economyEmbed({
						user: interaction.user,
						tone: "warning",
						title: "👑 Cargo pago removido",
						description: `**${escapeMarkdown(role.name)}** não paga mais coins.`,
						subtext: ["Quem já coletou fica com o que coletou."],
					}),
				],
			});
			return;
		}

		const amount = interaction.options.getInteger("amount");
		if (amount === null) {
			throw new UserFacingError("Informe o valor na opção `amount`, ou use `remove` para tirar o cargo pago.");
		}
		const hours = interaction.options.getInteger("hours") ?? 24;
		await saveRolePay(guild.id, role.id, amount, hours, interaction.user.id);

		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: interaction.user,
					tone: "success",
					title: "👑 Cargo pago configurado",
					description: `<@&${role.id}> agora paga **${formatNumber(amount)}** coins a cada ${String(hours)}h.`,
					subtext: ["Quem tem o cargo coleta com `/coinscargo`."],
				}),
			],
			allowedMentions: { parse: [] },
		});
	},
});
