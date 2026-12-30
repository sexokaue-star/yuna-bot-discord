import { randomInt } from "node:crypto";
import { PermissionFlagsBits } from "discord.js";
import { defineMessageHandler } from "@core/message";
import { recordTransaction } from "@database/repositories/economyExtrasRepository";
import { adjustWallet } from "@database/repositories/economyRepository";
import { getTreasureConfig } from "@database/repositories/treasureRepository";
import { canPostNow } from "@lib/discord";
import { economyEmbed } from "@lib/economy";
import { formatNumber } from "@lib/format";

interface DropState {
	messagesUntilDrop: number;
	lastDropAt: number;
}

const states = new Map<string, DropState>();

export default defineMessageHandler({
	name: "treasureDrops",
	order: 70,
	async run(message) {
		if (!message.guild) return;

		const config = await getTreasureConfig(message.guild.id);
		if (!config?.isEnabled) return;

		const state = states.get(message.guild.id) ?? {
			messagesUntilDrop: randomInt(config.minMessages, config.maxMessages + 1),
			lastDropAt: 0,
		};

		state.messagesUntilDrop -= 1;

		if (state.messagesUntilDrop > 0 || Date.now() - state.lastDropAt < config.cooldownMs) {
			states.set(message.guild.id, state);
			return;
		}

		// Reset before the payout is awaited, so a message arriving meanwhile cannot find the same drop.
		states.set(message.guild.id, {
			messagesUntilDrop: randomInt(config.minMessages, config.maxMessages + 1),
			lastDropAt: Date.now(),
		});

		const amount = randomInt(config.minAmount, config.maxAmount + 1);
		await adjustWallet(message.guild.id, message.author.id, amount);
		await recordTransaction(message.guild.id, message.author.id, { kind: "drop", amount });

		if (!message.channel.isSendable() || !canPostNow(message.channel, [PermissionFlagsBits.EmbedLinks])) return;

		await message.channel.send({
			embeds: [
				economyEmbed({
					user: message.author,
					tone: "success",
					title: "💰 Tesouro encontrado",
					description: `${message.author} encontrou **${formatNumber(amount)}** coins e guardou no bolso.`,
					subtext: ["Drops caem no chat de tempos em tempos. Veja `/drops`."],
				}),
			],
			allowedMentions: { parse: [] },
		});
	},
});
