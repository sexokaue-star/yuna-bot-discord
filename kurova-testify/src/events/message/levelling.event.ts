import { randomInt } from "node:crypto";
import { LEVELLING, SECOND_MS } from "@config/constants";
import { theme } from "@config/theme";
import { defineMessageHandler } from "@core/message";
import { awardXp, getLevelSettings } from "@database/repositories/levelRepository";
import { getTuning } from "@database/repositories/tuningRepository";
import { recordAction } from "@lib/bot";
import { canPostNow, containerPayload } from "@lib/discord";
import { applyLevelRewards, earnsXp, multiplierFor, normaliseSettings } from "@lib/levelling";
import { atRate } from "@testify/shared";

const CONGRATULATIONS = [
	"Parabéns, {user}! Você alcançou o nível **{level}**!",
	"{user} acabou de chegar ao nível **{level}**. Mandou bem!",
	"Muito bem, {user} — nível **{level}**!",
	"{user} subiu para o nível **{level}**!",
];

export default defineMessageHandler({
	name: "levelling",
	order: 40,
	async run(message, client) {
		if (!message.guild || message.member === null) return;

		const config = normaliseSettings(await getLevelSettings(message.guild.id));
		const roleIds = [...message.member.roles.cache.keys()];
		const channelId = message.channel.isThread() ? (message.channel.parentId ?? message.channelId) : message.channelId;
		if (!earnsXp(config, channelId, roleIds)) return;

		const tuning = await getTuning(message.guild.id);
		const base = randomInt(LEVELLING.xpPerMessageMin, LEVELLING.xpPerMessageMax + 1) * multiplierFor(config, roleIds);
		const amount = atRate(base, tuning.xpRate);
		const result = await awardXp(message.guild.id, message.author.id, amount, tuning.xpCooldownSeconds * SECOND_MS);
		if (!result?.levelledUp) return;
		recordAction(client, "level_up", message.guild.id);

		const level = result.record.level;
		await applyLevelRewards(message.member, config, level, client.logger);

		if (!config.announce) return;

		const target =
			config.levelUpChannelId === null
				? message.channel
				: await client.channels.fetch(config.levelUpChannelId).catch(() => null);

		if (!target?.isTextBased() || !target.isSendable() || !canPostNow(target)) return;

		const template = CONGRATULATIONS[randomInt(CONGRATULATIONS.length)]!;
		await target.send(
			containerPayload({
				content: `${theme.emoji.confetti} ${template
					.replace("{user}", `<@${message.author.id}>`)
					.replace("{level}", String(level))}`,
				allowedMentions: { users: [message.author.id] },
			}),
		);
	},
});
