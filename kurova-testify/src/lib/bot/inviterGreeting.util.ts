import { setTimeout as sleep } from "node:timers/promises";
import {
	AuditLogEvent,
	DiscordAPIError,
	type Guild,
	type MessageCreateOptions,
	PermissionFlagsBits,
	RESTJSONErrorCodes,
	type User,
} from "discord.js";
import { MINUTE_MS } from "@config/constants";
import { instanceConfig } from "@config/instance";
import { botName } from "@core/brand";
import { type TestifyClient } from "@core/client";
import { toError } from "@core/errors";
import { findBlacklistEntry } from "@database/repositories/blacklistRepository";
import { getPrefix } from "@database/repositories/prefixRepository";
import { dashboardLink } from "@lib/bot/dashboard.util";
import {
	partnerButton,
	partnerLink,
	type PartnerLink,
	partnerNote,
	projectLinkButtons,
} from "@lib/bot/projectLinks.util";
import { linkButton, row } from "@lib/discord/components.util";
import { containerPayload } from "@lib/discord/containers.util";
import { embed } from "@lib/discord/embeds.util";
import { escapeMarkdown, inlineCode } from "@lib/format/format.util";

/** Discord writes the audit entry a moment after the join reaches the bot, so a first read can come back without it. */
const AUDIT_RETRY_MS = 3_000;
/** An entry older than this records an earlier time the bot was added, not this one. */
const FRESH_MS = 10 * MINUTE_MS;

type InviterSource = "audit log" | "integration" | "owner";

interface BotAddEntry {
	targetId: string | null;
	executorId: string | null;
	createdTimestamp: number;
}

/** The newest entry that added this bot, if it is recent enough to be the join that just happened. */
export function pickBotAdd(entries: readonly BotAddEntry[], botId: string, now: number): string | null {
	const newest = entries
		.filter((entry) => entry.targetId === botId && now - entry.createdTimestamp <= FRESH_MS)
		.sort((a, b) => b.createdTimestamp - a.createdTimestamp)[0];
	return newest?.executorId ?? null;
}

interface FindOptions {
	wait?: (ms: number) => Promise<unknown>;
	now?: () => number;
}

/** The audit entry every way of adding a bot writes, then the integration for a bot without View Audit Log, then the owner. */
export async function findInviter(
	guild: Guild,
	botId: string,
	{ wait = sleep, now = Date.now }: FindOptions = {},
): Promise<{ user: User; source: InviterSource } | null> {
	const me = guild.members.me;

	if (me?.permissions.has(PermissionFlagsBits.ViewAuditLog) === true) {
		for (const delay of [0, AUDIT_RETRY_MS]) {
			if (delay > 0) await wait(delay);
			// A refusal here falls through to the next way of telling, so it is not an error worth more than that.
			const logs = await guild.fetchAuditLogs({ type: AuditLogEvent.BotAdd, limit: 5 }).catch(() => null);
			const id = logs === null ? null : pickBotAdd([...logs.entries.values()], botId, now());
			// The entry may carry a partial user, so the one written to is fetched whole.
			const user = id === null ? null : await guild.client.users.fetch(id).catch(() => null);
			if (user !== null) return { user, source: "audit log" };
		}
	}

	if (me?.permissions.has(PermissionFlagsBits.ManageGuild) === true) {
		const integrations = await guild.fetchIntegrations().catch(() => null);
		const user = integrations?.find((integration) => integration.account.id === botId)?.user ?? null;
		if (user !== null) return { user, source: "integration" };
	}

	const owner = await guild.fetchOwner().catch(() => null);
	return owner === null ? null : { user: owner.user, source: "owner" };
}

interface GreetingFacts {
	bot: string;
	server: string;
	prefix: string;
	/** The server's overview on the dashboard, where its setup checklist is; null when the dashboard is off. */
	setupUrl: string | null;
	/** The paid host this copy names, for whoever would rather run a copy of their own; null when it names none. */
	partner: PartnerLink | null;
}

export function inviterGreeting(facts: GreetingFacts): MessageCreateOptions {
	const server = escapeMarkdown(facts.server);
	const setUp =
		facts.setupUrl === null
			? "**Configure** — cada recurso tem um comando de configuração, e `/ajuda` lista todos por categoria."
			: "**Configure** — a lista de configuração do painel escolhe canais de boas-vindas, registros e muito mais em poucos cliques.";

	const lines = [
		"Para começar:",
		"",
		`**Veja o que ela faz** — \`/ajuda\`, ou ${inlineCode(`${facts.prefix}ajuda`)} em qualquer canal.`,
		setUp,
		`**Mude o prefixo** — no painel, com \`/painel\`, se ${inlineCode(facts.prefix)} entrar em conflito com outro bot.`,
		"",
		`-# Você recebeu esta mensagem porque adicionou ${facts.bot} a ${server}.`,
		...(facts.partner === null ? [] : [partnerNote(facts.partner)]),
	];
	const buttons = [
		...(facts.setupUrl === null ? [] : [linkButton("Configurar o servidor", facts.setupUrl)]),
		...projectLinkButtons(),
		...(facts.partner === null ? [] : [partnerButton(facts.partner)]),
	];

	return {
		embeds: [
			embed({
				category: "info",
				title: `Obrigado por adicionar ${facts.bot} a ${facts.server}`,
				description: lines.join("\n"),
			}),
		],
		components: buttons.length === 0 ? [] : [row(...buttons)],
	};
}

/** One direct message to whoever added the bot; closed DMs are their choice, so nothing about this can fail the join. */
export async function greetInviter(client: TestifyClient, guild: Guild, options: FindOptions = {}): Promise<void> {
	const botId = client.user?.id;
	if (botId === undefined || !instanceConfig().greetInviter) return;

	const found = await findInviter(guild, botId, options);
	if (found === null || found.user.bot) return;

	try {
		if ((await findBlacklistEntry(found.user.id)) !== null) return;

		const message = inviterGreeting({
			bot: botName(),
			server: guild.name,
			prefix: await getPrefix(guild.id),
			setupUrl: dashboardLink(client.env, `/guilds/${guild.id}`),
			partner: partnerLink(client.env, "greeting"),
		});

		await found.user.send(containerPayload(message));
		client.logger.debug(
			{ guildId: guild.id, source: found.source },
			"[GUILD] Mensagem de boas-vindas inicial enviada.",
		);
	} catch (error) {
		const closed = error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.CannotSendMessagesToThisUser;
		if (closed) {
			client.logger.debug(
				{ guildId: guild.id },
				"[GUILD] Quem adicionou a Kurova está com as mensagens diretas fechadas.",
			);
		} else {
			client.logger.warn(
				{ err: toError(error), guildId: guild.id },
				"[GUILD] Não deu para enviar a mensagem de boas-vindas inicial. A Kurova entrou normalmente.",
			);
		}
	}
}
