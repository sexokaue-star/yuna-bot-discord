import { Hono } from "hono";
import { type ApiBindings } from "@api/context";
import { instanceConfig } from "@config/instance";
import { botVersion } from "@lib/bot";
import { BOT_FEATURE_KEYS, type SiteInfo } from "@testify/shared";

export const siteRoutes = new Hono<ApiBindings>().get("/", (context) => {
	const body: SiteInfo = {
		dashboard: context.get("env").DASHBOARD_ENABLED,
		defaultPrefix: instanceConfig().defaultPrefix,
		operator: instanceConfig().operator,
		hostingPartner: instanceConfig().hostingPartner,
		version: botVersion(),
		featuresOff: BOT_FEATURE_KEYS.filter((key) => context.get("client").featuresOff.has(key)),
	};
	return context.json(body);
});
