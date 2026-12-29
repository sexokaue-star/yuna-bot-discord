import { screen } from "@testing-library/react";
import { MarkedText } from "@/features/welcome/components/PostPreview";
import { renderWithProviders } from "@/test/renderWithProviders";

describe("MarkedText", () => {
	/** The bot's own kv_* emojis draw as pictures on the site, not as raw Discord code. */
	it("renders a custom emoji as an image", () => {
		renderWithProviders(<MarkedText text="Oi <:kv_ajuda:1587535496882421833> !" />);

		const emoji = screen.getByRole("img", { name: ":kv_ajuda:" });
		expect(emoji).toHaveAttribute("src", "https://cdn.discordapp.com/emojis/1587535496882421833.webp?size=44");
		expect(screen.queryByText(/<:kv_ajuda/)).toBeNull();
	});
});
