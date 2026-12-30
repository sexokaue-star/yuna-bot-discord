import { defineMessageHandler } from "@core/message";
import { trackProfile } from "@database/repositories/profileHistoryRepository";

const seen = new Map<string, number>();
const THROTTLE_MS = 5 * 60 * 1000;

export default defineMessageHandler({
	name: "profileTracker",
	order: 1,
	async run(message) {
		if (message.guildId === null || message.author.bot) return;
		const key = `${message.guildId}:${message.author.id}`;
		const now = Date.now();
		if (now - (seen.get(key) ?? 0) < THROTTLE_MS) return;
		seen.set(key, now);
		await trackProfile({
			userId: message.author.id,
			guildId: message.guildId,
			kind: "lastMessage",
			value: message.channelId,
			always: true,
		});
	},
});
