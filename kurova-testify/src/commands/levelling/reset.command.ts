import { ButtonStyle, PermissionFlagsBits } from "discord.js";
import { customId } from "@core/button";
import { defineCommand, inGuild } from "@core/command";
import { button, replyAsBuilt, row, warningEmbed } from "@lib/discord";

/** The dangerous button says what it does and is the red one, unlike the shared confirm row's green Confirm. */
const confirmation = (ownerId: string) =>
	row(
		button({ id: customId("reset", "levels-yes", ownerId), label: "Zerar todos os níveis", style: ButtonStyle.Danger }),
		button({ id: customId("reset", "levels-no", ownerId), label: "Cancelar" }),
	);

export default defineCommand({
	name: "reset",
	description: "Resets level data.",
	category: "levelling",
	private: true,
	guildOnly: true,
	permissions: [PermissionFlagsBits.Administrator],
	subcommands: [
		{
			name: "levels",
			description: "Wipe every level in this server.",
			async run(interaction) {
				inGuild(interaction);
				await replyAsBuilt(interaction, {
					embeds: [
						warningEmbed("Isso vai zerar o nível de **todos** os membros deste servidor. Confirma aqui embaixo."),
					],
					components: [confirmation(interaction.user.id)],
				});
			},
		},
	],
});
