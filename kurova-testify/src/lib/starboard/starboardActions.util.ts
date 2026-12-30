import {
	ComponentType,
	DiscordAPIError,
	type Guild,
	type Message,
	type MessageEditOptions,
	type MessageReaction,
	type PartialMessageReaction,
	PermissionFlagsBits,
	ReactionType,
	RESTJSONErrorCodes,
} from "discord.js";
import { MINUTE_MS } from "@config/constants";
import { type TestifyClient } from "@core/client";
import { toError, UserFacingError } from "@core/errors";
import {
	claimStarPost,
	countStarPosts,
	deleteStarPost,
	findStarPost,
	getStarboardSettings,
	markStarPostRemoved,
	recordStars,
	releaseStaleClaim,
	saveStarboardSettings,
	setBoardMessage,
	starPostsOf,
	type StoredStarPost,
} from "@database/repositories/starboardRepository";
import { recordAction } from "@lib/bot/shardlens.util";
import { ageRestricted, canPostIn } from "@lib/discord/channels.util";
import { linkButton, row } from "@lib/discord/components.util";
import {
	container,
	containerMessage,
	containerPayload,
	gallery,
	sectionWithThumbnail,
	text,
} from "@lib/discord/containers.util";
import { type ContainerPart } from "@lib/discord/discord.types";
import { shownIn } from "@lib/discord/forwards.util";
import { channelUrl } from "@lib/format/format.util";
import { nextPlace } from "@lib/settings/postingPlace.util";
import { VOTER_PAGE } from "@lib/starboard/starboard.constants";
import { starboardPost, starLine, starsFrom, type StarredMessage } from "@lib/starboard/starboardPanel.util";
import { STARBOARD_EMOJI, STARBOARD_LIMITS, type StarboardPatch, type StarboardSettings } from "@testify/shared";

export const BOARD_NEEDS = [PermissionFlagsBits.EmbedLinks] as const;

export async function readStarboardSettings(guild: Guild): Promise<StarboardSettings> {
	const [stored, posts] = await Promise.all([getStarboardSettings(guild.id), countStarPosts(guild.id)]);
	const channelId = stored?.channelId ?? null;

	return {
		enabled: stored?.enabled ?? false,
		channelId,
		threshold: stored?.threshold ?? STARBOARD_LIMITS.defaultThreshold,
		selfStar: stored?.selfStar ?? false,
		canSend: channelId !== null && canPostIn(guild, channelId, BOARD_NEEDS),
		posts,
	};
}

export async function applyStarboardSettings(
	guild: Guild,
	patch: StarboardPatch,
	updatedBy: string | null,
): Promise<StarboardSettings> {
	const current = await readStarboardSettings(guild);
	const nowhere = "Escolha um canal para os destaques antes de ativá-los.";

	await saveStarboardSettings(
		guild.id,
		{
			...nextPlace(guild, current, patch, nowhere, BOARD_NEEDS),
			threshold: patch.threshold ?? current.threshold,
			selfStar: patch.selfStar ?? current.selfStar,
		},
		updatedBy,
	);
	return readStarboardSettings(guild);
}

/** A number typed into the panel's form, refused in words rather than clamped behind the reader's back. */
export function parseThreshold(input: string): number {
	const value = Number(input.trim());
	const { minThreshold, maxThreshold } = STARBOARD_LIMITS;

	if (!Number.isInteger(value) || value < minThreshold || value > maxThreshold) {
		throw new UserFacingError(
			`Escolha um número inteiro de estrelas de ${String(minThreshold)} a ${String(maxThreshold)}.`,
		);
	}
	return value;
}

function starred(message: Message<true>): StarredMessage {
	const { content, attachments, embeds } = shownIn(message);
	const image =
		attachments.find((attachment) => attachment.contentType?.startsWith("image/") === true)?.url ??
		embeds.find((entry) => entry.image !== null || entry.thumbnail !== null)?.image?.url ??
		embeds.find((entry) => entry.thumbnail !== null)?.thumbnail?.url ??
		null;

	return {
		guildId: message.guildId,
		channelId: message.channelId,
		channelName: message.channel.name,
		messageId: message.id,
		authorName: message.member?.displayName ?? message.author.username,
		authorAvatar: message.author.displayAvatarURL({ size: 128 }),
		content,
		imageUrl: image,
	};
}

