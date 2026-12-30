import { type Guild, type GuildMember, PermissionFlagsBits, type VoiceBasedChannel } from "discord.js";
import { type BotLanguage } from "@config/languages";
import { type TestifyClient } from "@core/client";
import { asMember, type CommandInput, inGuild } from "@core/command";
import { ServiceError, toError, UserFacingError } from "@core/errors";
import { permissionList, say } from "@core/language";
import { saveMusicSettings } from "@database/repositories/musicSettingsRepository";
import { LENS_EVENTS, recordEvent, recordMusicProblem } from "@lib/bot/shardlens.util";
import { reply } from "@lib/discord/reply.util";
import { escapeMarkdown } from "@lib/format/format.util";
import { type MusicBinaries, type ProblemKind, type Query, type Track } from "@lib/music/music.types";
import { cachedBinaries } from "@lib/music/musicBinaries.util";
import { aboutTheTrack } from "@lib/music/musicProblem.util";
import { isPlaylistUrl, resolveQuery } from "@lib/music/musicQuery.util";
import { addTracks } from "@lib/music/musicQueue.util";
import { findSession, type MusicSession, type SessionEvent, sessionFor } from "@lib/music/musicSession.util";
import { readMusicSettings } from "@lib/music/musicSettings.util";
import { MusicProblemError, PLAYLIST_LIMIT, resolveTracks } from "@lib/music/musicSource.util";
import { allowsSource, fallsBackToSoundCloud, readMusicSources, withinSources } from "@lib/music/musicSources.util";
import { spotifyEntries, spotifyRef, spotifySearchTerms, type SpotifyEntry } from "@lib/music/musicSpotify.util";
import { MUSIC_LIMITS, type MusicPatch, type MusicSettings, type MusicSourceChoice } from "@testify/shared";

/** What `/play`, the music controls and the panel buttons all need, written once. */

/** The start-up lookup, shared: locating a binary runs it, and a second cold probe can time out under load. */
export function musicBinaries(client: TestifyClient): Promise<MusicBinaries> {
	return cachedBinaries(client.env);
}

/** The voice channel the person is in, or advice on what to do about not being in one. */
export function voiceChannelOf(member: GuildMember): VoiceBasedChannel {
	const channel = member.voice.channel;
	if (channel === null) throw new UserFacingError("Entre num canal de voz antes, depois tente de novo.");

	return channel;
}

/** Refuses a control aimed at somebody else's session, which is how two channels stay independent. */
export function sameChannelAs(session: MusicSession, member: GuildMember): void {
	const listening = session.channelId;
	if (listening === null) return;

	if (member.voice.channelId !== listening) {
		throw new UserFacingError("Você precisa estar no canal de voz onde eu estou tocando.");
	}
}

/** Refuses a request that would pull the player out of the channel it is playing to; an idle player may move. */
function refuseOtherChannel(session: MusicSession, channel: VoiceBasedChannel): void {
	if ((session.active || session.joining) && session.channelId !== null && session.channelId !== channel.id) {
		throw new UserFacingError("Já estou tocando em outro canal de voz. Entre nele para adicionar à fila.");
	}
}

/** Refuses a channel Discord would not let the bot into, which otherwise is only silence until the wait runs out. */
function requireJoinable(channel: VoiceBasedChannel, language: BotLanguage): void {
	const me = channel.guild.members.me;
	if (me === null) return;

	const held = channel.permissionsFor(me);
	const missing = held.missing([
		PermissionFlagsBits.ViewChannel,
		PermissionFlagsBits.Connect,
		PermissionFlagsBits.Speak,
	]);
	if (missing.length > 0) {
		throw new UserFacingError(
			say(language, "iNeedIn", { channel: channel.toString(), permissions: permissionList(language, missing) }),
		);
	}
	if (channel.full && me.voice.channelId !== channel.id && !held.has(PermissionFlagsBits.MoveMembers)) {
		throw new UserFacingError("Esse canal de voz está cheio. Abra espaço para mim, ou entre em outro.");
	}
}

