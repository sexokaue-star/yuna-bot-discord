import { BotSettingsConfig } from "@database/models/botSettings.schema";
import {
	getActivitySettings,
	getBotSettings,
	saveActivitySettings,
} from "@database/repositories/botSettingsRepository";

jest.mock("@database/models/botSettings.schema", () => ({
	BotSettingsConfig: { findOne: jest.fn(), updateOne: jest.fn() },
}));

const findOne = jest.mocked(BotSettingsConfig.findOne);
const updateOne = jest.mocked(BotSettingsConfig.updateOne);

function answers(record: unknown): void {
	const exec = { exec: () => Promise.resolve(record) };
	findOne.mockReturnValue({ select: () => ({ lean: () => exec }) } as never);
}

beforeEach(() => {
	jest.clearAllMocks();
	updateOne.mockReturnValue({ exec: () => Promise.resolve(null) } as never);
});

describe("botSettingsRepository", () => {
	/** Read on every recorded action, so it must not become a database round trip per action. */
	it("reads the row once and answers from memory after that", async () => {
		await saveActivitySettings({ commands: false }, "100000000000000001");
		answers({ activity: { commands: false } });

		expect(await getBotSettings()).toEqual({ activity: { commands: false } });
		expect(await getBotSettings()).toEqual({ activity: { commands: false } });
		expect(findOne).toHaveBeenCalledTimes(1);
	});

	/** Otherwise the owner's switch would take five minutes to reach the audit trail. */
	it("forgets what it read as soon as the owner changes it", async () => {
		answers({ activity: { commands: true } });
		await getBotSettings();

		await saveActivitySettings({ commands: false }, "100000000000000001");
		answers({ activity: { commands: false } });

		expect(await getBotSettings()).toEqual({ activity: { commands: false } });
		expect(updateOne).toHaveBeenCalledWith(
			{ scope: "GLOBAL" },
			{ $set: { "activity.commands": false, updatedBy: "100000000000000001" } },
			expect.objectContaining({ upsert: true }),
		);
	});

	/** A row written before a switch existed leaves it absent, and its default is read in this one place. */
	it("reads a switch the row never stored as its default", async () => {
		await saveActivitySettings({ dashboard: false }, "100000000000000001");
		answers({ activity: { dashboard: false } });

		expect(await getActivitySettings()).toEqual({
			commands: true,
			components: true,
			dashboard: false,
			directMessages: true,
		});
	});
});
