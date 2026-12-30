import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MembersPage } from "@/features/members/MembersPage";
import { expectNoViolations } from "@/test/axe";
import { levelsBoard } from "@/test/fixtures/community";
import { renderWithProviders } from "@/test/renderWithProviders";
import { server } from "@/test/setup";

const GUILD = "900000000000000001";

function renderPage(route = `/guilds/${GUILD}/members?tab=boards`): ReturnType<typeof renderWithProviders> {
	return renderWithProviders(<MembersPage />, { route, path: "/guilds/:guildId/members" });
}

function serve(page: Partial<typeof levelsBoard>): void {
	server.use(
		http.get(`/api/guilds/${GUILD}/members/leaderboard`, () => HttpResponse.json({ ...levelsBoard, ...page })),
	);
}

describe("the members page", () => {
	/** A leaderboard is tabular data; a list of divs cannot be navigated by a screen reader's table commands. */
	it("renders the board as a real table with a caption", async () => {
		renderPage();

		const table = await screen.findByRole("table");
		expect(within(table).getByRole("columnheader", { name: "Level" })).toBeInTheDocument();
		expect(within(table).getByRole("columnheader", { name: "XP" })).toBeInTheDocument();
		expect(table.querySelector("caption")?.textContent).toContain("Top levels");
	});

	it("keeps the figure the board is named after at every width", async () => {
		renderPage();

		const table = await screen.findByRole("table");
		expect(table).toHaveClass("table-fixed");
		expect(within(table).getByRole("columnheader", { name: "Level" })).not.toHaveClass("hidden");
		expect(within(table).getByRole("columnheader", { name: "XP" })).toHaveClass("hidden", "sm:table-cell");
	});

	/** A level outlives the membership, so the row stays and has to say why the name is a placeholder. */
	it("marks somebody who has left the server", async () => {
		renderPage();

		const row = await screen.findByRole("rowheader", { name: /Left the server/ });
		expect(within(row).getByText("Left")).toBeInTheDocument();
	});

	/** Every other figure on the board is grouped, and a rank runs into the thousands. */
	it("groups a rank as it groups the figures beside it", async () => {
		serve({ rows: levelsBoard.rows.map((row, index) => (index === 0 ? { ...row, rank: 1234 } : row)) });
		renderPage();

		const table = await screen.findByRole("table");
		expect(within(table).getByRole("cell", { name: "1,234" })).toBeInTheDocument();
	});

	it("has no accessibility violations", async () => {
		const { container } = renderPage();
		await screen.findByRole("table");

		await expectNoViolations(container);
	});
});
