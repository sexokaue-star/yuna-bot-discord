import { PermissionFlagsBits, PermissionsBitField } from "discord.js";
import honeypotButton from "@buttons/honeypot";
import { applyHoneypot, honeypotPanel, readHoneypotOverview, repostHoneypotWarning } from "@lib/honeypot";
import { DEFAULT_HONEYPOT, type HoneypotOverview } from "@testify/shared";
import { buttonsOf, componentCountOf, textOf } from "@tests/helpers/containers";

jest.mock("@lib/settings/settingsReaders.util", () => ({ SETTING_READERS: {} }));
jest.mock("@lib/honeypot", () => ({
	...jest.requireActual<object>("@lib/honeypot"),
	applyHoneypot: jest.fn(),
	readHoneypotOverview: jest.fn(),
	repostHoneypotWarning: jest.fn(),
}));
jest.mock("@lib/discord", () => ({
	...jest.requireActual<object>("@lib/discord"),
	pickedChannelId: jest.fn(() => Promise.resolve("400000000000000009")),
}));

const OWNER = "100000000000000001";
const TRAP = "400000000000000001";
const STAFF = new PermissionsBitField([PermissionFlagsBits.ManageGuild, PermissionFlagsBits.BanMembers]);

const FRESH: HoneypotOverview = {
	...DEFAULT_HONEYPOT,
	caught: 0,
	lastCaughtAt: null,
	canBan: true,
	canInvite: true,
	canPost: false,
	isOpen: false,
	warningPosted: false,
	usedBy: null,
	catchHasNoPost: false,
};
const WORKING: HoneypotOverview = {
	...FRESH,
	enabled: true,
	channelId: TRAP,
	canPost: true,
	isOpen: true,
	warningPosted: true,
};

const COUNTING = { key: "counting", label: "Counting" };

const labelled = (panel: ReturnType<typeof honeypotPanel>, label: string) =>
	buttonsOf(panel).find((button) => button.label === label);

