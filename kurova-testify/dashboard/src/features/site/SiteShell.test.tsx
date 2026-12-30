import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { SiteShell } from "@/features/site/SiteShell";
import { i18next } from "@/i18n";
import { me } from "@/test/fixtures/session";
import { siteInfo } from "@/test/fixtures/site";
import { renderWithProviders } from "@/test/renderWithProviders";
import { server } from "@/test/setup";

// Reduced motion holds the landing page's composer on its finished line, so nothing keeps typing under the test.
beforeEach(() => {
	document.documentElement.setAttribute("data-motion", "reduced");
});

afterEach(async () => {
	document.documentElement.removeAttribute("data-motion");
	localStorage.removeItem("testify:locale");
	await i18next.changeLanguage("en");
});

async function pickLanguage(user: ReturnType<typeof userEvent.setup>, name: RegExp): Promise<void> {
	await user.click(await screen.findByRole("button", { name: /language|idioma|sprache|言語/i }));
	await user.click(await screen.findByRole("option", { name }));
}

describe("the site's header", () => {
	/** A reader of the docs chooses a language too, and it is kept through sign-in. */
	it("changes the language from the site, and keeps it where the dashboard reads it", async () => {
		const user = userEvent.setup();
		renderWithProviders(<SiteShell />, { path: "/docs" });

		await pickLanguage(user, /Deutsch/);

		// Once in the header and once in the footer, both now in German.
		expect(await screen.findAllByRole("link", { name: "Doku" })).toHaveLength(2);
		expect(screen.queryByRole("link", { name: /quellcode|source code|github/i })).toBeNull();
		expect(localStorage.getItem("testify:locale")).toBe("de");
	});

	/** On a home page the address names the language, so picking another goes to that language's home. */
	it("goes to the chosen language's home from a home page, and back to the root for Portuguese", async () => {
		const user = userEvent.setup();
		const shell = renderWithProviders(<SiteShell />, { path: "/:home?", route: "/" });

		await pickLanguage(user, /日本語/);
		expect(shell.pathname()).toBe("/ja");

		await pickLanguage(user, /English/);
		expect(shell.pathname()).toBe("/en");

		await pickLanguage(user, /Português/);
		expect(shell.pathname()).toBe("/");
	});

	it("links the bot's name to the home page in the language being read", async () => {
		await i18next.changeLanguage("nl");
		renderWithProviders(<SiteShell />, { path: "/docs" });

		expect(await screen.findByRole("link", { name: /startpagina/ })).toHaveAttribute("href", "/nl");
	});

	/** Theme and language belong to the reader, so the website reaches them without an account. */
	it("asks who is signed in beside the site read, with the wait labelled", async () => {
		let meAsked = false;
		server.use(
			http.get("/api/site", async () => {
				await new Promise((resolve) => setTimeout(resolve, 300));
				return HttpResponse.json(siteInfo);
			}),
			http.get("/api/auth/me", () => {
				meAsked = true;
				return HttpResponse.json(me);
			}),
		);
		renderWithProviders(<SiteShell />, { path: "/docs" });

		expect(await screen.findByText("Loading…")).toBeInTheDocument();
		await waitFor(() => {
			expect(meAsked).toBe(true);
		});
		expect(await screen.findByRole("link", { name: /open your servers/i })).toBeInTheDocument();
	});

	it("links the appearance settings from the header and the footer", async () => {
		renderWithProviders(<SiteShell />);

		const links = await screen.findAllByRole("link", { name: "Appearance" });
		expect(links.map((link) => link.getAttribute("href"))).toEqual(["/appearance", "/appearance"]);
	});
});
