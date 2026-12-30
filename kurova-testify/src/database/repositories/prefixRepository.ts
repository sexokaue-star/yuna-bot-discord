import { instanceConfig } from "@config/instance";
import { GuildPrefix, type PrefixSettings } from "@database/models/prefix.schema";
import { UPSERT } from "@database/query.util";
import { ReadCache } from "@database/readCache.util";

interface PrefixConfig {
	prefix: string;
	isEnabled: boolean;
}

/** A prefix saved while `t?` was the default reads back as the current default; any other choice is kept. */
function prefixOf(record: PrefixSettings | null): string {
	const fallback = instanceConfig().defaultPrefix;
	return record?.prefix === undefined || record.prefix === "t?" ? fallback : record.prefix;
}

/** Read on every message, so cached; a write forgets rather than sets, as two saves can answer out of order. */
const cache = new ReadCache<PrefixConfig>();

export async function getPrefixConfig(guildId: string): Promise<PrefixConfig> {
	return cache.read(guildId, async () => {
		const record = await GuildPrefix.findOne({ guildId }).lean<PrefixSettings>().exec();

		return {
			prefix: prefixOf(record),
			// A server that has never touched the setting gets prefix commands on.
			isEnabled: record?.isEnabled ?? true,
		};
	});
}

export async function getPrefix(guildId: string): Promise<string> {
	return (await getPrefixConfig(guildId)).prefix;
}

/** The default is stored as nothing, so a server that is on it moves when the host changes it. */
export async function setPrefix(guildId: string, prefix: string): Promise<string> {
	const update = prefix === instanceConfig().defaultPrefix ? { $unset: { prefix: 1 } } : { $set: { prefix } };
	try {
		await GuildPrefix.findOneAndUpdate({ guildId }, update, UPSERT).lean<PrefixSettings>().exec();
	} finally {
		cache.forget(guildId);
	}
	return prefix;
}

export async function setPrefixEnabled(guildId: string, isEnabled: boolean): Promise<PrefixConfig> {
	try {
		const record = await GuildPrefix.findOneAndUpdate({ guildId }, { $set: { isEnabled } }, UPSERT)
			.lean<PrefixSettings>()
			.exec();
		return { prefix: prefixOf(record), isEnabled };
	} finally {
		cache.forget(guildId);
	}
}

export function clearPrefixCache(): void {
	cache.clear();
}

export async function purgePrefix(guildId: string): Promise<void> {
	await GuildPrefix.deleteMany({ guildId }).exec();
	cache.forget(guildId);
}
