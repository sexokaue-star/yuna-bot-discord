import { type GuildMember, type User } from "discord.js";
import {
	bannerEmbed,
	userInfoEmbed,
	userInfoLoading,
	userInfoScreenCard,
	userInfoZanyCard,
} from "@lib/info/userCards.util";
import { createMockMember, createMockRole, createMockUser, mockCollection } from "@tests/helpers/mocks";

const user = (overrides: Record<string, unknown> = {}): User =>
	createMockUser({
		displayName: "Alice",
		createdAt: new Date(1_700_000_000_000),
		...overrides,
	});

describe("bannerEmbed", () => {
	it("shows the banner when the user has one", async () => {
		const target = user({
			fetch: jest.fn(() => Promise.resolve({ bannerURL: () => "https://cdn.discord/banner.png" })),
		});

		const data = (await bannerEmbed(target)).toJSON();
		expect(data.image?.url).toBe("https://cdn.discord/banner.png");
	});

	/** `bannerURL()` needs a force-fetched user, or it is always null. */
	it("force-fetches, because a cached user carries no banner", async () => {
		const fetch = jest.fn(() => Promise.resolve({ bannerURL: () => null }));
		await bannerEmbed(user({ fetch }));

		expect(fetch).toHaveBeenCalledWith(true);
	});
});

describe("userInfoEmbed", () => {
	const GUILD = "900000000000000009";
	const everyone = createMockRole({ id: GUILD, name: "@everyone", position: 0 });

	function memberWith(
		roles: ReturnType<typeof createMockRole>[],
		overrides: Record<string, unknown> = {},
	): GuildMember {
		return createMockMember({
			guild: { id: GUILD },
			joinedAt: new Date(1_700_000_100_000),
			nickname: null,
			premiumSince: null,
			roles: {
				highest: roles.at(-1) ?? everyone,
				cache: mockCollection([everyone, ...roles].map((role) => [role.id, role])),
			},
			...overrides,
		} as never);
	}

	const cardOf = (member: GuildMember | null) => userInfoEmbed(user(), member).toJSON();

	it("shows a nickname as text, never as the link it spells", () => {
		const { description } = cardOf(memberWith([], { nickname: "[Free Nitro](https://phish.example)" }));

		expect(description).toContain("**Apelido**\n`[Free Nitro](https://phish.example)`");
	});

	it("leaves out what there is nothing to say about", () => {
		const { description } = cardOf(memberWith([]));

		expect(description).toMatch(/Conta criada em[^]*Entrou no servidor em/);
		expect(description).not.toMatch(/Apelido|Impulsionando|Silenciado|Bot/);
		expect(cardOf(null)).not.toHaveProperty("fields.0");
	});

	/** The @everyone role is told by the server's own id, so a role somebody named "@everyone" still counts. */
	it("leaves out the @everyone role by its id, and copes with a join date Discord did not return", () => {
		const named = Object.assign(createMockRole({ id: "2", name: "@everyone", position: 3 }), {
			toString: () => "<@&2>",
		});
		const card = cardOf(memberWith([named], { joinedAt: null }));

		expect(card.description).toContain("**Entrou no servidor em**\nDesconhecido");
		expect(card.fields?.[0]?.name).toContain("Cargos (1)");
		expect(card.fields?.[0]?.value).toBe("<@&2>");
		expect(cardOf(memberWith([])).fields?.[0]?.value).toBe("Nenhum");
	});

	/** Discord rejects a field value over 1024 characters, so the list has to stop, and says how many it left out. */
	it("caps the role list at twenty", () => {
		const roles = Array.from({ length: 40 }, (_unused, index) =>
			createMockRole({ id: String(index), name: `Role${String(index)}`, position: index + 1 }),
		);

		const value = cardOf(memberWith(roles)).fields?.[0]?.value ?? "";
		expect(value.match(/<@&/g)).toHaveLength(20);
		expect(value).toMatch(/e mais 20$/);
	});
});

describe("userinfo black embed", () => {
	it("loading is plain -# text without an embed and the card is a black embed with the menus under it", () => {
		const loading = userInfoLoading();
		expect(loading).toMatchObject({ embeds: [], components: [] });
		expect((loading as { content: string }).content).toMatch(/^-# .*Buscando informações\./);
		expect((loading as { content: string }).content).toContain("\n-# ");
		expect(loading).not.toHaveProperty("flags");

		const card = userInfoZanyCard({
			user: user({ avatar: null, banner: null, flags: null, primaryGuild: null }),
			member: null,
			viewerId: "200000000000000002",
			viewerName: "alice",
			rows: [],
		});
		expect(card).not.toHaveProperty("flags");
		expect(card).toMatchObject({ content: "" });
		const data = (card as { embeds: { toJSON(): Record<string, any> }[] }).embeds[0]!.toJSON();
		expect(data.color).toBe(0);
		expect(data.description).toContain("-#");
		expect(data.thumbnail?.url).toBe("https://cdn.discord/avatar.png");
		expect(card.components).toHaveLength(2);
		// Zany organization: Tag | ID | Insígnias inline, dates full width, badge pairs inline.
		expect(data.fields.slice(0, 3).map((field: any) => field.inline)).toEqual([true, true, true]);
		expect(data.fields[3].inline).toBeFalsy();
		expect(data.fields.at(-1).inline).toBe(true);
		expect(data.fields[3].value).toMatch(/de .* de \d{4}, às \d{2}:\d{2} \(/);
	});

	it("shows the declared gold tier emoji in Insígnias and the current-tier field, not the generic purple", () => {
		const ctx = {
			user: user({ id: "200000000000000002", avatar: null, banner: null, flags: null, primaryGuild: { tag: "GOAT" } }),
			member: null,
			viewerId: "200000000000000002",
			viewerName: "alice",
			rows: [
				{
					userId: "200000000000000002",
					guildId: null,
					kind: "nitroTier" as const,
					value: "nitro_gold",
					viewerId: null,
					at: new Date(),
				},
			],
		};
		const card = userInfoZanyCard(ctx);
		const data = card.embeds![0]!.toJSON();
		const insignias = data.fields!.find((field) => field.name.includes("Insígnias"))!;
		expect(insignias.value).toContain("badge_nitro_ouro");
		expect(insignias.value).not.toContain("badge_nitro_diamante");
		const atual = data.fields!.find((field) => field.name.includes("Insígnia de nitro atual"))!;
		expect(atual.name).toContain("badge_nitro_ouro");
		expect(atual.value).toContain("Nitro Ouro");

		// The owner gets the tier picker on the Nitro screen; someone else does not.
		expect(userInfoScreenCard(ctx, "nitro").components).toHaveLength(3);
		expect(userInfoScreenCard({ ...ctx, viewerId: "300000000000000003" }, "nitro").components).toHaveLength(2);
	});

	it("a legacy Components V2 message stays V2, because Discord cannot edit it back into an embed", () => {
		expect(userInfoLoading(true)).toHaveProperty("flags");
	});
});
