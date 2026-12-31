import { model, Schema } from "mongoose";

export const TRACKER_KINDS = [
	"username",
	"displayName",
	"avatar",
	"banner",
	"nickname",
	"guildAvatar",
	"boostStart",
	"boostEnd",
	"nitroSeen",
	"nitroTier",
	"view",
	"lastMessage",
	"lastVoice",
	"serverSeen",
] as const;
export type TrackerKind = (typeof TRACKER_KINDS)[number];

/** One observed profile fact; message and voice rows hold only time and channel, never content. */
export interface ProfileHistoryRecord {
	userId: string;
	guildId: string | null;
	kind: TrackerKind;
	value: string;
	viewerId: string | null;
	at: Date;
}

const profileHistorySchema = new Schema<ProfileHistoryRecord>({
	userId: { type: String, required: true },
	guildId: { type: String, default: null },
	kind: { type: String, enum: TRACKER_KINDS, required: true },
	value: { type: String, required: true, maxlength: 512 },
	viewerId: { type: String, default: null },
	at: { type: Date, required: true },
});

profileHistorySchema.index({ userId: 1, kind: 1, at: -1 });
profileHistorySchema.index({ at: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 });

export const ProfileHistory = model<ProfileHistoryRecord>("profilehistory", profileHistorySchema);

export interface TrackerOptOutRecord {
	userId: string;
	at: Date;
}

const trackerOptOutSchema = new Schema<TrackerOptOutRecord>({
	userId: { type: String, required: true },
	at: { type: Date, required: true },
});

trackerOptOutSchema.index({ userId: 1 }, { unique: true });

export const TrackerOptOut = model<TrackerOptOutRecord>("trackeroptouts", trackerOptOutSchema);
