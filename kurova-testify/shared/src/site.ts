import { type BotFeature } from "./botFeatures";

/** Who runs this copy of the bot, from its `testify.config.json`, so the privacy notice can say who to ask. */
export interface InstanceOperator {
	name: string;
	contact: string;
}

/** A paid host this copy's home page links to, from its `testify.config.json`; the page labels it an affiliate link. */
export interface HostingPartner {
	name: string;
	url: string;
}

/**
 * Where a link to the hosting partner was followed from; every link goes through `PARTNER_PATH`, which counts the click
 * with this and nothing about who made it.
 */
const PARTNER_PLACEMENTS = ["home", "sidebar", "info", "help", "greeting", "mention"] as const;

export type PartnerPlacement = (typeof PARTNER_PLACEMENTS)[number];

export const PARTNER_PATH = "/go/partner";

export const isPartnerPlacement = (value: string | undefined): value is PartnerPlacement =>
	(PARTNER_PLACEMENTS as readonly string[]).includes(value ?? "");

/** The counted way to the partner, from `site` (the website's address) or from the page itself when it is "". */
export function partnerHref(placement: PartnerPlacement, site = ""): string {
	return `${site.replace(/\/+$/, "")}${PARTNER_PATH}?from=${placement}`;
}

export interface SiteInfo {
	dashboard: boolean;
	version: string;
	/** What `DISABLED_FEATURES` switched off, so the pages leave out what the bot no longer does. */
	featuresOff: BotFeature[];
	/** The prefix a server starts with, which a host may change from the built-in `t?`. */
	defaultPrefix: string;
	operator: InstanceOperator | null;
	hostingPartner: HostingPartner | null;
}

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

/** The link a contact opens: an `https` page or an email address, and nothing else, so no scheme can run script. */
export function contactHref(contact: string): string | null {
	if (/^https:\/\/[^\s<>"]+$/.test(contact)) return contact;
	if (EMAIL.test(contact)) return `mailto:${contact}`;
	return null;
}
