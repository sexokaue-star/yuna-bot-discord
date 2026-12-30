import { randomUUID } from "node:crypto";
import { isValidObjectId, Types } from "mongoose";
import { DAY_MS } from "@config/constants";
import {
	Ticket,
	type TicketRecord,
	TicketSetup,
	type TicketSetupRecord,
	TicketHistory,
	type TicketHistoryRecord,
	TicketTranscript,
	type TicketTranscriptRecord,
} from "@database/models/tickets.schema";
import { UPSERT } from "@database/query.util";
import { TRANSCRIPT_LIMITS } from "@testify/shared";

/** Null while tickets are off; `evenIfOff` reads the set-up kept to close the ones still open and to turn it on again. */
export async function getTicketSetup(guildId: string, { evenIfOff = false } = {}): Promise<TicketSetupRecord | null> {
	return TicketSetup.findOne(evenIfOff ? { guildId } : { guildId, enabled: { $ne: false } })
		.lean<TicketSetupRecord>()
		.exec();
}

export async function saveTicketSetup(
	guildId: string,
	fields: Omit<TicketSetupRecord, "guildId" | "enabled" | "createdAt" | "updatedAt"> & { enabled: boolean },
): Promise<TicketSetupRecord> {
	return TicketSetup.findOneAndUpdate({ guildId }, { $set: fields }, UPSERT).exec() as Promise<TicketSetupRecord>;
}

export async function disableTickets(guildId: string): Promise<boolean> {
	const off = await TicketSetup.updateOne({ guildId, enabled: { $ne: false } }, { $set: { enabled: false } }).exec();
	return off.modifiedCount > 0;
}

export async function countOpenTickets(guildId: string): Promise<number> {
	return Ticket.countDocuments({ guildId }).exec();
}

/** Oldest first, which is the order a queue is worked through. */
export async function listOpenTickets(guildId: string): Promise<TicketRecord[]> {
	return Ticket.find({ guildId }).sort({ createdAt: 1 }).lean<TicketRecord[]>().exec();
}

export async function findOpenTicket(guildId: string, ownerId: string): Promise<TicketRecord | null> {
	return Ticket.findOne({ guildId, ownerId }).lean<TicketRecord>().exec();
}

export async function getTicketByChannel(channelId: string): Promise<TicketRecord | null> {
	return Ticket.findOne({ channelId }).lean<TicketRecord>().exec();
}

/** Next sequential ticket number for the server, claimed atomically so two opens never share one. */
export async function nextTicketNumber(guildId: string): Promise<number> {
	const setup = await TicketSetup.findOneAndUpdate(
		{ guildId },
		{ $inc: { counter: 1 } },
		{ returnDocument: "after", lean: true },
	)
		.lean<TicketSetupRecord>()
		.exec();
	return setup?.counter ?? 1;
}

export async function createTicket(input: {
	guildId: string;
	ownerId: string;
	channelId: string;
	typeId?: string | null;
	typeName?: string | null;
	number?: number | null;
	answers?: { question: string; answer: string }[];
}): Promise<TicketRecord> {
	const doc = await Ticket.create({
		...input,
		ticketId: randomUUID().slice(0, 8),
		memberIds: [input.ownerId],
		isLocked: false,
		isClaimed: false,
		claimedById: null,
	});
	return doc.toObject<TicketRecord>();
}

export async function setTicketLocked(channelId: string, isLocked: boolean): Promise<TicketRecord | null> {
	return Ticket.findOneAndUpdate({ channelId }, { $set: { isLocked } }, { returnDocument: "after", lean: true })
		.lean<TicketRecord>()
		.exec();
}

/** Conditional claim, so two moderators clicking at once cannot both win. */
export async function claimTicket(channelId: string, moderatorId: string): Promise<TicketRecord | null> {
	return Ticket.findOneAndUpdate(
		{ channelId, isClaimed: false },
		{ $set: { isClaimed: true, claimedById: moderatorId, claimedAt: new Date() } },
		{ returnDocument: "after", lean: true },
	)
		.lean<TicketRecord>()
		.exec();
}

