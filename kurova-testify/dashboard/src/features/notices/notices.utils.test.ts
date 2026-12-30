import { type FeedNotice } from "@testify/shared";
import { acknowledgedIn } from "@/features/notices/notices.utils";
import { outageNotice } from "@/test/fixtures/bot";

const OLDER: FeedNotice = { ...outageNotice, id: "b".repeat(24), title: "Scheduled maintenance" };

describe("acknowledgedIn", () => {
	it("gives only the one pressed, and counts the reader once", () => {
		const feed = { notices: [outageNotice, OLDER, { ...OLDER, id: "c".repeat(24), acknowledged: true }], unread: 1 };

		expect(
			acknowledgedIn(feed, outageNotice.id).notices.map((notice) => [notice.ackCount, notice.acknowledged]),
		).toEqual([
			[4, true],
			[3, false],
			[3, true],
		]);
		expect(acknowledgedIn(feed, "c".repeat(24))).toEqual(feed);
		expect(acknowledgedIn(feed, outageNotice.id).unread).toBe(1);
	});
});
