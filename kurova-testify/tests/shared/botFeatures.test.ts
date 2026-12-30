import { BOT_FEATURES, overviewIsOff, pathUnder, routeIsOff, screenIsOff, switchedOff } from "@testify/shared";

describe("switching features off", () => {
	it("takes every feature that needs one along with it, and says why", () => {
		const { off, pulled } = switchedOff(["tickets"]);

		expect([...off].sort()).toEqual(["tickets"]);
		expect(pulled).toEqual([]);
		expect(switchedOff([]).off.size).toBe(0);
	});

	it("matches a path under a pattern by whole segments, with a :name matching any one", () => {
		const cases = [
			["/guilds/:guildId/tickets", "/guilds/123/tickets", true],
			["/guilds/:guildId/tickets", "/guilds/123/tickets/settings", true],
			["/guilds/:guildId/tickets", "/guilds//123/tickets/", true],
			["/guilds/:guildId/tickets", "/guilds/123/ticketsal", false],
			["/guilds/:guildId/tickets", "/guilds/123", false],
			["/appeals", "/appeals/400000000000000004", true],
		] as const;

		expect(cases.filter(([pattern, path, under]) => pathUnder(pattern, path) !== under)).toEqual([]);
	});

	it("names the off feature a route, a screen or an overview row belongs to, and only an off one", () => {
		const off = switchedOff(["giveaways", "tickets"]).off;

		expect(routeIsOff(off, "/guilds/1/giveaways")).toBe("giveaways");
		expect(routeIsOff(off, "/guilds/1/welcome")).toBeNull();
		expect(screenIsOff(off, "/guilds/1/tickets")).toBe("tickets");
		expect(screenIsOff(switchedOff([]).off, "/guilds/1/tickets")).toBeNull();
		expect(overviewIsOff(off, "tickets")).toBe(true);
		expect(overviewIsOff(off, "levelling")).toBe(false);
	});

	it("never has a feature need itself, which would switch it off for good", () => {
		const selfish = Object.entries(BOT_FEATURES).filter(([key, parts]) =>
			(parts.requires ?? []).some((need) => need === key),
		);

		expect(selfish).toEqual([]);
	});
});
