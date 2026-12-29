import { type ProblemKind, type DownloadProblem } from "@lib/music/music.types";

/** What a dying downloader said, sorted into the few answers that change what the player should do next. */

const PATTERNS: { kind: ProblemKind; pattern: RegExp; advice: string }[] = [
	{
		// Before the bot check, because YouTube opens both with "Sign in to confirm".
		kind: "unavailable",
		pattern: /confirm your age|inappropriate for some users/i,
		advice: "Esse vídeo tem restrição de idade, então só toca para conta logada. Tente outro upload dele.",
	},
	{
		kind: "bot-check",
		pattern: /sign in to confirm|not a bot/i,
		advice: "O YouTube pediu para este servidor provar que não é um robô, então não entregou o áudio.",
	},
	{
		// YouTube's own wording, passed through by yt-dlp, when it stops trusting the session a request came with.
		kind: "session",
		pattern: /page needs to be reloaded|rate-limited by YouTube|HTTP Error 429/i,
		advice: "O YouTube não entregou o áudio agora — ele parou de confiar na sessão deste servidor.",
	},
	{
		kind: "drm",
		pattern: /DRM protected/i,
		advice: "Essa faixa é protegida por DRM, então nenhum bot consegue tocar. Tente outro upload da mesma música.",
	},
	{
		kind: "unavailable",
		pattern: /premieres in|live event will begin/i,
		advice: "Isso ainda não começou. Tente de novo quando estiver no ar.",
	},
	{
		kind: "unavailable",
		pattern: /unsupported url|no suitable extractor/i,
		advice: "Esse não é um link que eu consiga tocar. Use um do YouTube ou do SoundCloud, ou busque pelo nome.",
	},
	{
		kind: "unavailable",
		pattern:
			/video unavailable|private video|(?:video|recording) is not available|video has been removed|removed by the uploader|not made this video available|not available in your country|members-only|HTTP Error 4(?:04|10)/i,
		advice: "Esse vídeo está indisponível — privado, removido ou bloqueado onde o bot está hospedado.",
	},
	{
		kind: "forbidden",
		pattern: /HTTP Error 403|403: Forbidden/i,
		advice:
			"O YouTube recusou o download. A causa mais comum é o yt-dlp desatualizado — rode `npm run music:setup` no servidor.",
	},
	{
		// yt-dlp's wording when a fragmented stream's pieces cannot be written, which no retry can change.
		kind: "disk",
		pattern: /unable to open for writing|permission denied|no space left on device|read-only file system/i,
		advice:
			"O bot não conseguiu salvar o download no servidor — a pasta temporária do sistema está cheia ou sem permissão de escrita.",
	},
];

/** The service answered about this one track, which is neither a fault on its side nor worth trying elsewhere. */
export function aboutTheTrack(problem: DownloadProblem | null): boolean {
	return problem?.kind === "unavailable" || problem?.kind === "drm";
}

export function neverAnswered(message: string): boolean {
	return /yt-dlp timed out|name resolution|getaddrinfo failed|connection (?:refused|reset)|network is unreachable|read operation timed out/i.test(
		message,
	);
}

export function classifyProblem(message: string): DownloadProblem | null {
	const match = PATTERNS.find(({ pattern }) => pattern.test(message));

	return match === undefined ? null : { kind: match.kind, advice: match.advice };
}