/** The stars that count, and whether the author's own was left out, which is the usual surprise. */
async function countStars(
	reaction: MessageReaction,
	authorId: string,
	selfStar: boolean,
): Promise<{ stars: number; ownStar: boolean }> {
	if (reaction.count > VOTER_PAGE) return { stars: reaction.count, ownStar: false };
	const normal = await reaction.users.fetch({ limit: VOTER_PAGE });
	// Super reactions are listed on their own, and the count holds both kinds.
	const all =
		normal.size < reaction.count
			? normal.concat(await reaction.users.fetch({ limit: VOTER_PAGE, type: ReactionType.Burst }))
			: normal;
	const voters = [...all.values()];
	return {
		stars: starsFrom(voters, authorId, selfStar),
		ownStar: !selfStar && voters.some((voter) => voter.id === authorId),
	};
}

/** 50001 and 50013: a permission the operator can grant. */
const NO_ACCESS = new Set<number>([RESTJSONErrorCodes.MissingAccess, RESTJSONErrorCodes.MissingPermissions]);

function lacksAccess(error: unknown): boolean {
	return error instanceof DiscordAPIError && NO_ACCESS.has(Number(error.code));
}

/** A claim this old that never posted was left by a run that failed, and would keep its message off the board. */
const STALE_CLAIM_MS = MINUTE_MS;

/** The words and pictures a repost already shows, read back out of its container. */
function shownInPost(component: unknown, found: { texts: string[]; thumbnail: string | null; images: string[] }): void {
	if (typeof component !== "object" || component === null) return;
	const node = component as {
		type?: number;
		content?: string;
		components?: unknown[];
		accessory?: unknown;
		media?: { url?: string };
		items?: { media?: { url?: string } }[];
	};

	if (node.type === ComponentType.TextDisplay && typeof node.content === "string") found.texts.push(node.content);
	if (node.type === ComponentType.Thumbnail && typeof node.media?.url === "string") found.thumbnail = node.media.url;
	if (node.type === ComponentType.MediaGallery) {
		for (const item of node.items ?? []) {
			if (typeof item.media?.url === "string") found.images.push(item.media.url);
		}
	}
	for (const child of node.components ?? []) shownInPost(child, found);
	if (node.accessory !== undefined) shownInPost(node.accessory, found);
}

/**
 * The same repost with a new count. A V2 post cannot be edited by its content alone, so the whole container
 * is rebuilt from what it already shows; a repost from before the containers is converted on this edit.
 */
function recountPost(message: Message, guildId: string, post: StoredStarPost, stars: number): MessageEditOptions {
	const jump: ContainerPart = row(
		linkButton("Ir para a mensagem", channelUrl(guildId, post.channelId, post.messageId)),
	);
	const line = starLine(stars, post.channelId);

	if (message.embeds.length > 0) {
		return containerPayload({
			content: line,
			embeds: message.embeds,
			components: [jump],
			allowedMentions: { parse: [] },
		});
	}

	const found: { texts: string[]; thumbnail: string | null; images: string[] } = {
		texts: [],
		thumbnail: null,
		images: [],
	};
	for (const component of message.components) shownInPost(component.toJSON(), found);

	const rest = found.texts.filter((part) => !part.startsWith(`${STARBOARD_EMOJI} **`)).join("\n\n");
	const parts: ContainerPart[] = [text(line)];
	if (rest !== "") parts.push(found.thumbnail === null ? text(rest) : sectionWithThumbnail(rest, found.thumbnail));
	for (const url of found.images) parts.push(gallery(url));
	parts.push(jump);

	return { ...containerMessage(container({ parts })), allowedMentions: { parse: [] } };
}

/** Moves the count on a repost; one a moderator has deleted is remembered, so it is never posted again. */
async function updateRepost(client: TestifyClient, guild: Guild, post: StoredStarPost, stars: number): Promise<void> {
	const updated = await recordStars(guild.id, post.messageId, stars);
	const boardChannelId = updated?.boardChannelId ?? null;
	const boardMessageId = updated?.boardMessageId ?? null;
	if (boardChannelId === null || boardMessageId === null) return;

	const board = await guild.channels.fetch(boardChannelId).catch(() => null);
	if (board?.isTextBased() !== true) return;

	const posted = await board.messages.fetch(boardMessageId).catch((error: unknown) => {
		if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownMessage) return null;
		throw error;
	});
	if (posted === null) {
		await markStarPostRemoved(guild.id, post.messageId);
		return;
	}

	await board.messages
		.edit(boardMessageId, recountPost(posted, guild.id, post, stars))
		.catch(async (error: unknown) => {
			if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownMessage) {
				await markStarPostRemoved(guild.id, post.messageId);
				return;
			}
			if (!lacksAccess(error)) throw error;
			client.logger.warn(
				{ guildId: guild.id, boardId: board.id, messageId: post.messageId },
				"[STARBOARD] Não consigo atualizar as estrelas de uma republicação. Dê Ver Canal e Enviar Mensagens no canal do quadro.",
			);
		});
}

