import { ActivityType, type Client, Events } from "discord.js";
import { INTERVALS, SECOND_MS } from "@config/constants";
import { ensureCustomEmojis } from "@config/emojis";
import { instanceConfig } from "@config/instance";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { publishScope } from "@core/loader";
import { formatMs } from "@core/terminal";
import { BOT_AVATAR_HASH, botAvatar, botVersion, ensureDiscordWebhookEvents, printBanner, siteUrl } from "@lib/bot";
import { formatNumber } from "@lib/format";

export default defineEvent({
	name: Events.ClientReady,
	once: true,
	run(client, ready: Client<true>) {
		printBanner(client, ready, instanceConfig().defaultPrefix, publishScope(client), client.loaded);

		const servers = ready.guilds.cache.size;
		const startupMs = Date.now() - client.startedAt;
		client.logger.info(
			{
				versao: botVersion(),
				servidores: servers,
				comandos: client.commands.size,
				fragmentos: client.ws.shards.size,
				inicioMs: startupMs,
			},
			`[READY] Online e pronta em ${formatMs(startupMs)}, em ${formatNumber(servers)} ${servers === 1 ? "servidor" : "servidores"}.`,
		);

		ready.user.setStatus("online");
		void syncBotAvatar(client, ready);
		void updateAppDescription(client, ready);
		scheduleWebhookEvents(client, ready);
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

let presenceIndex = 0;

function rotatePresence(client: TestifyClient, ready: Client<true>): void {
	const members = ready.guilds.cache.reduce((total, guild) => total + guild.memberCount, 0);
	const shards = client.ws.shards.size;
	const shardId = client.ws.shards.firstKey() ?? 0;
	const ping = Math.max(0, Math.round(client.ws.ping));

	const activities = [
		{ type: ActivityType.Watching, name: `${client.commands.size} comandos` },
		{ type: ActivityType.Watching, name: `${ready.guilds.cache.size} servidores` },
		{ type: ActivityType.Watching, name: `${members} membros` },
		{ type: ActivityType.Listening, name: "/ajuda" },
		{ type: ActivityType.Watching, name: `shard ${shardId}/${shards} · ${ping}ms` },
	] as const;

	const activity = activities[presenceIndex % activities.length];
	presenceIndex += 1;
	if (activity) ready.user.setPresence({ activities: [{ name: activity.name, type: activity.type }] });
}

async function syncBotAvatar(client: TestifyClient, ready: Client<true>): Promise<void> {
	if (BOT_AVATAR_HASH !== null && ready.user.avatar === BOT_AVATAR_HASH) return;
	try {
		await ready.user.setAvatar(botAvatar());
		client.logger.info({ avatar: ready.user.avatar }, "[READY] Avatar do bot atualizado.");
	} catch (error) {
		client.logger.warn(
			{ err: error instanceof Error ? error : new Error(String(error)) },
			"[READY] Não deu para atualizar o avatar do bot no Discord.",
		);
	}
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
			"[READY] Não deu para atualizar a descrição do app no Discord.",
		);
	}
}

/** Discord pings the webhook address while it is saved, so this waits for the website and tries again. */
function scheduleWebhookEvents(client: TestifyClient, ready: Client<true>, attempt = 0): void {
	const site = siteUrl(client.env);
	if (site === null || !site.startsWith("https://") || client.lensTarget.inBot === null) return;
	client.timers.after("shardlens-webhooks", (attempt === 0 ? 20 : 30) * SECOND_MS, async () => {
		const on = await ensureDiscordWebhookEvents(ready.application, `${site}/api/discord/events`, client.logger);
		if (!on && attempt < 4) scheduleWebhookEvents(client, ready, attempt + 1);
	});
}