/** What somebody typed as a song, refused before anything slow happens so the refusal can be the first reply. */
export function requestedQuery(raw: string): Query {
	const query = resolveQuery(raw);
	if (query === null) throw new UserFacingError("Diga o que tocar — um link, ou algumas palavras para buscar.");
	if (query.kind === "url" && query.source === "spotify" && spotifyRef(query.url) === null) {
		throw new UserFacingError(
			"Esse link do Spotify não é de uma faixa, álbum ou playlist. Mande o link da música, ou busque pelo nome.",
		);
	}

	return query;
}

interface TrackRequest {
	guild: Guild;
	client: TestifyClient;
	channel: VoiceBasedChannel;
	query: Query;
	requestedBy: string;
	language: BotLanguage;
	next: boolean;
}

const SWITCH_TO_SOUNDCLOUD = "or set /play to SoundCloud only in the owner console's control tab.";

const HOST_ADVICE: Partial<Record<ProblemKind, string>> = {
	"bot-check": `[MUSIC] YouTube is refusing requests from this host ("Sign in to confirm you're not a bot"). Update yt-dlp with npm run music:setup, ${SWITCH_TO_SOUNDCLOUD}`,
	session: `[MUSIC] YouTube refused this host's session ("The page needs to be reloaded"). Update yt-dlp with npm run music:setup, ${SWITCH_TO_SOUNDCLOUD}`,
};

/** What the host can do about a refusal that is about the host rather than the track, or null when there is nothing. */
export function hostAdvice(kind: ProblemKind): string | null {
	return HOST_ADVICE[kind] ?? null;
}

function warnHost(request: TrackRequest, kind: ProblemKind): void {
	const advice = hostAdvice(kind);
	if (advice !== null) request.client.logger.warn(advice);
}

/** How many Spotify playlist rows are matched at once; each match is a search of its own. */
const SPOTIFY_MATCH_BATCH = 5;
const SPOTIFY_PLAYLIST_LIMIT = 25;

/** Resolves the query, moving a plain search to SoundCloud when YouTube refuses the host and the owner allows both. */
async function findTracks(
	request: TrackRequest,
	query: Query,
	sources: MusicSourceChoice,
): Promise<{ found: Track[]; fellBack: boolean; spotify: boolean }> {
	const binaries = await musicBinaries(request.client);
	// Only the first search result is played, so asking for more is requests YouTube can hold against the host.
	const ask = async (asked: Query): Promise<Track[]> => {
		try {
			return await resolveTracks(asked, request.requestedBy, binaries, {
				flat: asked.kind === "url" && isPlaylistUrl(asked.url),
				...(asked.kind === "search" ? { results: 1 } : {}),
			});
		} catch (error) {
			if (error instanceof MusicProblemError) {
				recordMusicProblem(
					request.client,
					LENS_EVENTS.musicRefused,
					asked.source,
					error.problem.kind,
					request.guild.id,
				);
			}
			throw error;
		}
	};

	// A Spotify link names the tracks; each is matched by artist and title, since Spotify audio itself is DRM.
	if (query.kind === "url" && query.source === "spotify") {
		const entries = (await spotifyEntries(query.url)).slice(0, SPOTIFY_PLAYLIST_LIMIT);
		const matched: Track[] = [];
		for (let at = 0; at < entries.length; at += SPOTIFY_MATCH_BATCH) {
			const batch = await Promise.allSettled(
				entries.slice(at, at + SPOTIFY_MATCH_BATCH).map(async (entry: SpotifyEntry) => {
					const terms = spotifySearchTerms(entry);
					let found: Track[];
					try {
						found = await ask({ kind: "search", terms, source: "youtube", named: true });
					} catch {
						found = await ask({ kind: "search", terms, source: "soundcloud", named: true });
					}
					const track = found[0];
					if (track === undefined) throw new UserFacingError(`Não achei **${entry.title}** para tocar.`);
					return {
						...track,
						title: entry.title,
						author: entry.artist ?? track.author,
						durationMs: entry.durationMs ?? track.durationMs,
						source: "spotify" as const,
					};
				}),
			);
			for (const result of batch) if (result.status === "fulfilled") matched.push(result.value);
		}
		if (matched.length === 0) throw new UserFacingError("Não achei nenhuma faixa desse link do Spotify para tocar.");
		return { found: matched, fellBack: false, spotify: true };
	}

	const spotifySearch = query.kind === "search" && query.source === "spotify";
	try {
		const found = await ask(query);
		if (found.length > 0 || (!fallsBackToSoundCloud(query, sources) && !spotifySearch)) {
			return { found, fellBack: false, spotify: false };
		}
	} catch (error) {
		if (spotifySearch && (error instanceof ServiceError || error instanceof MusicProblemError)) {
			return { found: await ask({ ...query, source: "soundcloud" }), fellBack: true, spotify: false };
		}
		// A source that never answered (timeout, network) is worth the same fallback as a refusal.
		if (error instanceof ServiceError) {
			if (!fallsBackToSoundCloud(query, sources)) throw error;
		} else {
			if (!(error instanceof MusicProblemError) || aboutTheTrack(error.problem)) throw error;
			warnHost(request, error.problem.kind);

			if (!fallsBackToSoundCloud(query, sources)) {
				throw query.source === "youtube" && allowsSource(sources, "soundcloud")
					? new MusicProblemError(error.problem, "Coloque `sc:` antes da busca para usar o SoundCloud.")
					: error;
			}
		}
	}

	return { found: await ask({ ...query, source: "soundcloud" }), fellBack: true, spotify: false };
}

