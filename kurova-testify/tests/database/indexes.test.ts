import mongoose from "mongoose";
import { createLogger } from "@core/logger";
import { buildIndexes } from "@database/indexes.util";
import { UserLevel } from "@database/models/levelling.schema";
import { addXp } from "@database/repositories/levelRepository";
import { describeWithMongo } from "@tests/helpers/mongo";

const OLD_RECORDS = [
	{ Guild: "a", User: "1" },
	{ Guild: "b", User: "2" },
];

const logger = createLogger("fatal", false);

async function firstStartOn(records: Record<string, unknown>[]): Promise<void> {
	await UserLevel.collection.dropIndexes();
	await UserLevel.collection.insertMany(records);
	Object.assign(UserLevel, { $init: undefined });
	await buildIndexes(logger);
}

describeWithMongo("buildIndexes", () => {
	let warn: jest.SpyInstance;
	beforeEach(() => {
		warn = jest.spyOn(logger, "warn");
	});

	afterEach(async () => {
		await UserLevel.collection.drop();
		await UserLevel.syncIndexes();
	});

	it("keeps one level record each beside the records the JavaScript bot left", async () => {
		await firstStartOn(OLD_RECORDS);
		await Promise.all(Array.from({ length: 20 }, () => addXp("111", "222", 5)));

		expect(await UserLevel.countDocuments({ guildId: "111", userId: "222" })).toBe(1);
		expect(warn).not.toHaveBeenCalled();
	});

	it("says which records are already kept twice", async () => {
		await firstStartOn([
			{ guildId: "111", userId: "222" },
			{ guildId: "111", userId: "222" },
		]);

		expect(warn).toHaveBeenCalledWith(
			expect.objectContaining({ collection: "userlevels" }),
			expect.stringContaining("userlevels"),
		);
	});

	it("lets the bot log in when the database cannot finish an index", async () => {
		Object.assign(UserLevel, { $init: new Promise(() => undefined) });
		await buildIndexes(logger, 10);
		Object.assign(UserLevel, { $init: undefined });

		expect(warn).toHaveBeenCalledWith(expect.stringContaining("still building"));
	});

	it("drops the retired index on the moderation cases, and keeps the one that holds a level record to one each", async () => {
		await mongoose.connection.collection("modcases").createIndex({ guildId: 1, createdAt: -1 });
		await buildIndexes(logger);

		const cases = await mongoose.connection.collection("modcases").indexInformation();
		expect(Object.keys(cases)).not.toContain("guildId_1_createdAt_-1");
		expect(Object.keys(await UserLevel.collection.indexInformation()).sort()).toEqual(
			["_id_", "guildId_1_level_-1_xp_-1__id_1", "guildId_1_userId_1"].sort(),
		);
		expect(warn).not.toHaveBeenCalled();
	});
});
