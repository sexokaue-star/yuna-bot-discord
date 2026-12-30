import { ServiceError, UserFacingError } from "@core/errors";

/**
 * Spotify links, read through the public embed page. Spotify's own audio is DRM-protected and no bot can stream
 * it, so a link only names the track — title, artist and duration — and the player matches that on YouTube.
 * The embed page is the one Spotify serves for other sites to frame, and it needs no account or key.
 */

export interface SpotifyEntry {
	title: string;
	artist: string | null;
	durationMs: number | null;
}

export type SpotifyKind = "track" | "playlist" | "album";

const ID = /^[A-Za-z0-9]{10,}$/;

/** The kind and id a Spotify address names, or null for an artist page and anything else that is not a track list. */
export function spotifyRef(url: string): { kind: SpotifyKind; id: string } | null {
	let parsed: URL;
	try {
		parsed = new URL(url);
	} catch {
		return null;
	}

	const parts = parsed.pathname.split("/").filter((part) => part !== "");
	const at = parts.findIndex((part) => part === "track" || part === "playlist" || part === "album");
	if (at === -1) return null;

	const kind = parts[at] as SpotifyKind;
	const id = parts[at + 1] ?? "";
	return ID.test(id) ? { kind, id } : null;
}

function text(value: unknown): string | null {
	return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function entryOf(raw: Record<string, unknown>): SpotifyEntry | null {
	const title = text(raw.title) ?? text(raw.name);
	if (title === null) return null;

	const artists = Array.isArray(raw.artists) ? raw.artists : [];
	const names = artists
		.map((artist) => (typeof artist === "object" && artist !== null ? text((artist as { name?: unknown }).name) : null))
		.filter((name): name is string => name !== null);
	// A playlist row carries its artists in `subtitle` instead of a list.
	const artist = names.length > 0 ? names.join(", ") : text(raw.subtitle);
	const duration = typeof raw.duration === "number" && raw.duration > 0 ? Math.round(raw.duration) : null;

	return { title, artist, durationMs: duration };
}

/** The tracks an embed page names: one for a track, the list for a playlist or album. Pure, so it is testable. */
export function parseSpotifyEmbed(html: string): SpotifyEntry[] {
	const match = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
	if (match === null) return [];

	let entity: Record<string, unknown>;
	try {
		const data = JSON.parse(match[1] ?? "") as {
			props?: { pageProps?: { state?: { data?: { entity?: Record<string, unknown> } } } };
		};
		entity = data.props?.pageProps?.state?.data?.entity ?? {};
	} catch {
		return [];
	}

	const list = Array.isArray(entity.trackList) ? entity.trackList : null;
	const rows = list ?? [entity];

	return rows
		.map((row) => (typeof row === "object" && row !== null ? entryOf(row as Record<string, unknown>) : null))
		.filter((entry): entry is SpotifyEntry => entry !== null);
}

/** What a Spotify link names, or a refusal the reader can act on. */
export async function spotifyEntries(url: string): Promise<SpotifyEntry[]> {
	const ref = spotifyRef(url);
	if (ref === null) {
		throw new UserFacingError(
			"Esse link do Spotify não é de uma faixa, álbum ou playlist. Mande o link da música, ou busque pelo nome.",
		);
	}

	let html: string;
	try {
		const response = await fetch(`https://open.spotify.com/embed/${ref.kind}/${ref.id}`, {
			headers: { "user-agent": "Mozilla/5.0 (compatible; Kurova)" },
			signal: AbortSignal.timeout(15_000),
		});
		if (!response.ok) throw new ServiceError("Spotify", new Error(`HTTP ${String(response.status)}`), response.status);
		html = await response.text();
	} catch (error) {
		if (error instanceof ServiceError) throw error;
		throw new ServiceError("Spotify", error);
	}

	const entries = parseSpotifyEmbed(html);
	if (entries.length === 0) {
		throw new UserFacingError("Não consegui ler esse link do Spotify. Confira se ele é público, ou busque pelo nome.");
	}

	return entries;
}

/** The search that finds the same recording elsewhere: artist first, since a title alone matches covers. */
export function spotifySearchTerms(entry: SpotifyEntry): string {
	return entry.artist === null ? entry.title : `${entry.artist} ${entry.title}`;
}
