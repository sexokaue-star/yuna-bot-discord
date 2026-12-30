import { Hono } from "hono";
import { type ApiBindings } from "@api/context";

/**
 * Discord webhook events, forwarded raw to the Shardlens collector in this process, which checks the
 * Ed25519 signature over the untouched body. Registered before the session and CSRF checks: Discord
 * carries neither, and the signature is the authentication.
 */
export const discordEvents = new Hono<ApiBindings>().post("/", async (context) => {
	const collector = context.get("client").lensTarget.inBot;
	if (collector === null) return context.json({ error: "webhook_events_not_configured" }, 404);

	const headers = new Headers({ "content-type": context.req.header("content-type") ?? "application/json" });
	for (const name of ["x-signature-ed25519", "x-signature-timestamp"]) {
		const value = context.req.header(name);
		if (value !== undefined) headers.set(name, value);
	}
	const answer = await collector.send("http://localhost/v1/discord/events", {
		method: "POST",
		headers,
		body: await context.req.arrayBuffer(),
	});
	return new Response(answer.status === 204 ? null : await answer.arrayBuffer(), {
		status: answer.status,
		headers: { "content-type": answer.headers.get("content-type") ?? "application/json" },
	});
});