describe("the honeypot panel", () => {
	it("starts with nothing to turn on, no warning to post and nothing wrong", () => {
		const panel = honeypotPanel(FRESH, OWNER);

		expect(labelled(panel, "Turn on")?.disabled).toBe(true);
		expect(labelled(panel, "Postar o aviso de novo")?.disabled).toBe(true);
		expect(textOf(panel)).toContain("Ninguém ainda.");
		expect(textOf(panel)).not.toContain("⚠️");
		expect(panel.allowedMentions).toEqual({ parse: [] });
	});

	it.each<[string, Partial<HoneypotOverview>, boolean, RegExp]>([
		["it cannot ban", { canBan: false }, false, /permissão Banir membros/],
		["it cannot invite", { canInvite: false }, false, /Criar convite/],
		["it cannot post", { canPost: false }, false, /Não consigo postar o aviso lá/],
		["nobody else can post", { isOpen: false }, false, /Ninguém poderia cair nela/],
		["the warning is gone", { warningPosted: false }, false, /aviso foi apagado/],
		["a catch has no post of its own", { catchHasNoPost: true }, false, /Captura do honeypot.* em `\/audit-logging`/],
	])("says so when %s, and only that", (_problem, state, channelGone, words) => {
		const text = textOf(honeypotPanel({ ...WORKING, ...state }, OWNER, { channelGone }));

		expect(text).toMatch(words);
		expect(text.match(/kv_aviso/g)).toHaveLength(1);
	});

	it.each<[string, Partial<HoneypotOverview>, boolean, RegExp]>([
		["it works", {}, false, /🟢 On — quem postar em <#\d+> é removido\./],
		["it is off", { enabled: false }, false, /🔴 Off — postar em <#\d+> ainda não faz nada/],
		["another feature uses the channel", { usedBy: COUNTING }, false, /ninguém é removido — \*\*Counting\*\* também usa/],
		["it cannot ban", { canBan: false }, false, /Ligado, mas ninguém é removido/],
		["nobody else can post", { isOpen: false }, false, /Ligado, mas ninguém é removido/],
		["the channel is gone", { canPost: false, isOpen: false }, true, /Não configurado — o canal de armadilha foi apagado/],
	])("opens with whether anybody is removed when %s", (_state, state, channelGone, words) => {
		expect(textOf(honeypotPanel({ ...WORKING, ...state }, OWNER, { channelGone }))).toMatch(words);
	});

	it("has a button that says which way it turns the trap", () => {
		expect(labelled(honeypotPanel(WORKING, OWNER), "Turn off")?.custom_id).toBe(`honeypot:off:${OWNER}`);
		expect(labelled(honeypotPanel({ ...WORKING, enabled: false }, OWNER), "Turn on")?.custom_id).toBe(
			`honeypot:on:${OWNER}`,
		);
	});

	it("fits in one message with every problem showing", () => {
		const broken = {
			...WORKING,
			canBan: false,
			canInvite: false,
			canPost: false,
			isOpen: false,
			catchHasNoPost: true,
			usedBy: COUNTING,
			caught: 1_200,
		};

		expect(componentCountOf(honeypotPanel(broken, OWNER, { note: "Saved." }))).toBeLessThanOrEqual(40);
	});
});

function pressed(
	kind: "button" | "modal" | "channel" | "string",
	options: { permissions?: PermissionsBitField; typed?: string; values?: string[] } = {},
) {
	return {
		guild: { id: "900000000000000001", channels: { cache: new Map([[TRAP, {}]]) } },
		user: { id: OWNER },
		memberPermissions: options.permissions ?? STAFF,
		values: options.values ?? [],
		isButton: () => kind === "button",
		isModalSubmit: () => kind === "modal",
		isChannelSelectMenu: () => kind === "channel",
		isStringSelectMenu: () => kind === "string",
		fields: { getTextInputValue: () => options.typed ?? "" },
		deferUpdate: jest.fn(() => Promise.resolve()),
		editReply: jest.fn(() => Promise.resolve()),
		showModal: jest.fn(() => Promise.resolve()),
	};
}

const context = (action: string) => ({ client: {} as never, action, args: [OWNER] });

describe("pressing it", () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.mocked(readHoneypotOverview).mockResolvedValue(WORKING);
		jest.mocked(applyHoneypot).mockResolvedValue(WORKING);
		jest.mocked(repostHoneypotWarning).mockResolvedValue(WORKING);
	});

	it.each([PermissionFlagsBits.ManageGuild, PermissionFlagsBits.BanMembers])(
		"refuses somebody with only one of the two permissions",
		async (held) => {
			const press = pressed("button", { permissions: new PermissionsBitField(held) });

			await expect(honeypotButton.run(press as never, context("off"))).rejects.toThrow(/Banir Membros/);
			await expect(honeypotButton.run(press as never, context("repost"))).rejects.toThrow(/Banir Membros/);
			expect(applyHoneypot).not.toHaveBeenCalled();
			expect(repostHoneypotWarning).not.toHaveBeenCalled();
		},
	);

	it.each<[string, ReturnType<typeof pressed>, unknown]>([
		["off", pressed("button"), { enabled: false }],
		// It was on already, so this is a second manager's press, or an old panel's, and must not turn it off.
		["on", pressed("button"), { enabled: true }],
		["channel", pressed("channel", { values: ["400000000000000009"] }), { channelId: "400000000000000009" }],
		["channel", pressed("channel"), { channelId: null }],
		["exempt", pressed("string", { values: ["BanMembers"] }), { exemptPermission: "BanMembers" }],
		["cleanup", pressed("string", { values: ["168"] }), { cleanupHours: 168 }],
		["save-message", pressed("modal", { typed: " Keep out " }), { message: "Keep out" }],
	])("saves what %s chose, and shows the panel again", async (action, press, patch) => {
		await honeypotButton.run(press as never, context(action));

		expect(applyHoneypot).toHaveBeenCalledWith(press.guild, patch, OWNER);
		expect(press.editReply).toHaveBeenCalledTimes(1);
	});
});
