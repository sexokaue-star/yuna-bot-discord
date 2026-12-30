import {
	GUILD_PAGE_SIZE,
	guildSummaries,
	type GuildSummary,
	renderGuildPage,
} from "@commands/owner/subcommands/guildList.command";
import { UserFacingError } from "@core/errors";
import { paginatedButton } from "@lib/discord";

export default paginatedButton<GuildSummary>({
	id: "guilds",
	pageSize: GUILD_PAGE_SIZE,
	// Asked on every page as `/owner guild-list` asks it, so somebody no longer an owner cannot keep paging.
	resolve: (_key, context) => {
		if (!context.client.isOwner(context.userId)) throw new UserFacingError("Só os donos do bot podem usar isto.");
		return Promise.resolve(guildSummaries(context.client));
	},
	render: renderGuildPage,
});
