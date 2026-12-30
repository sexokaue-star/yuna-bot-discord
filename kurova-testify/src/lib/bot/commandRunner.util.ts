import {
	type APIEmbed,
	type Guild,
	type GuildBasedChannel,
	type GuildMember,
	type InteractionEditReplyOptions,
	type InteractionReplyOptions,
	ComponentType,
	MessageFlags,
	type Role,
	type TextBasedChannel,
	type User,
} from "discord.js";
import { type TestifyClient } from "@core/client";
import {
	type Command,
	type CommandAttachment,
	type CommandInput,
	type CommandInputOptions,
	type CommandOption,
	OptionReader,
	subcommandsOf,
} from "@core/command";
import { UserFacingError } from "@core/errors";
import { type CommandRunRequest, type MarkdownNames, type RunOutput } from "@testify/shared";

/** Running a command from the dashboard, for owner commands on an opt-in allowlist only. */

/**
 * Every command the runner may execute, as `command` or `command subcommand` for one subcommand of a
 * grouped command; a command whose real work is a panel belongs on its own screen.
 */
export const ALLOWED_IN_DASHBOARD: readonly string[] = [
	"bot",
	"member-count",
	"owner guild-list",
	"permissions",
	"ping",
	"roleinfo",
	"serverinfo",
	"userinfo",
];

/** `/owner eval` turns a stolen session cookie into a shell, and no allowlist entry is worth that. */
export const NEVER_IN_DASHBOARD: readonly string[] = ["owner dm", "owner eval", "owner flush-logs"];

/** Whether this command, or this one subcommand of it, may run from the dashboard. */
export function runnableInDashboard(name: string, subcommand?: string | null): boolean {
	const full = subcommand === null || subcommand === undefined ? name : `${name} ${subcommand}`;
	if (NEVER_IN_DASHBOARD.includes(full) || NEVER_IN_DASHBOARD.includes(name)) return false;
	return ALLOWED_IN_DASHBOARD.includes(full) || (full !== name && ALLOWED_IN_DASHBOARD.includes(name));
}

/** Whether any part of this command may run from the dashboard, for listing it in the catalogue. */
export function listedInDashboard(name: string): boolean {
	return ALLOWED_IN_DASHBOARD.some((entry) => entry === name || entry.startsWith(`${name} `));
}

/** The options a command declares for the subcommand being run, or its top-level ones. */
export function optionsFor(command: Command, subcommand: string | null): CommandOption[] {
	if (subcommand === null) return command.options ?? [];

	const found = subcommandsOf(command).find((candidate) => candidate.name === subcommand);
	if (found === undefined) throw new UserFacingError(`\`${command.name}\` não tem o subcomando \`${subcommand}\`.`);

	return found.options ?? [];
}

/** Arguments from a JSON body, coerced to the declared types; anything the command did not declare is dropped. */
export class DashboardOptions extends OptionReader implements CommandInputOptions {
	private readonly values = new Map<string, string | number | boolean>();

	constructor(
		private readonly client: TestifyClient,
		private readonly guild: Guild | null,
		private readonly declared: CommandOption[],
		private readonly subcommand: string | null,
		args: CommandRunRequest["args"],
	) {
		super();
		for (const option of declared) {
			// `hasOwn`, so an option named `toString` does not find `Object.prototype`'s method.
			if (!Object.hasOwn(args, option.name)) continue;

			const given = args[option.name];
			if (given !== undefined) this.values.set(option.name, given);
		}
	}

	protected raw(name: string): string | number | boolean | undefined {
		return this.values.get(name);
	}

	protected declaration(name: string): CommandOption | undefined {
		return this.declared.find((option) => option.name === name);
	}

	getSubcommand(required = true): string {
		if (this.subcommand === null && required) throw new UserFacingError("Escolha qual parte deste comando executar.");
		return this.subcommand ?? "";
	}

	getString(name: string, required: true): string;
	getString(name: string, required?: boolean): string | null;
	getString(name: string, required?: boolean): string | null {
		return this.require(name, this.text(name), required);
	}

	getInteger(name: string, required: true): number;
	getInteger(name: string, required?: boolean): number | null;
	getInteger(name: string, required?: boolean): number | null {
		return this.require(name, this.number(name, Number.isInteger), required);
	}