/** Finds the tracks and adds them, starting the first at once when nothing is playing; `/play` and Add to queue share it. */
export async function queueRequest(request: TrackRequest): Promise<{ session: MusicSession; note: string }> {
	const sources = await readMusicSources();
	const query = withinSources(request.query, sources);
	const playing = findSession(request.guild.id);
	if (playing !== null) refuseOtherChannel(playing, request.channel);
	requireJoinable(request.channel, request.language);
	const { found, fellBack, spotify } = await findTracks(request, query, sources);

	if (found.length === 0) throw new UserFacingError("Não apareceu nada para isso.");

	const tracks = query.kind === "search" ? found.slice(0, 1) : found;

	// Opened once there is something to play, so a search that finds nothing leaves no session behind.
	const session = openSession(request.guild, request.client, await musicBinaries(request.client));
	// Joined first, so whether the player is idle is read in the same turn as the track that starts it.
	refuseOtherChannel(session, request.channel);
	await session.connect(request.channel);
	const added = addTracks(session.queue, tracks, { next: request.next, idle: !session.active });

	session.queue = added.state;

	if (added.start !== null) await session.play(added.start);

	const asked = requestNote(tracks, added.start !== null);
	const note = spotify
		? `${asked} Veio do Spotify, tocando pela faixa correspondente.`
		: fellBack
			? `${asked} O YouTube não respondeu, então veio do SoundCloud.`
			: asked;

	const skipped = added.start !== null && session.queue.index !== added.start ? session.notice() : undefined;
	if (skipped === undefined) return { session, note };

	return { session, note: tracks.length > 1 ? `${note} ${skipped}` : skipped };
}

function requestNote(tracks: Track[], starts: boolean): string {
	const count = tracks.length;
	if (count >= PLAYLIST_LIMIT)
		return `Adicionei as primeiras **${String(count)}** faixas, o máximo que uma playlist pode adicionar.`;
	if (count > 1) return `Adicionei **${String(count)}** faixas.`;

	const title = escapeMarkdown(tracks[0]?.title ?? "uma faixa");
	return starts ? `Tocando **${title}**.` : `Adicionei **${title}** à fila.`;
}

