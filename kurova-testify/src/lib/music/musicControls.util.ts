import { UserFacingError } from "@core/errors";
import { escapeMarkdown } from "@lib/format/format.util";
import { type LoopMode } from "@lib/music/music.types";
import { requireVolumeControl } from "@lib/music/musicActions.util";
import { currentTrack, shuffleUpcoming } from "@lib/music/musicQueue.util";
import { type MusicSession } from "@lib/music/musicSession.util";

/** The player's controls, each returning the line the panel shows, so `/music` and the buttons answer alike. */

export function pausePlayer(session: MusicSession): string {
	if (!session.pause()) throw new UserFacingError("Nada tocando.");
	return "Pausado.";
}

export function resumePlayer(session: MusicSession): string {
	if (!session.resume()) throw new UserFacingError("Nada pausado.");
	return "Retomado.";
}

export function skipTrack(session: MusicSession): string {
	const track = currentTrack(session.queue);
	if (track === null) throw new UserFacingError("Nada tocando.");

	session.skip();
	return `Pulei **${escapeMarkdown(track.title)}**.`;
}

export function stopPlayer(session: MusicSession): string {
	session.stop();
	return "Parado.";
}

export function loopPlayer(session: MusicSession, mode: LoopMode): string {
	session.setLoop(mode);
	return `Loop definido para **${{ off: "desligado", track: "faixa", queue: "fila" }[mode]}**.`;
}

export function shufflePlayer(session: MusicSession): string {
	session.queue = shuffleUpcoming(session.queue);
	return "Embaralhei o resto da fila.";
}

export function setPlayerVolume(session: MusicSession, percent: number): string {
	requireVolumeControl(session);
	return `Volume definido para **${String(session.setVolume(percent))}%**. Leva um momentinho para fazer efeito.`;
}
