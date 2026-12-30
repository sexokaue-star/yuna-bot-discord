import { model, Schema } from "mongoose";
import { DEFAULT_TUNING } from "@testify/shared";

/** How one server's XP differs from the bot's own numbers. */
export interface TuningRecord {
	guildId: string;
	xpRate: number;
	xpCooldownSeconds: number;
	updatedBy: string | null;
	createdAt: Date;
	updatedAt: Date;
}

const tuningSchema = new Schema<TuningRecord>(
	{
		guildId: { type: String, required: true, unique: true },
		xpRate: { type: Number, default: DEFAULT_TUNING.xpRate },
		xpCooldownSeconds: { type: Number, default: DEFAULT_TUNING.xpCooldownSeconds },
		updatedBy: { type: String, default: null },
	},
	{ timestamps: true },
);

export const TuningConfig = model<TuningRecord>("servertuning", tuningSchema);