function openSession(guild: Guild, client: TestifyClient, binaries: MusicBinaries): MusicSession {
	const opening = findSession(guild.id) === null;
	const session = sessionFor(guild, binaries, client.logger);
	if (opening) session.on((event) => countTrack(client, guild.id, event));
	return session;
}

/** A track started from its beginning, or given up on with its reason; a retry or a volume change is neither. */
function countTrack(client: TestifyClient, guildId: string, event: SessionEvent): void {
	if (event.kind === "track" && !event.resumed) {
		recordEvent(client, LENS_EVENTS.musicPlayed, { source: event.track.source }, guildId);
	} else if (event.kind === "failed") {
		recordMusicProblem(client, LENS_EVENTS.musicSkipped, event.track.source, event.problem, guildId);
	}
}

export function followListeners(guild: Guild): void {
	const session = findSession(guild.id);
	const listening = session?.channelId ?? null;
	if (session === null || listening === null) return;

	if (!guild.channels.cache.has(listening)) {
		session.destroy();
		return;
	}

	session.setListened(
		// An uncached member counts as a person, so nobody is left in silence for want of a record.
		guild.voiceStates.cache.some((state) => state.channelId === listening && state.member?.user.bot !== true),
	);
}

/** Writes only what the patch carries, so a role change cannot silently flip the switch beside it. */
export async function applyMusicSettings(
	guildId: string,
	patch: MusicPatch,
	actorId: string | null,
): Promise<MusicSettings> {
	const current = await readMusicSettings(guildId);
	const next: MusicSettings = {
		enabled: patch.enabled ?? current.enabled,
		djRoleIds: (patch.djRoleIds ?? current.djRoleIds).slice(0, MUSIC_LIMITS.maxDjRoles),
		configured: true,
	};

	await saveMusicSettings(guildId, { enabled: next.enabled, djRoleIds: next.djRoleIds }, actorId);
	// Every control is refused once it is off, so a player left running could not be stopped by anybody.
	if (!next.enabled) findSession(guildId)?.destroy("O sistema de música foi desativado aqui.");

	return next;
}

/** The session a control command acts on, refusing somebody in another voice channel. */
export function sessionForCommand(interaction: CommandInput): MusicSession {
	const session = requireSession(inGuild(interaction));
	sameChannelAs(session, asMember(interaction));

	return session;
}

export function requireSession(guild: Guild): MusicSession {
	const session = findSession(guild.id);
	if (session === null) throw new UserFacingError("Nada tocando. Use `/play` para começar algo.");

	return session;
}

/** The one refusal of a volume change, since only FFmpeg can re-encode. */
export function requireVolumeControl(session: MusicSession): void {
	if (session.canSetVolume) return;

	throw new UserFacingError(
		"Mudar o volume precisa do FFmpeg, que não está instalado neste servidor. Rode `npm run music:setup` para conferir.",
	);
}

/**
 * Answers with the panel and keeps it live, editing through the channel because an interaction token dies after fifteen
 * minutes.
 */
export async function showPanel(
	interaction: CommandInput,
	session: MusicSession,
	note?: string,
	page = 0,
): Promise<void> {
	const { payload, cardFor } = await session.panelMessage(interaction.user.id, note, page);
	await reply(interaction, payload);
	await watchReply(interaction, session, page, cardFor);
}

async function watchReply(
	interaction: CommandInput,
	session: MusicSession,
	page: number,
	cardFor: string | null,
): Promise<void> {
	const channel = interaction.channel;
	if (channel === null || !("messages" in channel)) return;

	try {
		const message = await interaction.fetchReply();
		session.rememberCard(cardFor, message);
		session.watchPanel({
			userId: interaction.user.id,
			page,
			edit: async (payload) => channel.messages.edit(message.id, payload),
		});
	} catch (error) {
		// A panel that cannot be found again is not live; the reply the person can see is unaffected.
		session.logger.debug({ err: toError(error), guildId: session.guildId }, "[MUSIC] Could not attach the live panel.");
	}
}
