import { createApi } from "@api/server";
import { type Env } from "@config/env";
import { type TestifyClient } from "@core/client";
import { createMockClient } from "@tests/helpers/mocks";

jest.mock("@database/connection", () => ({ databaseConnected: jest.fn(() => true) }));

function apiFor(client: TestifyClient) {
	return createApi(client, { DASHBOARD_PORT: 3_000, DASHBOARD_BIND: "127.0.0.1" } as Env);
}

describe("Discord webhook events", () => {
	/** Discord carries no session or CSRF token; the collector checks the signature over the raw body. */
	it("forwards the untouched body and signature headers to the collector in this process", async () => {
		const send = jest.fn(() => Promise.resolve(new Response(null, { status: 204 })));
		const client = createMockClient({
			lensTarget: {
				url: "http://127.0.0.1:8080",
				ingestKey: undefined,
				readKey: "read",
				activityKey: "activity",
				inBot: { send, close: () => Promise.resolve() },
			},
		});
		const body = JSON.stringify({ version: 1, application_id: "123", type: 0 });

		const response = await apiFor(client).request("/api/discord/events", {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"x-signature-ed25519": "signature",
				"x-signature-timestamp": "1234567890",
			},
			body,
		});

		expect(response.status).toBe(204);
		expect(send).toHaveBeenCalledTimes(1);
		const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe("http://localhost/v1/discord/events");
		expect(new Headers(init.headers).get("x-signature-ed25519")).toBe("signature");
		expect(new Headers(init.headers).get("x-signature-timestamp")).toBe("1234567890");
		expect(Buffer.from(init.body as ArrayBuffer).toString("utf8")).toBe(body);
	});

	it("answers 404 while no collector runs in this process", async () => {
		const response = await apiFor(createMockClient()).request("/api/discord/events", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: "{}",
		});
		expect(response.status).toBe(404);
	});
});