	getNumber(name: string, required: true): number;
	getNumber(name: string, required?: boolean): number | null;
	getNumber(name: string, required?: boolean): number | null {
		return this.require(name, this.number(name, Number.isFinite), required);
	}

	getBoolean(name: string, required: true): boolean;
	getBoolean(name: string, required?: boolean): boolean | null;
	getBoolean(name: string, required?: boolean): boolean | null {
		const raw = this.values.get(name);
		if (raw === undefined) return this.require(name, null, required);

		return this.require(name, raw === true || raw === "true", required);
	}

	getUser(name: string, required: true): User;
	getUser(name: string, required?: boolean): User | null;
	getUser(name: string, required?: boolean): User | null {
		const id = this.id(name);
		if (id === null) return this.require(name, null, required);

		// The cache only: a REST lookup inside an option getter would make one form field a network round trip.
		return this.found(name, this.client.users.cache.get(id));
	}

	getChannel(name: string, required: true): GuildBasedChannel;
	getChannel(name: string, required?: boolean): GuildBasedChannel | null;
	getChannel(name: string, required?: boolean): GuildBasedChannel | null {
		const id = this.id(name);
		if (id === null) return this.require(name, null, required);

		return this.found(name, this.guild?.channels.cache.get(id));
	}

	getRole(name: string, required: true): Role;
	getRole(name: string, required?: boolean): Role | null;
	getRole(name: string, required?: boolean): Role | null {
		const id = this.id(name);
		if (id === null) return this.require(name, null, required);

		return this.found(name, this.guild?.roles.cache.get(id));
	}

	/** There is no upload here, and a command that needs one says so rather than receiving something empty. */
	getAttachment(name: string, required: true): CommandAttachment;
	getAttachment(name: string, required?: boolean): CommandAttachment | null;
	getAttachment(name: string, required?: boolean): CommandAttachment | null {
		if (required === true) throw new UserFacingError(`\`${name}\` é um arquivo, que não pode ser enviado daqui.`);
		return null;
	}

	getFocused(): string {
		return "";
	}

	/** Declared once so a getter cannot read an option the command never asked for. */
	get declaredNames(): string[] {
		return this.declared.map((option) => option.name);
	}

	private id(name: string): string | null {
		const raw = this.values.get(name);
		if (raw === undefined) return null;

		const text = String(raw);
		if (!/^\d{17,20}$/.test(text)) throw new UserFacingError(`\`${name}\` precisa ser um ID do Discord.`);

		return text;
	}
}

/** A browser request standing in for a slash interaction, with every reply captured rather than sent. */
export class DashboardInteraction implements CommandInput {
	readonly captured: (InteractionReplyOptions | InteractionEditReplyOptions | string)[] = [];
	readonly options: DashboardOptions;
	readonly user: User;
	readonly member: GuildMember | null;
	readonly guild: Guild | null;
	readonly guildId: string | null;
	/** Always null, because there is no channel behind an HTTP request. */
	readonly channel: TextBasedChannel | null = null;
	readonly client: TestifyClient;
	readonly commandName: string;

	deferred = false;
	replied = false;

	constructor(client: TestifyClient, command: Command, user: User, guild: Guild | null, request: CommandRunRequest) {
		this.client = client;
		this.commandName = command.name;
		this.user = user;
		this.guild = guild;
		this.guildId = guild?.id ?? null;
		this.member = guild?.members.cache.get(user.id) ?? null;
		this.options = new DashboardOptions(
			client,
			guild,
			optionsFor(command, request.subcommand ?? null),
			request.subcommand ?? null,
			request.args,
		);
	}

	deferReply(): Promise<unknown> {
		this.deferred = true;
		return Promise.resolve({});
	}

	reply(options: InteractionReplyOptions): Promise<unknown> {
		this.replied = true;
		this.captured.push(options);
		return Promise.resolve({});
	}

	editReply(options: InteractionEditReplyOptions | string): Promise<unknown> {
		this.replied = true;
		this.captured.push(options);
		return Promise.resolve({});
	}

	followUp(options: InteractionReplyOptions): Promise<unknown> {
		this.captured.push(options);
		return Promise.resolve({});
	}

	fetchReply(): Promise<{ id: string }> {
		return Promise.resolve({ id: "dashboard" });
	}

