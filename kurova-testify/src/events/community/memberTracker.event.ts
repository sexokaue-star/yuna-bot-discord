import { Events } from "discord.js";
import { defineEvent } from "@core/event";
import { trackProfile } from "@database/repositories/profileHistoryRepository";
import { snapshotProfile } from "@lib/info";

export default defineEvent({

	name: Events.GuildMemberUpdate,
	async run(_client, before, after) {
		if (after.user.bot) return;
		const guildId = after.guild.id;
		await Promise.all([
			snapshotProfile(after.user, after),
			before.premiumSince === null && after.premiumSince !== null
				? trackProfile({
						userId: after.id,
						guildId,
						kind: "boostStart",
						value: after.premiumSince.toISOString(),
						at: after.premiumSince,
					})
				: Promise.resolve(),
			before.premiumSince !== null && after.premiumSince === null
				? trackProfile({ userId: after.id, guildId, kind: "boostEnd", value: before.premiumSince.toISOString() })
				: Promise.resolve(),
		]);
	},
});
