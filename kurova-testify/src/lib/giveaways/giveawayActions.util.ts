import { type GiveawaysManager } from "discord-giveaways";
import { type Guild, PermissionFlagsBits, type User } from "discord.js";
import { SECOND_MS } from "@config/constants";
import { type TestifyClient } from "@core/client";
import { UserFacingError } from "@core/errors";
import { Giveaway, type GiveawayRecord } from "@database/models/giveaway.schema";
import { requireSendable } from "@lib/discord/channelPick.util";
import { requirePostable } from "@lib/discord/channels.util";
import { giveaways } from "@lib/giveaways/giveaways.util";
import { giveawayPostMessages, giveawayRerollMessages, type GiveawayRow } from "@testify/shared";

/** The post carries an embed and the reaction people enter with, which Discord refuses without the message history. */
export const GIVEAWAY_PERMISSIONS = [
	PermissionFlagsBits.EmbedLinks,
	PermissionFlagsBits.AddReactions,
	PermissionFlagsBits.ReadMessageHistory,
] as const;

const ANSWER_WITHIN_MS = 15 * SECOND_MS;

/** `discord-giveaways` never settles when a call to Discord fails part-way, so waiting for it has to end here. */
async function answered<T>(work: Promise<T>): Promise<T> {
	let timer: NodeJS.Timeout | undefined;
	const late = new Promise<never>((_, reject) => {
		timer = setTimeout(() => {
			reject(new UserFacingError("O Discord não terminou isso. Olhe o canal do sorteio e tente de novo."));
		}, ANSWER_WITHIN_MS);
	});

	return Promise.race([work, late]).finally(() => {
		clearTimeout(timer);
	});
}

function loadedManager(client: TestifyClient): GiveawaysManager {
	const manager = giveaways(client);
	if (!manager.ready)
		throw new UserFacingError(
			"Os sorteios ainda estão carregando depois da reinicialização. Tente de novo daqui a pouco.",
		);
	return manager;
}

interface StartGiveaway {
	channelId: string;
	prize: string;
	winnerCount: number;
	durationMs: number;
	hostedBy: User;
}

export async function startGiveaway(client: TestifyClient, guild: Guild, draft: StartGiveaway): Promise<void> {
	const channel = await requireSendable(guild, draft.channelId);
	requirePostable(channel, "en", GIVEAWAY_PERMISSIONS);

	await answered(
		loadedManager(client).start(channel, {
			prize: draft.prize,
			winnerCount: draft.winnerCount,
			duration: draft.durationMs,
			hostedBy: draft.hostedBy,
			messages: giveawayPostMessages(draft.winnerCount),
			// The prize is typed by whoever started it, so its win message pings people and never a role or everyone.
			allowedMentions: { parse: ["users"] },
		}),
	);
}

/** `discord-giveaways` finds a giveaway by message id in every server, so each action first checks it is this one's. */
function managerFor(client: TestifyClient, guildId: string, messageId: string, missing: string): GiveawaysManager {
	const manager = loadedManager(client);
	if (!manager.giveaways.some((giveaway) => giveaway.messageId === messageId && giveaway.guildId === guildId)) {
		throw new UserFacingError(missing);
	}
	return manager;
}

export async function endGiveaway(client: TestifyClient, guildId: string, messageId: string): Promise<void> {
	const missing = "Não achei um sorteio em andamento com esse id de mensagem.";
	await answered(
		managerFor(client, guildId, messageId, missing)
			.end(messageId)
			.catch(() => {
				throw new UserFacingError(missing);
			}),
	);
}

export async function rerollGiveaway(client: TestifyClient, guildId: string, messageId: string): Promise<void> {
	const missing = "Não consegui refazer esse sorteio. Confira o id da mensagem.";
	const manager = managerFor(client, guildId, messageId, missing);
	const winnerCount = manager.giveaways.find((giveaway) => giveaway.messageId === messageId)?.winnerCount ?? 1;
	await answered(
		manager.reroll(messageId, { messages: giveawayRerollMessages(winnerCount) }).catch(() => {
			throw new UserFacingError(missing);
		}),
	);
}

export async function deleteGiveaway(client: TestifyClient, guildId: string, messageId: string): Promise<void> {
	const missing = "Não achei um sorteio com esse id de mensagem.";
	await answered(
		managerFor(client, guildId, messageId, missing)
			.delete(messageId)
			.catch(() => {
				throw new UserFacingError(missing);
			}),
	);
}

/** Newest first: a manager opening the screen wants whatever is running now, not the oldest thing they ever ran. */
export async function listGiveaways(client: TestifyClient, guildId: string): Promise<GiveawayRow[]> {
	const rows = await Giveaway.find({ guildId }).sort({ startAt: -1 }).limit(50).lean<GiveawayRecord[]>().exec();

	return rows.map((record) => toRow(record, client));
}

/** One giveaway of this server's by its message, however long ago it ran. */
export async function findGiveaway(
	client: TestifyClient,
	guildId: string,
	messageId: string,
): Promise<GiveawayRow | null> {
	const record = await Giveaway.findOne({ guildId, messageId }).lean<GiveawayRecord>().exec();

	return record === null ? null : toRow(record, client);
}

function toRow(record: GiveawayRecord, client: TestifyClient): GiveawayRow {
	return {
		messageId: record.messageId,
		channelId: record.channelId,
		prize: record.prize,
		winnerCount: record.winnerCount,
		startAt: new Date(record.startAt).toISOString(),
		endAt: new Date(record.endAt).toISOString(),
		ended: record.ended,
		winners: (record.winnerIds ?? []).map((id) => ({ id, tag: client.users.cache.get(id)?.tag ?? null })),
		hostedBy: record.hostedBy ?? null,
	};
}
