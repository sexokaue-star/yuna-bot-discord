import { type BoardPage } from "@testify/shared";
import {
	boardFrom,
	boardsOn,
	columnsFor,
	emptyMessage,
	jumpTarget,
	opensMember,
	summarise,
} from "@/features/members/members.utils";
import { t } from "@/test/english";

function page(overrides: Partial<BoardPage> = {}): BoardPage {
	return {
		board: "levels",
		page: 1,
		pages: 2,
		total: 30,
		rows: [],
		you: null,
		...overrides,
	};
}

describe("boardFrom", () => {
	/** `?board=` is user input, and an unknown value has to land somewhere rather than render nothing. */
	it("falls back to levels for nothing, an empty value and an unknown board", () => {
		expect([null, "", "warnings"].map((value) => boardFrom(value))).toEqual(["levels", "levels", "levels"]);
	});
});

/** A link to the levels board on a bot without levelling would draw a board its route refuses. */
it("offers only the boards whose feature is on, and falls back to one of those", () => {
	expect(boardsOn(new Set())).toEqual(["levels"]);
	expect(boardFrom("levels", boardsOn(new Set()))).toBe("levels");
	expect(boardsOn(new Set(["levelling"]))).toEqual([]);
});

describe("columnsFor", () => {
	it("leads with the level the board is ranked by", () => {
		expect(t(columnsFor(page()).primary)).toBe("Level");
		expect(t(columnsFor(page()).secondary)).toBe("XP");
		expect(t(columnsFor(page()).heading)).toBe("Top levels");
	});
});

describe("opensMember", () => {
	it("opens only this server's members", () => {
		expect(opensMember(page(), { inGuild: true })).toBe(true);
		expect(opensMember(page(), { inGuild: false })).toBe(false);
	});
});

describe("jumpTarget", () => {
	/** A button that navigates to the page already showing is a button that appears to do nothing. */
	it("offers nothing when the viewer is on this page", () => {
		expect(jumpTarget(page({ page: 2, you: { rank: 30, page: 2 } }))).toBeNull();
	});
});

describe("summarise", () => {
	it("explains an empty board rather than saying zero", () => {
		expect(summarise(page({ total: 0 }), t)).toBe(emptyMessage("levels", t));
	});
});
