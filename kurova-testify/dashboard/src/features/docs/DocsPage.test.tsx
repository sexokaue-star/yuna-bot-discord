import { screen } from "@testing-library/react";
import { DOC_PAGES } from "@/features/docs/docs.pages";
import { DocsPage } from "@/features/docs/DocsPage";
import { expectNoViolations } from "@/test/axe";
import { renderWithProviders } from "@/test/renderWithProviders";

function open(route: string): ReturnType<typeof renderWithProviders> {
	const path = route.startsWith("/docs/guides/")
		? "/docs/guides/:articleId"
		: route === "/docs"
			? "/docs"
			: "/docs/:slug";
	return renderWithProviders(<DocsPage />, { path, route });
}

describe("the docs", () => {
	it("lists every page on the index, each linking to its own address", async () => {
		open("/docs");

		const main = await screen.findByRole("heading", { level: 1, name: "Docs" });
		const links = (main.closest("div")?.parentElement ?? document.body).querySelectorAll("a[href^='/docs/']");
		expect(new Set([...links].map((link) => link.getAttribute("href")))).toEqual(
			new Set(DOC_PAGES.map((page) => `/docs/${page.slug}`)),
		);
	});

	it("shows a page, naming the file it was read from without linking to any source", async () => {
		open("/docs/features");

		expect(await screen.findByRole("heading", { level: 1, name: "Features" })).toBeInTheDocument();
		expect(await screen.findByText("docs/features.md")).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: /github|source code/i })).toBeNull();
	});

	it("shows the help articles signed out, and opens one", async () => {
		open("/docs/guides/levelling");

		expect(await screen.findByRole("heading", { name: "Article levelling" })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /all guides/i })).toHaveAttribute("href", "/docs/guides");
	});

	/** The server titles each guide by itself, and the page used to retitle every one of them "Guides" once it ran. */
	it("titles a guide by the guide, as the server does", async () => {
		open("/docs/guides/levelling");

		await screen.findByRole("heading", { level: 1, name: "Article levelling" });
		expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
		expect(document.title).toMatch(/^Article levelling · Discord bot docs · /);
	});

	/** The page had no level-one heading at all, so a screen reader's heading list began at the nav's groups. */
	it("says so for a page that does not exist, as the page's heading", async () => {
		open("/docs/nothing-here");

		expect(await screen.findByRole("heading", { level: 1, name: /there is no such page/i })).toBeInTheDocument();
	});

	it("passes axe", async () => {
		const { container } = open("/docs/faq");

		await screen.findByRole("heading", { level: 1, name: "FAQ" });
		await screen.findAllByRole("heading", { level: 2 });
		await expectNoViolations(container);
	});
});
