import { Events } from "discord.js";
import { defineEvent } from "@core/event";
import { snapshotProfile } from "@lib/info";

export default defineEvent({
	name: Events.GuildMemberAdd,
	async run(_client, member) {
		await snapshotProfile(member.user, member);
	},
});
