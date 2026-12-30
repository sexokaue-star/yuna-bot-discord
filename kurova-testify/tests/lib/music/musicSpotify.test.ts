import { parseSpotifyEmbed, spotifyRef, spotifySearchTerms } from "@lib/music/musicSpotify.util";

const embed = (entity: object): string =>
	`<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
		props: { pageProps: { state: { data: { entity } } } },
	})}</script>`;

describe("spotifyRef", () => {
	it("reads track, playlist and album addresses, with locale and embed prefixes", () => {
		expect(spotifyRef("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=x")).toEqual({
			kind: "track",
			id: "4uLU6hMCjMI75M1A2tKUQC",
		});
		expect(spotifyRef("https://open.spotify.com/intl-pt/playlist/37i9dQZF1DXcBWIGoYBM5M")).toEqual({
			kind: "playlist",
			id: "37i9dQZF1DXcBWIGoYBM5M",
		});
		expect(spotifyRef("https://open.spotify.com/artist/0gxyHStUsqpMadRV0Di1Qt")).toBeNull();
		expect(spotifyRef("not a url")).toBeNull();
	});
});

describe("parseSpotifyEmbed", () => {
	it("names a track with its artists and duration", () => {
		const entries = parseSpotifyEmbed(
			embed({
				type: "track",
				name: "Never Gonna Give You Up",
				artists: [{ name: "Rick Astley" }],
				duration: 213_560,
			}),
		);

		expect(entries).toEqual([{ title: "Never Gonna Give You Up", artist: "Rick Astley", durationMs: 213_560 }]);
		expect(spotifySearchTerms(entries[0] as never)).toBe("Rick Astley Never Gonna Give You Up");
	});

	it("names every row of a playlist, whose artists ride in the subtitle", () => {
		const entries = parseSpotifyEmbed(
			embed({
				type: "playlist",
				trackList: [
					{ title: "One", subtitle: "Artist A", duration: 1000 },
					{ title: "Two", subtitle: "Artist B", duration: 2000 },
					{ subtitle: "No title" },
				],
			}),
		);

		expect(entries.map((entry) => entry.title)).toEqual(["One", "Two"]);
		expect(entries[0]?.artist).toBe("Artist A");
	});

	it("reads a page without the data as no tracks, never a crash", () => {
		expect(parseSpotifyEmbed("<html></html>")).toEqual([]);
		expect(parseSpotifyEmbed(embed({}))).toEqual([]);
	});
});
