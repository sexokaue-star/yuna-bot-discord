import commandList from "@repo/docs/commands.md?raw";
import commandListPt from "@repo/docs/commands.pt.md?raw";
import { switchedOff } from "@testify/shared";
import { commandTotal, withoutSwitchedOff } from "@/features/docs/commandList.utils";

const badge = (markdown: string, label: string): number =>
	Number(new RegExp(`!\\[${label}: (\\d+)\\]`).exec(markdown)?.[1] ?? Number.NaN);

describe("the command list with features switched off", () => {
	it("is the generated file itself while every feature is on", () => {
		expect(withoutSwitchedOff(commandList, switchedOff([]).off)).toBe(commandList);
	});

	/** The page is read on a bot without the casino, so it must not list `/casino` or count it. */
	it("drops a switched-off category whole, with its summary line, and lowers the counts", () => {
		const trimmed = withoutSwitchedOff(commandList, switchedOff(["casino"]).off);

		expect(trimmed).not.toContain(" Casino");
		expect(trimmed).not.toContain("`/casino`");
		expect(badge(trimmed, "commands")).toBe(badge(commandList, "commands") - 1);
		expect(trimmed).toContain(" Economy");
	});

	it("keeps a shared command with only the subcommands still on, and drops a right-click action that is off", () => {
		const trimmed = withoutSwitchedOff(commandList, switchedOff(["economy", "modmail"]).off);
		const leaderboard = trimmed.split("\n").find((line) => line.startsWith("| `/leaderboard`")) ?? "";

		expect(leaderboard).toContain("`levels`");
		expect(leaderboard).not.toContain("`economy`");
		expect(trimmed).not.toContain("**Report message**");
		expect(trimmed).toContain("**Warn**");
		expect(trimmed).not.toContain("`/balance`");
		expect(badge(trimmed, "subcommands")).toBeLessThan(badge(commandList, "subcommands"));
	});
});

/** The landing page's "See all" link counts the commands a reader could actually run on this copy. */
describe("commandTotal", () => {
	it("reads the list's command count, lowered with what is switched off", () => {
		const all = commandTotal(commandList);

		expect(all).toBe(badge(commandList, "commands"));
		expect(commandTotal(withoutSwitchedOff(commandList, switchedOff(["casino"]).off))).toBe((all ?? 0) - 1);
	});

	it("trims the Portuguese list by its Portuguese names and counts it", () => {
		const trimmed = withoutSwitchedOff(commandListPt, switchedOff(["casino"]).off);

		expect(trimmed).not.toContain(" Cassino");
		expect(trimmed).not.toContain("`/cassino`");
		expect(commandTotal(commandListPt)).toBe(commandTotal(commandList));
		expect(commandTotal(trimmed)).toBe((commandTotal(commandListPt) ?? 0) - 1);
	});

	it("is null for a list with no count to read", () => {
		expect(commandTotal("# Commands")).toBeNull();
	});
});
