import errorTriage from "@buttons/errorTriage";
import { triageRow } from "@lib/bot/errorTriage.util";
import { container, containerMessage, text } from "@lib/discord/containers.util";
import { textOf } from "@tests/helpers/containers";

/** The error post is a container now, so marking it must read its words back rather than look for an embed. */
describe("the error triage buttons", () => {
	it("re-marks a container post, keeping its words and replacing the old mark", async () => {
		const posted = containerMessage(
			container({
				parts: [
					text("## ❌ Button failed · ticket\n\n**Error:** boom"),
					text("-# Marked as pending by sam"),
					triageRow("pending"),
				],
			}),
		);
		const interaction = {
			isButton: () => true,
			user: { username: "kate" },
			message: { embeds: [], components: posted.components },
			update: jest.fn(() => Promise.resolve()),
		};

		await errorTriage.run(interaction as never, { client: {} as never, action: "solved", args: [] });

		const [sent] = interaction.update.mock.calls[0] as unknown as [Parameters<typeof textOf>[0]];
		expect(textOf(sent)).toContain("Button failed · ticket");
		expect(textOf(sent)).toContain("Marcado como resolvido por kate");
		expect(textOf(sent)).not.toContain("Marked as pending");
		expect(textOf(sent)).not.toContain("pendente");
		expect(JSON.stringify(sent)).not.toContain('"accent_color"');
	});
});
