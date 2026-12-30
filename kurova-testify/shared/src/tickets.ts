import { z } from "zod";
import { type Problem, problem } from "./problems";
import { guildIdParam, snowflake } from "./schemas";
import { plainLine, plainText } from "./text";

const settingId = z.string().regex(/^\d{17,20}$/, "is not an ID");

export const TICKET_LIMITS = {
	maxDescription: 1_000,
	maxButtonLabel: 40,
	maxTypes: 5,
	maxTypeName: 60,
	maxTypeDescription: 100,
	maxQuestions: 3,
	maxQuestion: 45,
	maxEmoji: 64,
} as const;

export interface TicketQuestion {
	label: string;
	required: boolean;
	paragraph: boolean;
}

export interface TicketType {
	id: string;
	name: string;
	emoji: string;
	description: string;
	categoryId: string | null;
	staffRoleId: string | null;
	questions: TicketQuestion[];
}

export const ticketQuestion = z.object({
	label: plainLine(1, TICKET_LIMITS.maxQuestion),
	required: z.boolean(),
	paragraph: z.boolean(),
});

export const ticketType = z.object({
	id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/, "is not a type id"),
	name: plainLine(1, TICKET_LIMITS.maxTypeName),
	emoji: plainLine(0, TICKET_LIMITS.maxEmoji),
	description: plainLine(0, TICKET_LIMITS.maxTypeDescription),
	categoryId: settingId.nullable(),
	staffRoleId: settingId.nullable(),
	questions: z.array(ticketQuestion).max(TICKET_LIMITS.maxQuestions),
});

export function ticketTypeSlug(name: string): string {
	const slug = name
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 40)
		.replace(/-+$/g, "");
	return slug === "" ? "ticket" : slug;
}

export interface TicketSettings {
	enabled: boolean;
	panelChannelId: string | null;
	categoryId: string | null;
	transcriptChannelId: string | null;
	staffRoleId: string | null;
	description: string;
	buttonLabel: string;
	posted: boolean;
	openTickets: number;
	types: TicketType[];
	ratingEnabled: boolean;
}

export const ticketPatch = z
	.object({
		panelChannelId: settingId,
		categoryId: settingId,
		transcriptChannelId: settingId,
		staffRoleId: settingId,
		description: plainText(1, TICKET_LIMITS.maxDescription),
		buttonLabel: plainLine(1, TICKET_LIMITS.maxButtonLabel),
		/** Posting is its own decision: choosing a channel must not drop a panel into it. */
		publish: z.boolean(),
		types: z.array(ticketType).max(TICKET_LIMITS.maxTypes),
		ratingEnabled: z.boolean(),
	})
	.partial()
	.refine((patch) => Object.keys(patch).length > 0, "must change something");

export type TicketPatch = z.infer<typeof ticketPatch>;

interface TicketDestinations {
	panelChannelId: string | null;
	categoryId: string | null;
	transcriptChannelId: string | null;
	staffRoleId: string | null;
}

export function ticketMissing(draft: TicketDestinations): Problem[] {
	return [
		draft.panelChannelId === null ? problem("ticket.panelChannel") : null,
		draft.categoryId === null ? problem("ticket.category") : null,
		draft.transcriptChannelId === null ? problem("ticket.transcriptChannel") : null,
		draft.staffRoleId === null ? problem("ticket.staffRole") : null,
	].filter((missing) => missing !== null);
}

export function ticketBlocked(draft: TicketDestinations): Problem | null {
	return ticketMissing(draft)[0] ?? null;
}

export interface TicketStats {
	open: number;
	closedTotal: number;
	closed7d: number;
	closed30d: number;
	ratingCount: number;
	ratingAverage: number | null;
	ratingDistribution: number[];
	averageResolutionMinutes: number | null;
	byType: { typeId: string; typeName: string; closed: number; ratingAverage: number | null }[];
	byStaff: { userId: string; name: string; claimed: number; closed: number; ratingAverage: number | null }[];
}

export interface OpenTicket {
	channelId: string;
	/** Null once the channel has gone without the record noticing. */
	channelName: string | null;
	ticketId: string;
	ownerId: string;
	ownerName: string;
	claimedById: string | null;
	claimedByName: string | null;
	isLocked: boolean;
	openedAt: string;
	typeName: string | null;
	number: number | null;
}

export interface OpenTicketList {
	tickets: OpenTicket[];
	/** Closing asks for the ticket staff role, as the Close button does inside Discord. */
	canClose: boolean;
}

export const openTicketParams = guildIdParam.extend({ channelId: snowflake });
