import { type Guild, type User } from "discord.js";
import { type TestifyClient } from "@core/client";
import { toError } from "@core/errors";
import { allOf } from "@core/language";
import { recordAudit } from "@database/repositories/dashboardAuditRepository";
import { capitalise } from "@lib/format/format.util";
import { SETTING_READERS } from "@lib/settings/settingsReaders.util";
import { RESTORABLE, type RestorableAction, restorableFields, sameValue } from "@testify/shared";

/** Settings changed with a command or a panel in Discord, recorded beside the dashboard's own so Changes is whole. */

type Fields<Action extends RestorableAction> = (typeof RESTORABLE)[Action]["fields"][number];

/** A switch is worded as one; every other field is named in a list of what changed. */
const SWITCHES = {
	enabled: (on: boolean, noun: string) => `${on ? "Ativou" : "Desativou"} ${noun}`,
	frozen: (on: boolean, noun: string) => `${on ? "Congelou" : "Descongelou"} ${noun}`,
} as const;

type Labelled<Action extends RestorableAction> = Exclude<Fields<Action>, keyof typeof SWITCHES>;

const WORDS: { [Action in RestorableAction]: { noun: string; fields: Record<Labelled<Action>, string> } } = {
	"welcome.update": {
		noun: "mensagens de boas-vindas",
		fields: { channelId: "canal", message: "mensagem", style: "estilo" },
	},
	"goodbye.update": {
		noun: "mensagens de despedida",
		fields: { channelId: "canal", message: "mensagem", style: "estilo" },
	},
	"birthdays.update": { noun: "postagens de aniversário", fields: { channelId: "canal", message: "mensagem" } },
	"levelling.update": {
		noun: "níveis",
		fields: {
			announce: "anúncios",
			stackRewards: "acúmulo de recompensas",
			levelUpChannelId: "canal de subida de nível",
		},
	},
	"starboard.update": {
		noun: "quadro de estrelas",
		fields: { channelId: "canal", threshold: "estrelas necessárias", selfStar: "estrela própria" },
	},
	"ideas.update": { noun: "mural de ideias", fields: { channelId: "canal" } },
	"temp-voice.update": {
		noun: "entrar para criar",
		fields: {
			lobbyChannelId: "sala de espera",
			categoryId: "categoria",
			nameTemplate: "nome do canal",
			userLimit: "pessoas por canal",
		},
	},
	"raid.update": {
		noun: "proteção contra raid",
		fields: {
			alertChannelId: "canal de alerta",
			pingRoleId: "cargo mencionado",
			minAccountAgeMinutes: "idade mínima da conta",
			spikeJoins: "entradas para um pico",
			spikeMinutes: "minutos para um pico",
		},
	},
	"honeypot.update": {
		noun: "honeypot",
		fields: {
			channelId: "canal",
			exemptPermission: "permissão que deixa postar lá",
			cleanupHours: "mensagens apagadas",
			message: "aviso",
		},
	},
	"cases.settings": { noun: "casos de moderação", fields: { logChannelId: "canal de registro" } },
	"verification.update": {
		noun: "verificação",
		fields: { channelId: "canal", roleId: "cargo", message: "mensagem" },
	},
	"music.update": { noun: "sistema de música", fields: { djRoleIds: "cargos de DJ" } },
	"treasure.update": {
		noun: "drops de tesouro",
		fields: {
			minMessages: "mínimo de mensagens",
			maxMessages: "máximo de mensagens",
			minAmount: "menor drop",
			maxAmount: "maior drop",
			cooldownMs: "tempo de espera",
		},
	},
	"lottery.update": {
		noun: "loteria",
		fields: {
			entryFee: "preço do bilhete",
			basePrizePool: "bolo inicial",
			maxWinners: "ganhadores",
			frequency: "agenda do sorteio",
			announcementChannelId: "canal de anúncio",
		},
	},
	"settings.prefix": { noun: "comandos de prefixo", fields: { prefix: "prefixo" } },
	"settings.anti-link": { noun: "filtro de links", fields: { bypassPermission: "permissão de exceção" } },
	"settings.auto-roles": { noun: "cargos ao entrar", fields: { roleIds: "cargos" } },
	"settings.counting": { noun: "contagem", fields: { channelId: "canal", maxCount: "meta" } },
	"settings.voice-stats": {
		noun: "canais de contagem de membros",
		fields: { memberChannelId: "canal de membros", botChannelId: "canal de bots" },
	},
};

