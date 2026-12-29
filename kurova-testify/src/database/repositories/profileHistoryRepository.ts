import {
	ProfileHistory,
	type ProfileHistoryRecord,
	TrackerOptOut,
	type TrackerKind,
} from "@database/models/profileHistory.schema";

export async function trackerOptedOut(userId: string): Promise<boolean> {
	return (await TrackerOptOut.exists({ userId }).exec()) !== null;
}

export async function setTrackerOptOut(userId: string, optedOut: boolean): Promise<void> {
	if (optedOut) {
		await TrackerOptOut.updateOne({ userId }, { $setOnInsert: { userId, at: new Date() } }, { upsert: true }).exec();
		await ProfileHistory.deleteMany({ userId }).exec();
		return;
	}
	await TrackerOptOut.deleteOne({ userId }).exec();
}

export async function eraseProfileHistory(userId: string): Promise<void> {
	await Promise.all([
		ProfileHistory.deleteMany({ userId }).exec(),
		ProfileHistory.deleteMany({ viewerId: userId }).exec(),
	]);
}

interface TrackInput {
	userId: string;
	guildId?: string | null;
	kind: TrackerKind;
	value: string;
	viewerId?: string | null;
	at?: Date;
	/** Views and activity always append; profile facts only append when changed. */
	always?: boolean;
}

export async function trackProfile(input: TrackInput): Promise<void> {
	if (input.value === "" || (await trackerOptedOut(input.userId))) return;
	const guildId = input.guildId ?? null;
	if (input.always !== true) {
		const latest = await ProfileHistory.findOne({ userId: input.userId, guildId, kind: input.kind })
			.sort({ at: -1 })
			.lean<ProfileHistoryRecord>()
			.exec();
		if (latest?.value === input.value) return;
	}
	await ProfileHistory.create({
		userId: input.userId,
		guildId,
		kind: input.kind,
		value: input.value.slice(0, 512),
		viewerId: input.viewerId ?? null,
		at: input.at ?? new Date(),
	});
}

export async function readProfileHistory(userId: string, limit = 200): Promise<ProfileHistoryRecord[]> {
	return ProfileHistory.find({ userId }).sort({ at: -1 }).limit(limit).lean<ProfileHistoryRecord[]>().exec();
}
