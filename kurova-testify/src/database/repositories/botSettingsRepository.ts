import { BotSettingsConfig, type BotSettingsRecord } from "@database/models/botSettings.schema";
import { ReadCache } from "@database/readCache.util";
import { ACTIVITY_DEFAULTS, type ActivitySettings, type ActivitySettingsPatch } from "@testify/shared";

/** The owner's bot-wide settings, cached like a server's prefix and cleared on each write. */

const SCOPE = "GLOBAL";

export type StoredBotSettings = Pick<BotSettingsRecord, "activity"> | null;

const cache = new ReadCache<StoredBotSettings>();

export async function getBotSettings(): Promise<StoredBotSettings> {
	return cache.read(SCOPE, () =>
		BotSettingsConfig.findOne({ scope: SCOPE }).select("activity").lean<Pick<BotSettingsRecord, "activity">>().exec(),
	);
}

/** What the audit trail records, with a switch the row has never stored read as its default, in this one place. */
export async function getActivitySettings(): Promise<ActivitySettings> {
	return { ...ACTIVITY_DEFAULTS, ...(await getBotSettings())?.activity };
}

export async function saveActivitySettings(changes: ActivitySettingsPatch, updatedBy: string): Promise<void> {
	const set = Object.fromEntries(Object.entries(changes).map(([key, value]) => [`activity.${key}`, value]));
	try {
		await BotSettingsConfig.updateOne(
			{ scope: SCOPE },
			{ $set: { ...set, updatedBy } },
			{ upsert: true, setDefaultsOnInsert: true },
		).exec();
	} finally {
		cache.forget(SCOPE);
	}
}
