/** Configuration lives on the website; these names stay as prefix shortcuts to the right screen. */
export const PANEL_ONLY_COMMANDS: Record<string, string> = {
	"anti-link": "/settings",
	"audit-logging": "/audit-log",
	"auto-responder": "/auto-responders",
	"auto-role": "/settings",
	automod: "/automod",
	"bot-stats-channel": "/bot-stats",
	counting: "/settings",
	honeypot: "/honeypot",
	levelling: "/levelling",
	prefix: "/settings",
	"raid-protection": "/raid-protection",
	"role-menu": "/role-menus",
	schedule: "/scheduled-messages",
	starboard: "/starboard",
	"sticky-message": "/sticky",
	"temp-voice": "/temp-voice",
	ticket: "/tickets",
	verify: "/settings",
	"voice-stats": "/settings",
	welcome: "/welcome",
};

/** The settings subcommand of a command that otherwise stays in Discord. */
export const PANEL_ONLY_SUBCOMMANDS: Record<string, Record<string, string>> = {
	birthday: { settings: "/birthdays" },
	case: { log: "/cases" },
	idea: { settings: "/ideas" },
	invites: { settings: "/invites" },
	modmail: { settings: "/modmail" },
};
