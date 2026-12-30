import { Hono } from "hono";
import { auditChange } from "@api/audit";
import { type ApiBindings, guildIdOf, opensArea, sessionOf } from "@api/context";
import { forbidden } from "@api/errors";
import { requireGuild } from "@api/middleware/session";
import { parseBody } from "@api/validate";
import { getTuning, saveTuning } from "@database/repositories/tuningRepository";
import { tuningPatch } from "@testify/shared";

/** A server's XP rates. */
export const guildTuning = new Hono<ApiBindings>();

guildTuning.use("*", requireGuild);

guildTuning.get("/", async (context) => context.json(await getTuning(guildIdOf(context))));

guildTuning.patch("/", async (context) => {
	const patch = await parseBody(context, tuningPatch);
	if (!opensArea(context, "levelling")) {
		throw forbidden("not_granted", "Your access to that server does not include this.");
	}
	const before = await getTuning(guildIdOf(context));

	const tuning = await saveTuning(guildIdOf(context), patch, sessionOf(context).userId);
	await auditChange(context, {
		action: "tuning.update",
		summary: "Changed the XP rates",
		before,
		after: tuning,
	});

	return context.json(tuning);
});
