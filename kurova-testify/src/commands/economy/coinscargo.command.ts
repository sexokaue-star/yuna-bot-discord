import { PermissionFlagsBits } from "discord.js";
import { defineCommand, inGuild } from "@core/command";
import { listRoleCoins, upsertRoleCoins } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, fmt } from "@lib/economy";

export default defineCommand({
	name: "coinscargo",
	description: "Mostra ou configura coins por cargo.",
	category: "economy",
	guildOnly: true,
	options: [
		{ name: "cargo", description: "O cargo.", type: "role" },
		{ name: "quantia", description: "Coins por dia (só equipe, para configurar).", type: "integer", min: 0 },
	],
	async run(interaction) {
		const guild = inGuild(interaction);
		const role = interaction.options.getRole("cargo");
		const amount = interaction.options.getInteger("quantia");
		if (role && amount !== null) {
			const member = await guild.members.fetch(interaction.user.id).catch(() => null);
			if (!member?.permissions.has(PermissionFlagsBits.ManageRoles)) {
				await replyAsBuilt(interaction, { content: "-# Só a equipe pode configurar coins por cargo." });
				return;
			}
			await upsertRoleCoins(guild.id, role.id, amount);
		}
		const entries = await listRoleCoins(guild.id);
		const lines = entries.map((entry) => `Cargo <@&${entry.roleId}> recebe\n**${fmt(entry.amount)} coins** por dia.`);
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Coins por cargo",
					lines.length > 0 ? lines.join("\n\n") : "Nenhum cargo configurado neste servidor.",
					"-# Configurado pela equipe",
				),
			],
		});
	},
});