/** What changed between two readings of a setting, as one line; null when nothing did. */
export function describeChange(
	action: RestorableAction,
	before: Record<string, unknown>,
	after: Record<string, unknown>,
): string | null {
	const words: { noun: string; fields: Partial<Record<string, string>> } = WORDS[action];
	const fields: readonly string[] = RESTORABLE[action].fields;
	const changed = fields.filter(
		(field) => Object.hasOwn(before, field) && Object.hasOwn(after, field) && !sameValue(before[field], after[field]),
	);
	if (changed.length === 0) return null;

	const parts: string[] = [];
	for (const [field, phrase] of Object.entries(SWITCHES)) {
		if (changed.includes(field)) parts.push(phrase(after[field] === true, words.noun));
	}

	const named = changed.filter((field) => !Object.hasOwn(SWITCHES, field)).map((field) => words.fields[field] ?? field);
	if (named.length > 0) {
		parts.push(`${parts.length > 0 ? "alterou" : "Alterou"} ${allOf("pt", named)} (${words.noun})`);
	}

	return capitalise(parts.join(", "));
}

interface Acting {
	guild: Guild | null;
	user: User;
}

async function readEach(guild: Guild, actions: readonly RestorableAction[]): Promise<unknown[]> {
	return Promise.all(
		actions.map(async (action) => {
			try {
				return await SETTING_READERS[action](guild);
			} catch {
				return undefined;
			}
		}),
	);
}

/** Wraps a `run` so a setting it changes is recorded as the dashboard's are; a failed reading or no change records nothing. */
export function recordingChanges<Interaction extends Acting, Rest extends unknown[]>(
	actions: readonly RestorableAction[],
	run: (interaction: Interaction, ...rest: Rest) => Promise<void>,
): (interaction: Interaction, ...rest: Rest) => Promise<void> {
	return async (interaction, ...rest) => {
		const guild = interaction.guild;
		if (guild === null) return run(interaction, ...rest);

		const before = await readEach(guild, actions);
		try {
			await run(interaction, ...rest);
		} finally {
			await recordAfter(guild, interaction.user, actions, before);
		}
	};
}

type AnyRun = (interaction: Acting, ...rest: unknown[]) => Promise<void>;

interface Runs {
	run?: unknown;
	subcommands?: readonly unknown[];
}

function wrapRuns<Definition>(actions: readonly RestorableAction[], definition: Definition): Definition {
	const runs = definition as Runs;
	const wrapped: Runs = { ...runs };
	if (typeof runs.run === "function") wrapped.run = recordingChanges(actions, (runs.run as AnyRun).bind(definition));
	if (runs.subcommands !== undefined) wrapped.subcommands = runs.subcommands.map((sub) => wrapRuns(actions, sub));
	return wrapped as Definition;
}

/** The same, for a whole button handler or command and each of its subcommands: `recordsSettings([...], defineButton({...}))`. */
export function recordsSettings<Definition extends object>(
	actions: readonly RestorableAction[],
	definition: Definition,
): Definition {
	return wrapRuns(actions, definition);
}

async function recordAfter(
	guild: Guild,
	user: User,
	actions: readonly RestorableAction[],
	before: unknown[],
): Promise<void> {
	try {
		const after = await readEach(guild, actions);
		await Promise.all(
			actions.map(async (action, index) => {
				if (before[index] === undefined || after[index] === undefined) return;

				const was = restorableFields(action, before[index]);
				const now = restorableFields(action, after[index]);
				const summary = describeChange(action, was, now);
				if (summary === null) return;

				await recordAudit({
					actorId: user.id,
					actorTag: user.username,
					guildId: guild.id,
					action,
					summary,
					before: was,
					after: now,
					source: "command",
				});
			}),
		);
	} catch (error) {
		(guild.client as TestifyClient).logger.error(
			{ err: toError(error), guildId: guild.id },
			"[SETTINGS] A change made in Discord could not be recorded. The change itself went through.",
		);
	}
}
