import { KUROVA_ICON_PATHS, kurovaIcon } from "@lib/site/kurovaIcon.util";

describe("the Kurova icon", () => {
	it("is a transparent PNG served at every icon address", () => {
		const icon = kurovaIcon();

		// PNG signature, then IHDR: 256x256, colour type 6 (RGBA, so it carries transparency).
		expect([...icon.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
		expect(icon.readUInt32BE(16)).toBe(256);
		expect(icon.readUInt32BE(20)).toBe(256);
		expect(icon[25]).toBe(6);
		expect([...KUROVA_ICON_PATHS].sort()).toEqual([
			"/apple-touch-icon.png",
			"/favicon.png",
			"/icon-192.png",
			"/icon-512.png",
		]);
	});
});
