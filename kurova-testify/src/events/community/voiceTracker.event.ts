import { Events } from "discord.js";
import { defineEvent } from "@core/event";
import { trackProfile } from "@database/repositories/profileHistoryRepository";

export default defineEvent({
	name: Events.VoiceStateUpdate,
	async run(_client, before, after) {
		if (after.member === null || after.member.user.bot || after.channelId === null) return;
		if (before.channelId === after.channelId) return;
		await trackProfile({
			userId: after.id,
			guildId: after.guild.id,
			kind: "lastVoice",
			value: after.channelId,
			always: true,
		});
	},
});
