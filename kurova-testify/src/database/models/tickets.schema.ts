import { model, Schema } from "mongoose";

export interface StoredTicketQuestion {
	label: string;
	required: boolean;
	paragraph: boolean;
}
export interface StoredTicketType {
	id: string;
	name: string;
	emoji: string;
	description: string;
	categoryId: string | null;
	staffRoleId: string | null;
	questions: StoredTicketQuestion[];
}

export interface TicketSetupRecord {
	guildId: string;
	/** Absent on a record saved before turning tickets off kept it, and then on. */
	enabled?: boolean;
	channelId: string;
	categoryId: string;
	transcriptChannelId: string;
	handlerRoleId: string;
	everyoneRoleId: string;
	description: string;
	buttonLabel: string;
	buttonEmoji: string;
	messageId: string | null;
	types?: StoredTicketType[];
	ratingEnabled?: boolean;
	counter?: number;
	createdAt: Date;
	updatedAt: Date;
}

const ticketSetupSchema = new Schema<TicketSetupRecord>(
	{
		guildId: { type: String, required: true, unique: true },
		enabled: { type: Boolean, default: true },
		channelId: { type: String, required: true },
		categoryId: { type: String, required: true },
		transcriptChannelId: { type: String, required: true },
		handlerRoleId: { type: String, required: true },
		everyoneRoleId: { type: String, required: true },
		description: { type: String, required: true, default: "Aperte o botão abaixo e já te atendemos." },
		buttonLabel: { type: String, required: true, default: "Criar ticket" },
		buttonEmoji: { type: String, required: true, default: "🎫" },
		messageId: { type: String, default: null },
		types: { type: [Schema.Types.Mixed], default: [] },
		ratingEnabled: { type: Boolean, default: true },
		counter: { type: Number, default: 0 },
	},
	{ timestamps: true },
);

export const TicketSetup = model<TicketSetupRecord>("TicketSetup", ticketSetupSchema);

export interface TicketRecord {
	guildId: string;
	ownerId: string;
	memberIds: string[];
	ticketId: string;
	channelId: string;
	isLocked: boolean;
	isClaimed: boolean;
	claimedById: string | null;
	claimedAt?: Date | null;
	typeId?: string | null;
	typeName?: string | null;
	number?: number | null;
	answers?: { question: string; answer: string }[];
	createdAt: Date;
	updatedAt: Date;
}

const ticketSchema = new Schema<TicketRecord>(
	{
		guildId: { type: String, required: true },
		ownerId: { type: String, required: true },
		memberIds: { type: [String], required: true, default: [] },
		ticketId: { type: String, required: true },
		channelId: { type: String, required: true, unique: true },
		isLocked: { type: Boolean, required: true, default: false },
		isClaimed: { type: Boolean, required: true, default: false },
		claimedById: { type: String, default: null },
		claimedAt: { type: Date, default: null },
		typeId: { type: String, default: null },
		typeName: { type: String, default: null },
		number: { type: Number, default: null },
		answers: { type: [Schema.Types.Mixed], default: [] },
	},
	{ timestamps: true },
);

ticketSchema.index({ guildId: 1, ownerId: 1 });
ticketSchema.index({ guildId: 1, ticketId: 1 }, { unique: true });

export const Ticket = model<TicketRecord>("Ticket", ticketSchema);

/**
 * What lists a closed ticket on the dashboard and finds its transcript: the words are in the file the bot posted to
 * `channelId`, read from Discord when someone who can see that channel opens it.
 */
export interface TicketTranscriptRecord {
	guildId: string;
	ticketId: string;
	ownerId: string;
	ownerName: string;
	claimedById: string | null;
	claimedByName: string | null;
	closedById: string;
	closedByName: string;
	channelId: string;
	messageId: string;
	messageCount: number;
	typeId?: string | null;
	typeName?: string | null;
	number?: number | null;
	rating?: number | null;
	closedAt: Date;
	/** `TRANSCRIPT_LIMITS.keepDays` after it closed, when MongoDB deletes it; the post in Discord stays. */
	expiresAt: Date;
	createdAt: Date;
	updatedAt: Date;
}

const ticketTranscriptSchema = new Schema<TicketTranscriptRecord>(
	{
		guildId: { type: String, required: true },
		ticketId: { type: String, required: true },
		ownerId: { type: String, required: true },
		ownerName: { type: String, required: true },
		claimedById: { type: String, default: null },
		claimedByName: { type: String, default: null },
		closedById: { type: String, required: true },
		closedByName: { type: String, required: true },
		channelId: { type: String, required: true },
		messageId: { type: String, required: true },
		messageCount: { type: Number, required: true, min: 0 },
		typeId: { type: String, default: null },
		typeName: { type: String, default: null },
		number: { type: Number, default: null },
		rating: { type: Number, default: null, min: 1, max: 5 },
		closedAt: { type: Date, required: true },
		expiresAt: { type: Date, required: true },
	},
	{ timestamps: true },
);

ticketTranscriptSchema.index({ guildId: 1, closedAt: -1 });
ticketTranscriptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const TicketTranscript = model<TicketTranscriptRecord>("TicketTranscript", ticketTranscriptSchema);

/** Permanent-ish record for statistics and the post-close rating; the transcript itself expires. */
export interface TicketHistoryRecord {
	guildId: string;
	ticketId: string;
	ownerId: string;
	ownerName: string;
	typeId: string | null;
	typeName: string | null;
	number: number | null;
	claimedById: string | null;
	claimedByName: string | null;
	closedById: string;
	closedByName: string;
	openedAt: Date;
	closedAt: Date;
	rating: number | null;
	ratedAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
}

const ticketHistorySchema = new Schema<TicketHistoryRecord>(
	{
		guildId: { type: String, required: true },
		ticketId: { type: String, required: true },
		ownerId: { type: String, required: true },
		ownerName: { type: String, required: true },
		typeId: { type: String, default: null },
		typeName: { type: String, default: null },
		number: { type: Number, default: null },
		claimedById: { type: String, default: null },
		claimedByName: { type: String, default: null },
		closedById: { type: String, required: true },
		closedByName: { type: String, required: true },
		openedAt: { type: Date, required: true },
		closedAt: { type: Date, required: true },
		rating: { type: Number, default: null, min: 1, max: 5 },
		ratedAt: { type: Date, default: null },
	},
	{ timestamps: true },
);

ticketHistorySchema.index({ guildId: 1, ticketId: 1 }, { unique: true });
ticketHistorySchema.index({ guildId: 1, closedAt: -1 });

export const TicketHistory = model<TicketHistoryRecord>("TicketHistory", ticketHistorySchema);
