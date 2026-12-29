import { setTimeout as wait } from "node:timers/promises";
import { defineCommand } from "@core/command";
import { UserFacingError } from "@core/errors";
import { containerPayload, embed, reply } from "@lib/discord";
import { escapeMarkdown } from "@lib/format";
import { HACK_STAGES, hackData, hackFields, hackProgress } from "@lib/games";

const STAGE_MS = 1_500;

export default defineCommand({
	name: "hack",
	description: "Pretends to hack the mentioned user. It is entirely fake.",
	category: "fun",
	guildOnly: true,
	cooldown: 30_000,
	options: [{ name: "user", description: "The user to 'hack'.", type: "user", required: true }],

	async run(interaction, client) {
		const target = interaction.options.getUser("user", true);
		if (target.id === client.user?.id) throw new UserFacingError("Boa tentativa. Eu já sei todas as minhas senhas.");
		if (target.bot) throw new UserFacingError("Bot não tem nada que valha hackear. Escolhe uma pessoa.");

		const self = target.id === interaction.user.id;
		const name = target.username;

		await reply(interaction, {
			content: self
				? `Hackeando você mesmo, **${escapeMarkdown(name)}**? Corajoso. Começando…`
				: `Começando o processo em **${escapeMarkdown(name)}**…`,
		});

		for (const [index, stage] of HACK_STAGES.entries()) {
			await wait(STAGE_MS);
			await interaction.editReply(
				containerPayload({ content: `${stage}\n${hackProgress(index + 1, HACK_STAGES.length)}` }),
			);
		}

		await wait(STAGE_MS);

		const result = embed({
			category: "fun",
			title: `Os “dados” de ${escapeMarkdown(name)}`,
			description: "Nada disso é real. É só um comando de brincadeira.",
			fields: hackFields(name, hackData()),
			thumbnail: target.displayAvatarURL(),
			footer: `Pedido por ${interaction.user.username}`,
		});

		await interaction.editReply(containerPayload({ content: "✅ Missão cumprida.", embeds: [result] }));
	},
});
