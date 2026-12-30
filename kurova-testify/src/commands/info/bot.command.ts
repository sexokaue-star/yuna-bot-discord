import { arch, type as osType, cpus, freemem, totalmem } from "node:os";
import { version as djsVersion } from "discord.js";
import { instanceConfig } from "@config/instance";
import { botName } from "@core/brand";
import { type TestifyClient } from "@core/client";
import { defineCommand, type CommandInput } from "@core/command";
import { botVersion, siteUrl } from "@lib/bot";
import { reply } from "@lib/discord";
import { formatBytes, formatUptime } from "@lib/format";
import { botInfoCard, isListed, specsCard, uptimeCard } from "@lib/info";
import { inviteUrl } from "@testify/shared";

async function showUptime(interaction: CommandInput, client: TestifyClient): Promise<void> {
	const site = siteUrl(client.env);
	await reply(
		interaction,
		uptimeCard({
			name: botName(),
			avatarUrl: client.user?.displayAvatarURL(),
			processMs: Date.now() - client.startedAt,
			gatewayMs: client.uptime,
			latencyMs: client.ws.ping,
			version: botVersion(),
			statusUrl: site === null ? null : `${site}/status`,
			supportUrl: instanceConfig().supportServer,
		}),
	);
}

function bytesPt(bytes: number): string {
	return formatBytes(bytes).replace(".", ",");
}

async function showSpecs(interaction: CommandInput, client: TestifyClient): Promise<void> {
	const usage = process.memoryUsage();
	const cpu = cpus()[0];
	const site = siteUrl(client.env);

	await reply(
		interaction,
		specsCard({
			name: botName(),
			avatarUrl: client.user?.displayAvatarURL(),
			platform: `${osType()} ${arch()}`,
			cores: cpus().length,
			latencyMs: client.ws.ping,
			botMemory: bytesPt(usage.rss),
			serverMemory: `${bytesPt(totalmem() - freemem()).replace(/ [A-Z]+$/, "")} / ${bytesPt(totalmem())}`,
			nodeMajor: process.version.replace(/^v(\d+).*/, "$1"),
			cpuModel: (cpu?.model.trim() ?? "Desconhecido").replace(/ Processor$/, ""),
			discordJsVersion: djsVersion,
			heapUsed: bytesPt(usage.heapUsed),
			version: botVersion(),
			statusUrl: site === null ? null : `${site}/status`,
			supportUrl: instanceConfig().supportServer,
		}),
	);
}

async function showInfo(interaction: CommandInput, client: TestifyClient): Promise<void> {
	const config = instanceConfig();
	await reply(
		interaction,
		botInfoCard({
			name: botName(),
			avatarUrl: client.user?.displayAvatarURL(),
			latencyMs: client.ws.ping,
			onlineFor: formatUptime(client.startedAt),
			guilds: client.guilds.cache.size,
			members: client.guilds.cache.reduce((total, guild) => total + guild.memberCount, 0),
			commands: client.commands.filter(isListed).size,
			prefix: config.defaultPrefix,
			version: botVersion(),
			developer: config.developer,
			inviteUrl: client.user === null ? null : inviteUrl(client.user.id),
			supportUrl: config.supportServer,
		}),
	);
}

export default defineCommand({
	name: "bot",
	description: "Information about the bot itself.",
	category: "info",
	private: true,
	subcommands: [
		{ name: "info", description: "General information about the bot.", run: showInfo },
		{ name: "uptime", description: "How long the bot has been running.", run: showUptime },
		{ name: "specs", description: "Hardware and runtime details.", run: showSpecs },
	],
});