export async function addTicketMember(channelId: string, userId: string): Promise<TicketRecord | null> {
	return Ticket.findOneAndUpdate(
		{ channelId },
		{ $addToSet: { memberIds: userId } },
		{ returnDocument: "after", lean: true },
	)
		.lean<TicketRecord>()
		.exec();
}

export async function removeTicketMember(channelId: string, userId: string): Promise<TicketRecord | null> {
	return Ticket.findOneAndUpdate(
		{ channelId },
		{ $pull: { memberIds: userId } },
		{ returnDocument: "after", lean: true },
	)
		.lean<TicketRecord>()
		.exec();
}

export async function deleteTicket(channelId: string): Promise<boolean> {
	return (await Ticket.deleteOne({ channelId }).exec()).deletedCount > 0;
}

export type TranscriptRecord = TicketTranscriptRecord & { id: string };

type StoredTranscript = TicketTranscriptRecord & { _id: Types.ObjectId };

const withId = ({ _id, ...record }: StoredTranscript): TranscriptRecord => ({ ...record, id: _id.toHexString() });

/** An id for a transcript before it is recorded, so the post in Discord can link to its page on the dashboard. */
export function newTranscriptId(): string {
	return new Types.ObjectId().toHexString();
}

/** Kept for `keepDays` from the close, so the dashboard lists it that long; the post in Discord is the server's. */
export async function recordTranscript(
	id: string,
	fields: Omit<TicketTranscriptRecord, "expiresAt" | "createdAt" | "updatedAt">,
): Promise<TranscriptRecord> {
	const expiresAt = new Date(fields.closedAt.getTime() + TRANSCRIPT_LIMITS.keepDays * DAY_MS);
	const created = await TicketTranscript.create({ ...fields, _id: id, expiresAt });
	return withId(created.toObject<StoredTranscript>());
}

export async function listTranscripts(guildId: string): Promise<TranscriptRecord[]> {
	const rows = await TicketTranscript.find({ guildId })
		.sort({ closedAt: -1 })
		.limit(TRANSCRIPT_LIMITS.listed)
		.lean<StoredTranscript[]>()
		.exec();
	return rows.map(withId);
}

/** By its id and its server together, so an id from another server reads as missing. */
export async function getTranscript(guildId: string, transcriptId: string): Promise<TranscriptRecord | null> {
	if (!isValidObjectId(transcriptId)) return null;
	const row = await TicketTranscript.findOne({ _id: transcriptId, guildId }).lean<StoredTranscript>().exec();
	return row === null ? null : withId(row);
}

export async function deleteTranscript(guildId: string, transcriptId: string): Promise<boolean> {
	if (!isValidObjectId(transcriptId)) return false;
	return (await TicketTranscript.deleteOne({ _id: transcriptId, guildId }).exec()).deletedCount > 0;
}

export async function recordTicketHistory(
	fields: Omit<TicketHistoryRecord, "rating" | "ratedAt" | "createdAt" | "updatedAt">,
): Promise<void> {
	await TicketHistory.updateOne(
		{ guildId: fields.guildId, ticketId: fields.ticketId },
		{ $setOnInsert: { ...fields, rating: null, ratedAt: null } },
		{ upsert: true },
	).exec();
}

/** One rating per ticket, from its owner only; returns false when already rated or not theirs. */
export async function rateTicket(guildId: string, ticketId: string, ownerId: string, rating: number): Promise<boolean> {
	const rated = await TicketHistory.updateOne(
		{ guildId, ticketId, ownerId, rating: null },
		{ $set: { rating, ratedAt: new Date() } },
	).exec();
	if (rated.modifiedCount > 0) {
		await TicketTranscript.updateOne({ guildId, ticketId }, { $set: { rating } }).exec();
		return true;
	}
	return false;
}

export async function listTicketHistory(guildId: string): Promise<TicketHistoryRecord[]> {
	return TicketHistory.find({ guildId }).sort({ closedAt: -1 }).limit(2000).lean<TicketHistoryRecord[]>().exec();
}
