import { PermissionFlagsBits } from "discord.js";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { addXp } from "@database/repositories/levelRepository";
import { personText, replyAsBuilt, successEmbed } from "@lib/discord";
import { formatNumber } from "@lib/format";

export default defineCommand({
	name: "give",
	description: "Grants XP to a member.",
	category: "levelling",
	guildOnly: true,
	permissions: [PermissionFlagsBits.Administrator],
	subcommands: [
		{
			name: "xp",
			description: "Add XP to a member.",
			options: [
				{ name: "user", description: "Who to give XP to.", type: "user", required: true },
				{ name: "amount", description: "How much XP to give.", type: "integer", required: true, min: 1 },
			],
			async run(interaction) {
				const guild = inGuild(interaction);
				const target = interaction.options.getUser("user", true);
				const amount = interaction.options.getInteger("amount", true);

				if (target.bot) throw new UserFacingError("Bots não ganham XP.");

				const updated = await addXp(guild.id, target.id, amount);
				await replyAsBuilt(interaction, {
					embeds: [
						successEmbed(
							`Você deu **${formatNumber(amount)}** de XP para ${personText(target)}. Agora está no nível **${updated.level}**.`,
						),
					],
				});
			},
		},
	],
});
