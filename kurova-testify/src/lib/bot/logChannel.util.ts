import { type Message, type MessageCreateOptions } from "discord.js";
import { type TestifyClient } from "@core/client";
import { toError } from "@core/errors";
import { ErrorThrottle } from "@core/errorThrottle";
import { containerPayload } from "@lib/discord/containers.util";

const throttle = new ErrorThrottle();

/** Posts to one of the operator's log channels, pinging nobody; null when the post did not land. */
export async function postToLogChannel(
	client: TestifyClient,
	channelId: string,
	payload: MessageCreateOptions,
): Promise<Message | null> {
	let problem: { err?: Error } = {};
	try {
		const channel = await client.channels.fetch(channelId);
		if (channel?.isSendable() === true) {
			return await channel.send(containerPayload({ allowedMentions: { parse: [] }, ...payload }));
		}
	} catch (error) {
		problem = { err: toError(error) };
	}

	// The command log tries every five seconds, so a channel that refuses it is named once a minute at most.
	const repeated = throttle.repeats(channelId);
	if (repeated !== null) {
		client.logger.warn(
			{ ...problem, channelId, ...repeated },
			"[LOG_CHANNEL] Não deu para publicar em um canal de registros. Confira se o ID é de um canal de texto onde a Kurova pode enviar mensagens e embeds.",
		);
	}
	return null;
}