/** Called for every ⭐ added or taken away; anything else is ignored before a single query. */
export async function handleStarChange(
	client: TestifyClient,
	partial: MessageReaction | PartialMessageReaction,
): Promise<void> {
	if (client.paused || partial.emoji.name !== STARBOARD_EMOJI) return;
	const guild = partial.message.guild;
	if (guild === null) return;

	const where = { guildId: guild.id, channelId: partial.message.channelId, messageId: partial.message.id };
	const trace = (reason: string): void => {
		client.logger.debug(where, `[STARBOARD] ${reason}`);
	};

	const settings = await getStarboardSettings(guild.id);
	if (settings?.enabled !== true || settings.channelId === null)
		return trace("Os destaques estão desligados neste servidor.");
	// Stars on the board itself would repost the board to itself.
	if (partial.message.channelId === settings.channelId) return trace("Um ⭐ no próprio quadro não conta.");

	const unreadable = (error: unknown): null => {
		if (lacksAccess(error)) {
			client.logger.warn(
				where,
				"[STARBOARD] Não consigo ler uma mensagem destacada. Dê Ver Canal e Ler Histórico de Mensagens no canal dela.",
			);
		} else {
			client.logger.debug({ ...where, err: toError(error) }, "[STARBOARD] Uma mensagem destacada sumiu.");
		}
		return null;
	};
	const reaction = partial.partial ? await partial.fetch().catch(unreadable) : partial;
	if (reaction === null) return;
	const message = reaction.message.partial ? await reaction.message.fetch().catch(unreadable) : reaction.message;
	if (message?.inGuild() !== true || message.system) return;

	// Nothing from an age-restricted channel reaches a board that is not one.
	const board = await guild.channels.fetch(settings.channelId).catch(() => null);
	if (ageRestricted(message.channel) && !ageRestricted(board))
		return trace("Um ⭐ em um canal restrito por idade não chega a um quadro que não é restrito.");

	let existing = await findStarPost(guild.id, message.id);
	if (existing?.removed === true)
		return trace("Um moderador tirou a republicação desta mensagem, então ela fica fora.");
	if (
		existing?.boardMessageId === null &&
		(await releaseStaleClaim(guild.id, message.id, new Date(Date.now() - STALE_CLAIM_MS)))
	) {
		existing = null;
	}
	// Below the line with nothing posted, the exact count cannot matter, so the voters are not fetched.
	if (existing === null && reaction.count < settings.threshold) {
		return trace(`Ela tem ${String(reaction.count)} dos ${String(settings.threshold)} ⭐ de que precisa.`);
	}

	const { stars, ownStar } = await countStars(reaction, message.author.id, settings.selfStar);

	if (existing !== null) {
		await updateRepost(client, guild, existing, stars);
		return;
	}
	if (stars < settings.threshold) {
		return trace(
			ownStar
				? `O ⭐ do próprio autor não conta aqui, o que deixa ${String(stars)} dos ${String(settings.threshold)} de que ela precisa.`
				: `Ela tem ${String(stars)} dos ${String(settings.threshold)} ⭐ de que precisa.`,
		);
	}

	const { post, created } = await claimStarPost({
		guildId: guild.id,
		messageId: message.id,
		channelId: message.channelId,
		authorId: message.author.id,
		stars,
	});
	if (!created) {
		await updateRepost(client, guild, post, stars);
		return;
	}

	// Every way out short of a repost lets go of the claim, so the message can still make it once the board is fixed.
	if (board?.isSendable() !== true) {
		await deleteStarPost(guild.id, message.id);
		client.logger.warn(where, "[STARBOARD] O canal do quadro sumiu. Escolha outro no painel.");
		return;
	}
	const sent = await board
		.send(containerPayload(starboardPost(starred(message), stars)))
		.catch(async (error: unknown) => {
			await deleteStarPost(guild.id, message.id);
			if (!lacksAccess(error)) throw error;
			client.logger.warn(
				{ ...where, boardId: board.id },
				"[STARBOARD] Não consigo publicar no quadro. Dê Ver Canal, Enviar Mensagens e Incorporar Links no canal dele.",
			);
			return null;
		});
	if (sent === null) return;
	await setBoardMessage(guild.id, message.id, { channelId: board.id, messageId: sent.id });
	recordAction(client, "star_post", guild.id);
	trace(`Republicada com ${String(stars)} ⭐.`);

	// A star that landed while this one was posting moved only the stored count.
	const latest = await findStarPost(guild.id, message.id);
	if (latest !== null && latest.stars !== stars)
		await sent.edit(containerPayload(starboardPost(starred(message), latest.stars)));
}

