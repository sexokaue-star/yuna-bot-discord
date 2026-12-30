import { fireEvent, render } from "@testing-library/react";
import { BotBanner } from "@/components/brand/BotBanner";
import { BotMark } from "@/components/brand/BotMark";

describe("BotMark", () => {
	it("shows the original transparent Kurova logo", () => {
		const { container } = render(<BotMark src={undefined} name="Kurova" />);
		expect(container.querySelector("img")).toHaveAttribute("src", expect.stringMatching(/^data:image\/png;base64,/));
		expect(container.querySelector("img")).toHaveClass("bg-transparent", "object-contain");
	});
});

describe("BotBanner", () => {
	/** Most bots have no banner, so the wash is the common case. */
	it("renders a wash rather than an empty box when there is none", () => {
		const { container } = render(<BotBanner src={null} accent={null} />);

		expect(container.querySelector("img")).toBeNull();
		expect(container.firstChild).toHaveClass("bg-accent-wash");
	});

	it("uses the profile accent when Discord gives one", () => {
		const { container } = render(<BotBanner src={null} accent="#7c3aed" />);
		expect(container.firstChild).toHaveStyle({ backgroundColor: "#7c3aed" });
	});

	it("drops back to the wash if the banner fails to load", () => {
		const { container } = render(<BotBanner src="https://cdn.discordapp.com/banners/1/gone.png" accent={null} />);

		fireEvent.error(container.querySelector("img")!);

		expect(container.querySelector("img")).toBeNull();
	});
});
