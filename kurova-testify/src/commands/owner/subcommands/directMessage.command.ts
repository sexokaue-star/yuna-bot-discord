import { botName } from "@core/brand";
import { defineCommand } from "@core/command";
import { UserFacingError } from "@core/errors";
import { containerPayload, embed, personText, reply, successEmbed } from "@lib/discord";

export default defineCommand({
	name: "dm",
	description: "Sends a direct message through the bot.",
	category: "owner",
	private: true,
	ownerOnly: true,
	options: [
		{ name: "user", description: "Who to message.", type: "user", required: true },
		{ name: "message", description: "What to say.", type: "string", required: true, maxLength: 1_800 },
	],

	async run(interaction) {
		const target = interaction.options.getUser("user", true);
		const content = interaction.options.getString("message", true);

		try {
			await target.send(
				containerPayload({
					embeds: [
						embed({
							category: "owner",
							title: `Uma mensagem de ${botName()}`,
							description: content,
							footer: `Enviado por ${interaction.user.username}`,
						}),
					],
				}),
			);
		} catch {
			throw new UserFacingError(
				"Não consegui enviar uma mensagem direta para essa pessoa. As DMs dela provavelmente estão fechadas.",
			);
		}

		await reply(interaction, {
			embeds: [successEmbed(`Mensagem entregue para ${personText(target)}.`)],
		});
	},
});
