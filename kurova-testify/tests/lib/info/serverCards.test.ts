import { type Guild } from "discord.js";
import { serverInfoCard } from "@lib/info/serverCards.util";

describe("serverinfo Zany layout", () => {
	it("matches the screenshot layout in a black embed, ID line, Posse/Membros/Impulsos inline, Criado em, menu", () => {
		const guild = {
			id: "1524237066655760435",
			name: "Kurova Suporte",
			ownerId: "847486328383471647",
			memberCount: 14,
			premiumSubscriptionCount: 1,
			premiumTier: 0,
			createdAt: new Date("2026-07-07T23:13:00-03:00"),
			iconURL: () => "https://cdn.discord/icon.png",
			bannerURL: () => null,
		} as unknown as Guild;
		const card = serverInfoCard({
			guild,
			ownerName: "2nqx",
			viewerId: "847486328383471647",
			viewerName: "2nqx",
			viewerAvatar: "https://cdn.discord/avatar.png",
		});
		const data = card.embeds[0]!.toJSON();
		expect(data.color).toBe(0);
		expect(card.content).toBe("");
		expect(data.author?.name).toBe("Kurova Suporte");
		expect(data.description).toContain("**ID:** `1524237066655760435`");
		expect(data.fields?.map((field) => field.name.replace(/<:[^>]+> /, ""))).toEqual([
			"Posse",
			"Membros",
			"Impulsos",
			"Criado em",
		]);
		expect(data.fields?.slice(0, 3).map((field) => field.inline)).toEqual([true, true, true]);
		expect(data.fields?.[0]?.value).toContain("2nqx\n(847486328383471647)");
		expect(data.fields?.[1]?.value).toContain("14");
		expect(data.fields?.[2]?.value).toContain("1 (Nível 0)");
		expect(data.fields?.[3]?.value).toMatch(/^07 de julho de 2026, às 23:13 \(/);
		expect(data.thumbnail?.url).toBe("https://cdn.discord/icon.png");
		expect(data.footer?.text).toBe("Comando executado por: 2nqx");
		expect(card.components).toHaveLength(1);
		expect(JSON.stringify(card.components)).toContain("Mais informações.");
	});
});
