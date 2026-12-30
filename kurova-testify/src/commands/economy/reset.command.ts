import { ButtonStyle, PermissionFlagsBits } from "discord.js";
import { customId } from "@core/button";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { deleteAccount } from "@database/repositories/economyRepository";
import { button, personText, replyAsBuilt, row, successEmbed, warningEmbed } from "@lib/discord";
import { escapeMarkdown } from "@lib/format";

/** The dangerous button says what it does and is the red one, unlike the shared confirm row's green Confirm. */
const confirmation = (what: "economy" | "levels", label: string, ownerId: string) =>
	row(
		button({ id: customId("reset", `${what}-yes`, ownerId), label, style: ButtonStyle.Danger }),
		button({ id: customId("reset", `${what}-no`, ownerId), label: "Cancelar" }),
	);

export default defineCommand({
	name: "reset",
	description: "Resets economy or level data.",
	category: "economy",
	private: true,
	guildOnly: true,
	permissions: [PermissionFlagsBits.Administrator],
	subcommands: [
		{
			name: "user",
			description: "Wipe one member's economy account.",
			options: [{ name: "user", description: "Whose account to wipe.", type: "user", required: true }],
			async run(interaction) {
				const guild = inGuild(interaction);
				const target = interaction.options.getUser("user", true);

				const deleted = await deleteAccount(guild.id, target.id);
				if (!deleted) throw new UserFacingError(`${escapeMarkdown(target.username)} não tem uma conta aqui.`);

				await replyAsBuilt(interaction, {
					embeds: [successEmbed(`Apaguei a conta de economia de ${personText(target)}.`)],
				});
			},
		},
		{
			name: "server",
			description: "Wipe every economy account in this server.",
			async run(interaction) {
				await replyAsBuilt(interaction, {
					embeds: [
						warningEmbed(
							"Isso vai apagar **todas** as contas de economia deste servidor. Não tem como desfazer. Confirma aqui embaixo.",
						),
					],
					components: [confirmation("economy", "Apagar tudo", interaction.user.id)],
				});
			},
		},
		{
			name: "levels",
			description: "Wipe every level in this server.",
			async run(interaction) {
				await replyAsBuilt(interaction, {
					embeds: [
						warningEmbed("Isso vai zerar o nível de **todos** os membros deste servidor. Confirma aqui embaixo."),
					],
					components: [confirmation("levels", "Zerar todos os níveis", interaction.user.id)],
				});
			},
		},
	],
});
