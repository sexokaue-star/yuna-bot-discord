import { type Env } from "@config/env";
import { INSTANCE_DEFAULTS, useInstance } from "@config/instance";
import { partnerButton, partnerLink, partnerNote } from "@lib/bot/projectLinks.util";

const PARTNER = { name: "Blip Host", url: "https://bliphost.com/r/abc" };

function envWith(overrides: Partial<Env>): Env {
	return { DASHBOARD_ENABLED: true, SITE_ENABLED: true, ...overrides } as Env;
}

afterEach(() => {
	useInstance(INSTANCE_DEFAULTS);
});

describe("the bot's hosting partner link", () => {
	it("is never offered, even when the config names a hosting partner", () => {
		useInstance({ ...INSTANCE_DEFAULTS, hostingPartner: PARTNER });

		expect(partnerLink(envWith({ DASHBOARD_BASE_URL: "https://kurova.example" }), "info")).toBeNull();
		expect(partnerLink(envWith({}), "help")).toBeNull();
	});

	it("is a link button with the affiliate note beside it, the host's name shown as text", () => {
		const link = { name: "[Free](https://evil.example)", url: "https://testify.example/go/partner?from=info" };

		expect(partnerButton(link).toJSON()).toMatchObject({ label: "Hospede sua própria cópia", url: link.url });
		expect(partnerNote(link)).toContain("link de afiliado para \\[Free](https://evil.example)");
	});
});
