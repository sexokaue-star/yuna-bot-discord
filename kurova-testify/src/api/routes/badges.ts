import { DiscordAPIError, RESTJSONErrorCodes } from "discord.js";
import { Hono } from "hono";
import { type ApiBindings } from "@api/context";
import { ApiProblem, badRequest, notFound } from "@api/errors";
import { databaseConnected } from "@database/connection";
import { readProfileHistory } from "@database/repositories/profileHistoryRepository";
import { badgeCatalogue, fetchUserBadges } from "@lib/info";

/**
 * Public Discord badges API.
 *
 * `GET /api/badges` is the catalogue and the manual; `GET /api/badges/:userId` is one person's badges,
 * by id, with no shared server needed. `?guildId=` adds that server's boost badge when Kurova is in it.
 * Everything returned is public profile information, Kurova's own labelled observation, or the Nitro
 * tier the person declared for themselves in `/userinfo`; Nitro tenure is never invented, because
 * Discord does not give the tier or the start date to bots.
 */

const SNOWFLAKE = /^\d{17,20}$/;

/** Declared tier and first observed Nitro sign from the tracker, so the API matches `/userinfo`. */
async function nitroRecord(userId: string): Promise<{ nitroTierId: string | null; nitroSeenAt: Date | null }> {
	const rows = databaseConnected() ? await readProfileHistory(userId).catch(() => []) : [];
	return {
		nitroTierId: rows.find((row) => row.kind === "nitroTier")?.value ?? null,
		nitroSeenAt: rows.filter((row) => row.kind === "nitroSeen").at(-1)?.at ?? null,
	};
}

function snowflake(value: string, what: string): string {
	if (!SNOWFLAKE.test(value)) throw badRequest(`That is not a Discord ${what} id.`);
	return value;
}

export const badges = new Hono<ApiBindings>()
	.get("/", (context) => {
		context.header("Access-Control-Allow-Origin", "*");
		return context.json({
			name: "Kurova badges API",
			description:
				"Discord badges by user id: public flags, observed Nitro and server boost tiers, with emoji markup and icon URLs.",
			usage: {
				catalogue: "GET /api/badges",
				user: "GET /api/badges/:userId",
				userInGuild: "GET /api/badges/:userId?guildId=:guildId",
				emojiText: "GET /api/badges/:userId?format=text",
				batch: 'POST /api/badges/batch {"userIds":["..."],"guildId":"..."} (up to 25 ids)',
			},
			notes: [
				"No shared server is needed for public-flag badges; the person only has to exist on Discord.",
				"A boost badge needs a server Kurova is in, because only a member record carries premiumSince.",
				"Discord does not tell bots when another user's Nitro started or its tier, so Nitro is marked observed, or declared when the person set their own tier in /userinfo; never confirmed.",
			],
			badges: badgeCatalogue(),
		});
	})
	.get("/:userId", async (context) => {
		const userId = snowflake(context.req.param("userId"), "user");
		const guildParam = context.req.query("guildId");
		const guildId = guildParam === undefined ? undefined : snowflake(guildParam, "server");
		const client = context.get("client");
		if (!client.isReady()) {
			throw new ApiProblem(503, "bot_connecting", "Kurova is still connecting to Discord. Try again in a moment.");
		}

		try {
			const result = await fetchUserBadges(client, userId, { guildId, ...(await nitroRecord(userId)) });
			context.header("Access-Control-Allow-Origin", "*");
			context.header("Cache-Control", "public, max-age=300");
			if (context.req.query("format") === "text") {
				context.header("Content-Type", "text/plain; charset=utf-8");
				return context.body(result.emojiText);
			}
			return context.json(result);
		} catch (error) {
			if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownUser) {
				throw notFound("user_not_found", "Discord has no user with that id.");
			}
			throw error;
		}
	})
	.post("/batch", async (context) => {
		const body = (await context.req.json().catch(() => null)) as { userIds?: unknown; guildId?: unknown } | null;
		if (body === null || !Array.isArray(body.userIds) || body.userIds.length === 0 || body.userIds.length > 25) {
			throw badRequest("Send { userIds: [...] } with between 1 and 25 Discord user ids.");
		}
		const userIds = [...new Set(body.userIds.map((id) => snowflake(typeof id === "string" ? id : "", "user")))];
		const guildId =
			body.guildId === undefined
				? undefined
				: snowflake(typeof body.guildId === "string" ? body.guildId : "", "server");
		const client = context.get("client");
		if (!client.isReady()) {
			throw new ApiProblem(503, "bot_connecting", "Kurova is still connecting to Discord. Try again in a moment.");
		}
		const results = await Promise.all(
			userIds.map(async (userId) => {
				try {
					return await fetchUserBadges(client, userId, { guildId, ...(await nitroRecord(userId)) });
				} catch (error) {
					if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownUser) {
						return { user: { id: userId }, badges: [], count: 0, error: "user_not_found" };
					}
					throw error;
				}
			}),
		);
		context.header("Access-Control-Allow-Origin", "*");
		return context.json({ count: results.length, results });
	});
