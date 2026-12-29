import { DiscordAPIError, type GuildMember, RESTJSONErrorCodes } from "discord.js";
import { sendTestPost, testPostMessage } from "@lib/settings/testPost.util";

jest.mock("@database/repositories/welcomeRepository", () => ({ getWelcome: jest.fn(() => Promise.resolve(null)) }));

function member(send = jest.fn((_message: unknown) => Promise.resolve({}))): GuildMember {
	return {
		id: "100000000000000002",
		displayName: "Kate",
		user: { username: "kate", displayAvatarURL: () => "https://cdn.discordapp.com/avatars/2/a.png" },
		guild: { id: "900000000000000001", name: "Test Server", memberCount: 42 },
		displayAvatarURL: () => "https://cdn.discordapp.com/avatars/2/a.png",
		send,
	} as unknown as GuildMember;
}

describe("testPostMessage", () => {
	/** The draft is filled in for the person testing it, and a direct message must ping nobody, whatever it says. */
	it("builds each kind the way the real post is built, and pings nobody", async () => {
		const greeting = await testPostMessage(
			{ kind: "greeting", message: "Hi {user} from {server}", style: "text" },
			member(),
		);
		const birthday = await testPostMessage({ kind: "birthday", message: "Happy birthday, {user}! 🎂" }, member());
		const announcement = await testPostMessage(
			{ kind: "announcement", style: "text", message: "News for everybody" },
			member(),
		);

		expect([greeting.content, announcement.content]).toEqual([
			"Hi <@100000000000000002> from Test Server",
			"News for everybody",
		]);
		// A birthday post is a container in its channel, and the legacy English default reads back in pt-BR.
		expect(birthday.content).toBeUndefined();
		expect(JSON.stringify(birthday.components)).toContain("Feliz aniversário, <@100000000000000002>!");
		for (const built of [greeting, birthday, announcement]) expect(built.allowedMentions).toEqual({ parse: [] });
	});
});

describe("testPostMessage formats", () => {
	/** Switching the welcome format must change the test: text stays text, embed stays an embed. */
	it("keeps the chosen greeting and goodbye format", async () => {
		const text = await testPostMessage({ kind: "greeting", message: "Oi {user}", style: "text" }, member());
		const embed = await testPostMessage({ kind: "greeting", message: "Oi {user}", style: "embed" }, member());
		const byeText = await testPostMessage({ kind: "goodbye", message: "Tchau {username}", style: "text" }, member());
		const byeEmbed = await testPostMessage({ kind: "goodbye", message: "Tchau {username}", style: "embed" }, member());

		expect(text.embeds).toBeUndefined();
		expect(text.content).toContain("Oi <@");
		expect(embed.embeds).toHaveLength(1);
		expect(JSON.stringify(embed.embeds?.[0])).toContain("Boas-vindas a Test Server");
		expect(byeText.embeds).toBeUndefined();
		expect(byeEmbed.embeds).toHaveLength(1);
		expect(JSON.stringify(byeEmbed.embeds?.[0])).toContain("Despedida de Test Server");
	});

	/** Container is its own choice: Components V2, no content/embeds, no accent colour, ping nobody in a test. */
	it("builds container greeting, goodbye and announcement as Components V2", async () => {
		const greeting = await testPostMessage({ kind: "greeting", message: "Oi {user}", style: "container" }, member());
		const goodbye = await testPostMessage(
			{ kind: "goodbye", message: "Tchau {username}", style: "container" },
			member(),
		);
		const announcement = await testPostMessage(
			{ kind: "announcement", style: "container", title: "Aviso", message: "Novidade" },
			member(),
		);
		for (const built of [greeting, goodbye, announcement]) {
			expect(built.content).toBeUndefined();
			expect(built.embeds).toBeUndefined();
			expect(Number(built.flags ?? 0) & 32768).toBe(32768);
			expect(JSON.stringify(built.components)).not.toContain('"accent_color"');
			expect(built.allowedMentions).toEqual({ parse: [] });
		}
		expect(JSON.stringify(greeting.components)).toContain("Boas-vindas a Test Server");
		expect(JSON.stringify(goodbye.components)).toContain("Despedida de Test Server");
		expect(JSON.stringify(announcement.components)).toContain("Aviso");
		expect(JSON.stringify(announcement.components)).toContain("-# Postado por kate");
	});
});

describe("sendTestPost", () => {
	it("answers closed, not a failure, when somebody's direct messages are shut", async () => {
		const closed = new DiscordAPIError(
			{ code: RESTJSONErrorCodes.CannotSendMessagesToThisUser, message: "Cannot send messages to this user" },
			RESTJSONErrorCodes.CannotSendMessagesToThisUser,
			403,
			"POST",
			"/channels/1/messages",
			{ body: undefined, files: undefined },
		);
		const send = jest.fn((_message: unknown): Promise<object> => Promise.reject(closed));

		expect(await sendTestPost({ kind: "plain", message: "Hi" }, member(send))).toBe("closed");
	});

	/** Discord's newer refusal for the same shut direct message must not surface as a generic failure. */
	it("answers closed for the no-mutual-server refusal too", async () => {
		const refused = new DiscordAPIError(
			{ code: 50278, message: "Cannot send messages to this user due to having no mutual guilds" },
			50278,
			403,
			"POST",
			"/channels/1/messages",
			{ body: undefined, files: undefined },
		);
		const send = jest.fn((_message: unknown): Promise<object> => Promise.reject(refused));

		expect(await sendTestPost({ kind: "birthday", message: "Feliz aniversário, {user}!" }, member(send))).toBe(
			"closed",
		);
	});
});
