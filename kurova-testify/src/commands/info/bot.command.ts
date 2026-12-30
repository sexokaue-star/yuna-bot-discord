import { arch, type as osType, cpus, freemem, platform, totalmem } from "node:os";
import { version as djsVersion } from "discord.js";
import { instanceConfig } from "@config/instance";
import { botName } from "@core/brand";
import { type TestifyClient } from "@core/client";
import { defineCommand, type CommandInput } from "@core/command";
import { partnerButton, partnerLink, partnerNote, projectLinkButtons } from "@lib/bot";
import { embed, reply, row } from "@lib/discord";
import { discordTime, formatBytes, formatUptime } from "@lib/format";
import { reachFields } from "@lib/info";

async function showUptime(interaction: CommandInput, client: TestifyClient): Promise<void> {
	await reply(interaction, {
		embeds: [
			embed({
				category: "info",
				title: "Tempo online",
				description: [
					`**Processo** ${formatUptime(client.startedAt)}`,
					`**Gateway** ${client.uptime === null ? "não conectado" : formatUptime(Date.now() - client.uptime)}`,
					`**Iniciado** ${discordTime(client.startedAt, "R")}`,
				].join("\n"),
			}),
		],
	});
}

async function showSpecs(interaction: CommandInput, client: TestifyClient): Promise<void> {
	const usage = process.memoryUsage();
	const cpu = cpus()[0];

	await reply(interaction, {
		embeds: [
			embed({
				category: "info",
				title: "Hardware e ambiente de execução",
				fields: [
					{ name: "Plataforma", value: `${osType()} (${platform()} ${arch()})`, inline: true },
					{ name: "CPU", value: cpu?.model.trim() ?? "Desconhecido", inline: true },
					{ name: "Núcleos", value: String(cpus().length), inline: true },
					{ name: "Heap usado", value: formatBytes(usage.heapUsed), inline: true },
					{ name: "RSS", value: formatBytes(usage.rss), inline: true },
					{
						name: "Memória do sistema",
						value: `${formatBytes(totalmem() - freemem())} / ${formatBytes(totalmem())}`,
						inline: true,
					},
					{ name: "Node", value: process.version, inline: true },
					{ name: "discord.js", value: `v${djsVersion}`, inline: true },
					{ name: "Latência", value: `${Math.max(0, Math.round(client.ws.ping))}ms`, inline: true },
				],
			}),
		],
	});
}

async function showInfo(interaction: CommandInput, client: TestifyClient): Promise<void> {
	const partner = partnerLink(client.env, "info");
	const buttons = [...projectLinkButtons(), ...(partner === null ? [] : [partnerButton(partner)])];

	await reply(interaction, {
		embeds: [
			embed({
				category: "info",
				title: `Sobre ${botName()}`,
				description: [
					"Um bot de Discord de código aberto e multifuncional, escrito em TypeScript.",
					...(partner === null ? [] : ["", partnerNote(partner)]),
				].join("\n"),
				fields: [...reachFields(client), { name: "Desenvolvedor", value: instanceConfig().developer, inline: true }],
				thumbnail: client.user?.displayAvatarURL(),
			}),
		],
		components: buttons.length === 0 ? [] : [row(...buttons)],
	});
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
