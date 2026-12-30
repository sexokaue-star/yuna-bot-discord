import { theme } from "@config/theme";
import { defineCommand } from "@core/command";
import { SetupError } from "@core/errors";
import { logAuthor, loggedUser, postToLogChannel, whoAndWhere } from "@lib/bot";
import { embed, reply, successEmbed } from "@lib/discord";
import { oneLine } from "@lib/format";

export default defineCommand({
	name: "bug-report",
	description: "Reports a bug to the developers.",
	category: "developer",
	private: true,
	cooldown: 60_000,
	options: [
		{
			name: "summary",
			description: "What went wrong.",
			type: "string",
			required: true,
			maxLength: 200,
			takesLinks: true,
		},
		{
			name: "details",
			description: "Steps to reproduce it.",
			type: "string",
			required: true,
			maxLength: 1_500,
			takesLinks: true,
		},
	],

	async run(interaction, client) {
		const channelId = client.env.CHANNEL_BUG_REPORT_LOG;
		if (channelId === undefined) throw new SetupError("O relato de erros não está configurado nesta instância.");

		const user = loggedUser(interaction.user);
		const landed = await postToLogChannel(client, channelId, {
			embeds: [
				embed({
					colour: theme.colours.notice,
					author: logAuthor(user),
					title: "🐛 Relato de erro",
					description: `### ${oneLine(interaction.options.getString("summary", true), 200)}\n${interaction.options.getString("details", true)}`,
					fields: whoAndWhere(interaction),
					thumbnail: user.avatarUrl,
				}),
			],
		});
		if (landed === null)
			throw new SetupError("O relato de erros está configurado com um canal onde o bot não consegue postar.");

		await reply(interaction, {
			embeds: [successEmbed("Obrigado. Seu relato foi enviado.")],
		});
	},
});
