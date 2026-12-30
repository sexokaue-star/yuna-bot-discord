import { ActivityType, type Client, Events } from "discord.js";
import { INTERVALS } from "@config/constants";
import { ensureCustomEmojis } from "@config/emojis";
import { instanceConfig } from "@config/instance";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { publishScope } from "@core/loader";
import { formatMs } from "@core/terminal";
import { botVersion, printBanner, siteUrl } from "@lib/bot";
import { formatNumber } from "@lib/format";

export default defineEvent({
	name: Events.ClientReady,
	once: true,
	run(client, ready: Client<true>) {
		printBanner(client, ready, instanceConfig().defaultPrefix, publishScope(client), client.loaded);

		const servers = ready.guilds.cache.size;
		const startupMs = Date.now() - client.startedAt;
		client.logger.info(
			{ version: botVersion(), servers, commands: client.commands.size, shards: client.ws.shards.size, startupMs },
			`[READY] Online and ready in ${formatMs(startupMs)}, in ${formatNumber(servers)} ${servers === 1 ? "server" : "servers"}.`,
		);

		ready.user.setStatus("online");
		void updateAppDescription(client, ready);
		void ensureCustomEmojis(ready.application).then((r) =>
			client.logger.info(
				{ emojisNovos: r.total, criados: r.created, setas: r.arrows, online: r.online },
				"[READY] Emojis personalizados prontos.",
			),
		);
		rotatePresence(client, ready);
		client.timers.every("presence", INTERVALS.presenceRotationMs, () => rotatePresence(client, ready));
	},
});

function rotatePresence(client: TestifyClient, ready: Client<true>): void {
	const members = ready.guilds.cache.reduce((total, guild) => total + guild.memberCount, 0);

	const activities = [
		{ type: ActivityType.Watching, name: `${client.commands.size} comandos` },
		{ type: ActivityType.Watching, name: `${ready.guilds.cache.size} servidores` },
		{ type: ActivityType.Watching, name: `${members} membros` },
		{ type: ActivityType.Listening, name: "/ajuda" },
	] as const;

	const activity = activities[Math.floor(Math.random() * activities.length)];
	if (activity) ready.user.setPresence({ activities: [{ name: activity.name, type: activity.type }] });
}

async function updateAppDescription(client: TestifyClient, ready: Client<true>): Promise<void> {
	const site = siteUrl(client.env);
	const description = `Seu servidor, do seu jeito. Moderação, tickets, níveis e muito mais.${site === null ? "" : `\nPainel: ${site}`}`;
	try {
		const app = await ready.application.fetch();
		if (app.description !== description) await ready.application.edit({ description });
	} catch (error) {
		client.logger.warn(
			{ err: error instanceof Error ? error : new Error(String(error)) },
			"[READY] Could not update the Discord app description.",
		);
	}
}
