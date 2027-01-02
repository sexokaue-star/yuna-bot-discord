import { MessageFlags, type Guild } from "discord.js";
import { serverInfoCard, serverInfoScreenCard } from "@lib/info/serverCards.util";

function guildFixture(overrides: Record<string, unknown> = {}): Guild {
	return {
		id: "1524237066655760435",
		name: "Kurova Suporte",
		ownerId: "847486328383471647",
		memberCount: 14,
		premiumSubscriptionCount: 1,
		premiumTier: 0,
		createdAt: new Date("2026-07-07T23:13:00-03:00"),
		iconURL: () => "https://cdn.discord/icon.png",
		bannerURL: () => null,
		roles: {
			cache: new Map(),
			everyone: { permissions: { toArray: () => [] } },
		},
		...overrides,
	} as unknown as Guild;
}

const ctx = (guild: Guild) => ({
	guild,
	ownerName: "2nqx",
	viewerId: "847486328383471647",
	viewerName: "2nqx",
	viewerAvatar: "https://cdn.discord/avatar.png",
});

describe("serverinfo container layout", () => {
	it("renders a Components V2 container with no embed, accent or content", () => {
		const card = serverInfoCard(ctx(guildFixture()));
		expect(card.flags).toBe(MessageFlags.IsComponentsV2);
		expect(card).not.toHaveProperty("embeds");
		expect(card).not.toHaveProperty("content");
		expect(card.components).toHaveLength(1);
		const json = JSON.stringify(card.components[0]!.toJSON());
		expect(json).not.toContain("accent_color");
		expect(json).toContain("Kurova Suporte");
		expect(json).toContain("**ID:** `1524237066655760435`");
		expect(json).toContain("**Posse**");
		expect(json).toContain("2nqx (847486328383471647)");
		expect(json).toContain("**Membros**");
		expect(json).toContain("**Impulsos**");
		expect(json).toContain("1 (Nível 0)");
		expect(json).toContain("**Criado em**");
		expect(json).toMatch(/07 de julho de 2026, às 23:13 \(/);
		expect(json).toContain("https://cdn.discord/icon.png");
		expect(json).toContain("-# Comando executado por: 2nqx");
		expect(json).toContain("Mais informações.");
	});

	it("works with no icon and no banner, and keeps sub-screens in the container", () => {
		const guild = guildFixture({ iconURL: () => null, bannerURL: () => null });
		const card = serverInfoScreenCard(ctx(guild), "permissions");
		expect(card.flags).toBe(MessageFlags.IsComponentsV2);
		const json = JSON.stringify(card.components[0]!.toJSON());
		expect(json).toContain("Permissões de @everyone");
		expect(json).toContain("Nenhuma permissão.");
		expect(json).toContain("Mais informações.");
	});
});
