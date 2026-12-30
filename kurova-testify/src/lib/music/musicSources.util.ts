import { UserFacingError } from "@core/errors";
import { getBotSettings, saveBotSettings, type StoredBotSettings } from "@database/repositories/botSettingsRepository";
import { type MusicSource, type Query } from "@lib/music/music.types";
import { DEFAULT_MUSIC_SOURCES, type MusicSourceChoice, type MusicSourceSetting } from "@testify/shared";

/** Which services the player takes music from, as the bot's owner chose for every server at once. */

export function normaliseMusicSources(stored: StoredBotSettings): MusicSourceSetting {
	return { sources: stored?.musicSources ?? DEFAULT_MUSIC_SOURCES, configured: stored !== null };
}

export async function readMusicSourceSetting(): Promise<MusicSourceSetting> {
	return normaliseMusicSources(await getBotSettings());
}

export async function readMusicSources(): Promise<MusicSourceChoice> {
	return (await readMusicSourceSetting()).sources;
}

const NAMES: Record<MusicSourceChoice, string> = {
	both: "YouTube, SoundCloud e Spotify",
	youtube: "Só YouTube",
	soundcloud: "Só SoundCloud",
	spotify: "Só Spotify",
};

export function sourcesName(sources: MusicSourceChoice): string {
	return NAMES[sources];
}

export async function applyMusicSources(
	sources: MusicSourceChoice,
	actorId: string | null,
): Promise<MusicSourceSetting> {
	await saveBotSettings({ musicSources: sources }, actorId);
	return { sources, configured: true };
}

/** Links to any other site are not the owner's to switch, so only the three named services can be refused. */
export function allowsSource(sources: MusicSourceChoice, source: MusicSource): boolean {
	if (source === "other") return true;
	return sources === "both" || sources === source;
}

const SOURCE_LINES: Record<MusicSourceChoice, string> = {
	both: "🎵 **Fontes** — YouTube, SoundCloud e Spotify. O `/play` sugere do YouTube e do SoundCloud, aceita links do Spotify e cai para o SoundCloud quando o YouTube recusa.",
	youtube: "🎵 **Fontes** — Só YouTube. O dono do bot desativou o SoundCloud e o Spotify.",
	soundcloud: "🎵 **Fontes** — Só SoundCloud. O dono do bot desativou o YouTube e o Spotify.",
	spotify:
		"🎵 **Fontes** — Só Spotify. Links do Spotify tocam pela faixa correspondente, porque o áudio do Spotify é protegido.",
};

/** What `/music status` says about the owner's choice. */
export function sourcesLine(sources: MusicSourceChoice): string {
	return SOURCE_LINES[sources];
}

function searchSourceFor(sources: MusicSourceChoice): MusicSource {
	if (sources === "soundcloud") return "soundcloud";
	if (sources === "spotify") return "spotify";
	return "youtube";
}

/** Only a plain search on YouTube moves to SoundCloud, and only while the owner allows both. */
export function fallsBackToSoundCloud(query: Query, sources: MusicSourceChoice): boolean {
	return sources === "both" && query.kind === "search" && query.named !== true && query.source === "youtube";
}

const SERVICE_NAMES: Record<"youtube" | "soundcloud" | "spotify", string> = {
	youtube: "YouTube",
	soundcloud: "SoundCloud",
	spotify: "Spotify",
};

function offMessage(source: "youtube" | "soundcloud" | "spotify", sources: MusicSourceChoice): string {
	const left = sources === "both" ? "outra fonte" : NAMES[sources].replace(/^Só /, "só do ");
	return `O dono do bot desativou o ${SERVICE_NAMES[source]}, então a música vem ${left}. Busque pelo nome com \`/play\`.`;
}

/** The query as the owner's choice allows it: an unnamed search goes where they point, and a service they turned off is refused. */
export function withinSources(query: Query, sources: MusicSourceChoice): Query {
	if (query.kind === "search" && query.named !== true) return { ...query, source: searchSourceFor(sources) };

	if (query.source !== "other" && !allowsSource(sources, query.source)) {
		throw new UserFacingError(offMessage(query.source, sources));
	}

	return query;
}