	showModal(): Promise<never> {
		throw new UserFacingError("Esse comando faz uma pergunta de acompanhamento, que só funciona dentro do Discord.");
	}
}

/** Anything with a `toJSON` is a builder; anything without is already the API shape. */
function asEmbed(value: unknown): APIEmbed | null {
	if (value === null || typeof value !== "object") return null;

	const candidate = value as { toJSON?: () => APIEmbed };
	return typeof candidate.toJSON === "function" ? candidate.toJSON() : value;
}

/** Flattens a reply into blocks a browser can draw, naming anything that could not cross the gap. */
export function serialiseReply(reply: InteractionReplyOptions | InteractionEditReplyOptions | string): RunOutput[] {
	if (typeof reply === "string") return [{ kind: "text", content: reply }];

	const outputs: RunOutput[] = [];
	const payload = reply as InteractionReplyOptions & { flags?: number | readonly number[] };

	if (typeof payload.content === "string" && payload.content !== "") {
		outputs.push({ kind: "text", content: payload.content });
	}

	for (const raw of payload.embeds ?? []) {
		const embed = asEmbed(raw);
		if (embed === null) continue;

		outputs.push({
			kind: "embed",
			title: embed.title ?? null,
			description: embed.description ?? null,
			colour: embed.color ?? null,
			fields: (embed.fields ?? []).map((field) => ({
				name: field.name,
				value: field.value,
				inline: field.inline === true,
			})),
			footer: embed.footer?.text ?? null,
		});
	}

	if ((payload.components ?? []).length > 0) {
		if (!isV2(payload.flags)) {
			outputs.push({ kind: "dropped", what: "buttons" });
		} else {
			// A converted embed arrives as a container; its words can still be drawn, its controls cannot.
			const shown = { texts: [] as string[], dropped: false };
			for (const component of payload.components ?? []) readComponent(component, shown);
			if (shown.texts.length > 0) outputs.push({ kind: "text", content: shown.texts.join("\n\n") });
			if (shown.dropped || shown.texts.length === 0) outputs.push({ kind: "dropped", what: "panel" });
		}
	}

	if ((payload.files ?? []).length > 0) outputs.push({ kind: "dropped", what: "attachment" });

	return outputs;
}

export function namesIn(outputs: readonly RunOutput[], client: TestifyClient, guild: Guild | null): MarkdownNames {
	const names: MarkdownNames = { people: {}, roles: {}, channels: {} };
	for (const [, kind = "", id = ""] of JSON.stringify(outputs).matchAll(/<(@!?|@&|#)(\d{17,20})>/g)) {
		if (kind === "@&") {
			const role = guild?.roles.cache.get(id);
			if (role !== undefined) names.roles[id] = { name: role.name };
		} else if (kind === "#") {
			const channel = guild?.channels.cache.get(id);
			if (channel !== undefined) names.channels[id] = channel.name;
		} else {
			const user = client.users.cache.get(id);
			if (user !== undefined) names.people[id] = { name: user.displayName };
		}
	}
	return names;
}

/** The text a Components V2 payload shows, and whether anything in it cannot cross to a browser. */
function readComponent(component: unknown, shown: { texts: string[]; dropped: boolean }): void {
	if (typeof component !== "object" || component === null) return;
	const raw = component as { toJSON?: () => unknown };
	const node = (typeof raw.toJSON === "function" ? raw.toJSON() : component) as {
		type?: number;
		content?: string;
		components?: unknown[];
		accessory?: unknown;
	};

	if (node.type === ComponentType.TextDisplay && typeof node.content === "string" && node.content.trim() !== "") {
		shown.texts.push(node.content);
	} else if (
		node.type !== ComponentType.Container &&
		node.type !== ComponentType.Section &&
		node.type !== ComponentType.Separator &&
		node.type !== ComponentType.TextDisplay
	) {
		shown.dropped = true;
	}
	for (const child of node.components ?? []) readComponent(child, shown);
	if (node.accessory !== undefined) readComponent(node.accessory, shown);
}

function isV2(flags: number | readonly number[] | undefined): boolean {
	if (typeof flags === "number") return (flags & MessageFlags.IsComponentsV2) !== 0;
	return (flags ?? []).includes(MessageFlags.IsComponentsV2);
}