/** A deleted original takes its repost with it; a repost deleted from the board keeps the message off it. */
export async function handleStarredDelete(guild: Guild, messageIds: readonly string[]): Promise<void> {
	// Every deleted message in every server comes here, and one that never set the board up has nothing on it.
	if ((await getStarboardSettings(guild.id)) === null) return;

	const deleted = new Set(messageIds);
	for (const { messageId } of await starPostsOf(guild.id, messageIds)) {
		if (!deleted.has(messageId)) {
			await markStarPostRemoved(guild.id, messageId);
			continue;
		}

		const { boardChannelId = null, boardMessageId = null } = (await deleteStarPost(guild.id, messageId)) ?? {};
		if (boardChannelId === null || boardMessageId === null) continue;
		const board = await guild.channels.fetch(boardChannelId).catch(() => null);
		if (board?.isTextBased() === true) await board.messages.delete(boardMessageId).catch(() => undefined);
	}
}

/** Puts a message on the board on a moderator's word, however many stars it has; one already there is refused. */
export async function addToStarboard(message: Message<true>): Promise<{ channelId: string; messageId: string }> {
	const guild = message.guild;
	const settings = await getStarboardSettings(guild.id);
	if (settings?.enabled !== true || settings.channelId === null) {
		throw new UserFacingError("Os destaques estão desligados neste servidor. Ative com `/starboard`.");
	}
	if (message.channelId === settings.channelId) throw new UserFacingError("Essa mensagem já está no quadro.");
	if (message.system) throw new UserFacingError("Mensagens do próprio Discord não podem ir para o quadro.");

	const board = await guild.channels.fetch(settings.channelId).catch(() => null);
	if (board?.isSendable() !== true) {
		throw new UserFacingError("O canal do quadro sumiu. Escolha outro com `/starboard`.");
	}
	if (ageRestricted(message.channel) && !ageRestricted(board)) {
		throw new UserFacingError(
			"Uma mensagem de um canal restrito por idade não pode ir para um quadro que não é restrito.",
		);
	}

	const existing = await findStarPost(guild.id, message.id);
	if (existing?.removed === true) {
		// A moderator asking is the word a repost that was taken down has been waiting for.
		await deleteStarPost(guild.id, message.id);
	} else if (existing !== null) {
		const stale =
			existing.boardMessageId === null &&
			(await releaseStaleClaim(guild.id, message.id, new Date(Date.now() - STALE_CLAIM_MS)));
		if (!stale) throw new UserFacingError("Essa mensagem já está no quadro.");
	}

	const stars = message.reactions.cache.get(STARBOARD_EMOJI)?.count ?? 0;
	const { created } = await claimStarPost({
		guildId: guild.id,
		messageId: message.id,
		channelId: message.channelId,
		authorId: message.author.id,
		stars,
	});
	if (!created) throw new UserFacingError("Essa mensagem já está no quadro.");

	const sent = await board
		.send(containerPayload(starboardPost(starred(message), stars)))
		.catch(async (error: unknown) => {
			await deleteStarPost(guild.id, message.id);
			if (lacksAccess(error)) {
				throw new UserFacingError(
					"Não consigo postar no quadro. Me dê Ver canais, Enviar mensagens e Inserir links lá.",
				);
			}
			throw error;
		});
	await setBoardMessage(guild.id, message.id, { channelId: board.id, messageId: sent.id });
	return { channelId: board.id, messageId: sent.id };
}
