import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { OwnerPage } from "@/features/owner/OwnerPage";
import { expectNoViolations } from "@/test/axe";
import { renderWithProviders } from "@/test/renderWithProviders";
import { server } from "@/test/setup";

function renderTab(tab: string, extra = "") {
	return renderWithProviders(<OwnerPage />, { path: "/owner", route: `/owner?tab=${tab}${extra}` });
}

describe("the control tab", () => {
	/** Shutting down ends the process this page is served by, so it is typed rather than clicked. */
	it("keeps shut down disabled until it is typed out", async () => {
		const user = userEvent.setup();
		renderTab("control");

		const button = await screen.findByRole("button", { name: /^shut down$/i });
		expect(button).toBeDisabled();

		await user.type(screen.getByLabelText(/type .* to confirm/i), "shut dow");
		expect(button).toBeDisabled();

		await user.type(screen.getByLabelText(/type .* to confirm/i), "n");
		expect(button).toBeEnabled();
	});

	/** A refused shutdown has to say so, because success and failure otherwise look identical. */
	it("says so when the shutdown is refused", async () => {
		const user = userEvent.setup();
		server.use(
			http.post("/api/control/shutdown", () =>
				HttpResponse.json({ error: { code: "forbidden", message: "The host refused that." } }, { status: 403 }),
			),
		);

		renderTab("control");
		await user.type(await screen.findByLabelText(/type .* to confirm/i), "shut down");
		await user.click(screen.getByRole("button", { name: /^shut down$/i }));

		expect(await screen.findByText("The host refused that.")).toBeInTheDocument();
		expect(screen.queryByText(/testify is stopping/i)).toBeNull();
	});

	/** Notifications have a tab of their own, so this one stays about the bot itself. */
	it("leaves notifications to their own tab", async () => {
		renderTab("control");

		await screen.findByRole("button", { name: /pause testify/i });
		expect(screen.queryByRole("button", { name: "Post a notification" })).toBeNull();
	});

	/** Shutting down takes the dashboard with it, so the screen has to say who can bring it back before the click. */
	it("says plainly that only the host can start it again", async () => {
		renderTab("control");

		expect(await screen.findByText(/only your host can start it again/i)).toBeInTheDocument();
	});

	it("says a new name is used in every server, before it is changed", async () => {
		renderTab("control");

		expect(await screen.findByText(/global name, in every server at once/i)).toBeInTheDocument();
	});

	it("shows a refusal from Discord rather than swallowing it", async () => {
		const user = userEvent.setup();
		server.use(
			http.patch("/api/control/identity", () =>
				HttpResponse.json(
					{ error: { code: "bad_request", message: "You are changing your username too fast." } },
					{ status: 400 },
				),
			),
		);

		renderTab("control");
		const field = await screen.findByLabelText("Username");
		await user.clear(field);
		await user.type(field, "Renamed");
		await user.click(screen.getByRole("button", { name: "Rename" }));

		expect(await screen.findByText(/too fast/i)).toBeInTheDocument();
	});

	it("has no automatically detectable accessibility violations", async () => {
		const { container, settled } = renderTab("control");
		await screen.findByText("Running");

		await settled();
		await expectNoViolations(container);
	});
});
