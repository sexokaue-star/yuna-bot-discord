import { Events } from "discord.js";
import { defineEvent } from "@core/event";
import { trackProfile } from "@database/repositories/profileHistoryRepository";
import { hasNitroSign } from "@lib/info";

export default defineEvent({
	name: Events.UserUpdate,
	async run(_client, before, after) {
		if (after.bot) return;
		await Promise.all([
			before.username === after.username
				? Promise.resolve()
				: trackProfile({ userId: after.id, kind: "username", value: after.username }),
			before.displayName === after.displayName
				? Promise.resolve()
				: trackProfile({ userId: after.id, kind: "displayName", value: after.displayName }),
			before.avatar === after.avatar
				? Promise.resolve()
				: trackProfile({ userId: after.id, kind: "avatar", value: after.avatar ?? "sem-foto" }),
			before.banner === after.banner
				? Promise.resolve()
				: trackProfile({ userId: after.id, kind: "banner", value: after.banner ?? "sem-banner" }),
			hasNitroSign(after) ? trackProfile({ userId: after.id, kind: "nitroSeen", value: "sim" }) : Promise.resolve(),
		]);
	},
});
