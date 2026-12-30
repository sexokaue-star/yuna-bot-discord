import { nameHomeScreen, rememberBotName, rememberedBotName } from "@/lib/brand";

afterEach(() => {
	document.head.querySelectorAll("meta[name]").forEach((meta) => {
		meta.remove();
	});
});

function content(name: string): string | null {
	return document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content ?? null;
}

describe("nameHomeScreen", () => {
	/** Without it a phone offers "Owner console · …" as the shortcut's name, and draws its first letter as the icon. */
	it("names the home-screen shortcut after the bot", () => {
		nameHomeScreen("Nova");

		expect(content("apple-mobile-web-app-title")).toBe("Nova");
		expect(content("application-name")).toBe("Nova");
	});
});

describe("rememberedBotName", () => {
	/** A blank name is nothing remembered, so the sign-in screen shows its placeholder rather than an empty heading. */
	it("treats a blank name as none", () => {
		rememberBotName("   ");
		expect(rememberedBotName()).toBeNull();

		rememberBotName("Nova");
		expect(rememberedBotName()).toBe("Nova");
		localStorage.clear();
	});
});
