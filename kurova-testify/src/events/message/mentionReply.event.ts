import { instanceConfig } from "@config/instance";
import { botName } from "@core/brand";
import { defineMessageHandler } from "@core/message";
import { getPrefix } from "@database/repositories/prefixRepository";
import { partnerButton, partnerLink, partnerNote, projectLinkButtons } from "@lib/bot";
import { canReplyWithEmbed, containerPayload, embed, row } from "@lib/discord";
import { inlineCode } from "@lib/format";

/** Replies when someone mentions the bot on its own, and nothing else. */
export default defineMessageHandler({
	name: "mentionReply",
	order: 5,
	async run(message, client) {
		const botId = client.user?.id;
		if (botId === undefined) return;
		if (!new RegExp(`^<@!?${botId}>$`).test(message.content.trim())) return;
		if (!canReplyWithEmbed(message)) return true;

		const prefix = message.guild === null ? instanceConfig().defaultPrefix : await getPrefix(message.guild.id);
		const partner = partnerLink(client.env, "mention");
		const buttons = [...projectLinkButtons("Suporte"), ...(partner === null ? [] : [partnerButton(partner)])];

		await message.reply(
			containerPayload({
				embeds: [
					embed({
						category: "info",
						title: `Olá, eu sou a ${botName()}`,
						description: [
							`Meu prefixo aqui é ${inlineCode(prefix)}.`,
							"",
							`Use \`/ajuda\` ou ${inlineCode(`${prefix}ajuda`)} para ver tudo o que eu posso fazer.`,
							...(partner === null ? [] : ["", partnerNote(partner)]),
						].join("\n"),
						thumbnail: client.user?.displayAvatarURL(),
					}),
				],
				components: buttons.length === 0 ? [] : [row(...buttons)],
			}),
		);

		return true;
	},
});
