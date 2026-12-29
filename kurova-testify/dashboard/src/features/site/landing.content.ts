import { type BotFeature, commandIsOff } from "@testify/shared";
import { type TranslationKey } from "@/i18n";

type SceneOption = { name: string; value: string } | { name: string; valueKey: TranslationKey };

export const SCENES: readonly {
	command: string;
	prefixName: string;
	options: readonly SceneOption[];
	pt: { command: string; prefixName: string; options: readonly SceneOption[] };
}[] = [
	{
		command: "play",
		prefixName: "play",
		options: [{ name: "query", valueKey: "landing.composer.query" }],
		pt: { command: "tocar", prefixName: "tocar", options: [{ name: "busca", valueKey: "landing.composer.query" }] },
	},
	{
		command: "remind me",
		prefixName: "remindme",
		options: [
			{ name: "in", value: "2h" },
			{ name: "about", valueKey: "landing.composer.reminder" },
		],
		pt: {
			command: "lembrar me",
			prefixName: "lembrar",
			options: [
				{ name: "em", value: "2h" },
				{ name: "sobre", valueKey: "landing.composer.reminder" },
			],
		},
	},
	{
		command: "warn create",
		prefixName: "warn create",
		options: [
			{ name: "user", value: "@Sam" },
			{ name: "reason", valueKey: "landing.composer.reason" },
		],
		pt: {
			command: "advertir criar",
			prefixName: "advertir criar",
			options: [
				{ name: "usuario", value: "@Sam" },
				{ name: "motivo", valueKey: "landing.composer.reason" },
			],
		},
	},
];

/** The name each landing command carries in Portuguese Discord menus. */
export const PT_COMMANDS: Record<string, string> = {
	warn: "advertir",
	case: "caso",
	automod: "automod",
	"raid-protection": "protecao-raid",
	honeypot: "armadilha",
	rank: "rank",
	levelling: "niveis",
	play: "tocar",
	music: "musica",
	balance: "saldo",
	work: "trabalhar",
	shop: "loja",
	casino: "cassino",
	ticket: "ticket",
	modmail: "correio-moderacao",
	appeals: "recursos",
	welcome: "boas-vindas",
	"role-menu": "menu-cargos",
	starboard: "quadro-estrelas",
	birthday: "aniversario",
	remind: "lembrar",
	giveaway: "sorteio",
	poll: "enquete",
	game: "jogo",
	fun: "diversao",
	"auto-responder": "resposta-automatica",
	"sticky-message": "mensagem-fixa",
	schedule: "agendar",
	"temp-voice": "voz-temporaria",
};

export function commandName(command: string, language: string | undefined): string {
	return language === "pt" ? (PT_COMMANDS[command] ?? command) : command;
}

interface LandingFeature {
	look: string;
	titleKey: TranslationKey;
	bodyKey: TranslationKey;
	/** The commands that do it, without the slash; `composer.utils.test.ts` fails on one the bot no longer has. */
	commands: readonly string[];
	feature?: BotFeature;
}

export const FEATURES: readonly LandingFeature[] = [
	{
		look: "moderation",
		titleKey: "landing.features.moderation",
		bodyKey: "landing.features.moderationBody",
		commands: ["warn", "case", "automod", "raid-protection", "honeypot"],
	},
	{
		look: "levelling",
		titleKey: "landing.features.levelling",
		bodyKey: "landing.features.levellingBody",
		commands: ["rank", "levelling"],
		feature: "levelling",
	},
	{
		look: "music",
		titleKey: "landing.features.music",
		bodyKey: "landing.features.musicBody",
		commands: ["play", "music"],
		feature: "music",
	},
	{
		look: "casino",
		titleKey: "landing.features.casino",
		bodyKey: "landing.features.casinoBody",
		commands: ["balance", "work", "shop", "casino"],
		feature: "casino",
	},
	{
		look: "tickets",
		titleKey: "landing.features.tickets",
		bodyKey: "landing.features.ticketsBody",
		commands: ["ticket", "modmail", "appeals"],
		feature: "tickets",
	},
	{
		look: "community",
		titleKey: "landing.features.community",
		bodyKey: "landing.features.communityBody",
		commands: ["welcome", "role-menu", "starboard", "birthday", "remind"],
	},
	{
		look: "giveaway",
		titleKey: "landing.features.games",
		bodyKey: "landing.features.gamesBody",
		commands: ["giveaway", "poll", "game", "fun"],
	},
	{
		look: "scheduled-messages",
		titleKey: "landing.features.tools",
		bodyKey: "landing.features.toolsBody",
		commands: ["auto-responder", "sticky-message", "schedule", "temp-voice"],
	},
];

/** What the getting-started steps show typed: a feature's setup, and a command any member runs. */
export const START_EXAMPLES = { setup: "welcome setup", member: "rank" } as const;
export const START_EXAMPLES_PT = { setup: "boas-vindas configurar", member: "rank" } as const;

/** Exact keys, which `Trans` can type quickly; a question about the dashboard is left out on a copy without one. */
export const QUESTIONS = [
	{ questionKey: "landing.faq.costQuestion", answerKey: "landing.faq.costAnswer" },
	{ questionKey: "landing.faq.otherBotsQuestion", answerKey: "landing.faq.otherBotsAnswer" },
	{ questionKey: "landing.faq.switchOffQuestion", answerKey: "landing.faq.switchOffAnswer", dashboard: true },
	{ questionKey: "landing.faq.languagesQuestion", answerKey: "landing.faq.languagesAnswer" },
	{ questionKey: "landing.faq.dataQuestion", answerKey: "landing.faq.dataAnswer" },
] as const satisfies readonly { questionKey: TranslationKey; answerKey: TranslationKey; dashboard?: true }[];

/** A card shows while its feature is on and any of its commands is, and names only the commands still there. */
export function shownFeatures(
	features: readonly LandingFeature[],
	off: ReadonlySet<BotFeature>,
): (LandingFeature & { commands: string[] })[] {
	return features.flatMap((card) => {
		if (card.feature !== undefined && off.has(card.feature)) return [];
		const commands = card.commands.filter((command) => !commandIsOff(off, command));
		return commands.length === 0 ? [] : [{ ...card, commands }];
	});
}
