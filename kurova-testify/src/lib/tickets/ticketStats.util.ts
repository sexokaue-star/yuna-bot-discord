import { countOpenTickets, listTicketHistory } from "@database/repositories/ticketRepository";
import { type TicketStats } from "@testify/shared";

const DAY = 24 * 60 * 60 * 1000;
const average = (values: number[]): number | null =>
	values.length === 0 ? null : Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100;

export async function readTicketStats(guildId: string): Promise<TicketStats> {
	const [open, history] = await Promise.all([countOpenTickets(guildId), listTicketHistory(guildId)]);
	const now = Date.now();
	const ratings = history.flatMap((row) => (row.rating === null ? [] : [row.rating]));
	const distribution = [1, 2, 3, 4, 5].map((stars) => ratings.filter((rating) => rating === stars).length);

	const byType = new Map<string, { typeId: string; typeName: string; closed: number; ratings: number[] }>();
	const byStaff = new Map<
		string,
		{ userId: string; name: string; claimed: number; closed: number; ratings: number[] }
	>();
	for (const row of history) {
		const typeKey = row.typeId ?? "";
		const type = byType.get(typeKey) ?? {
			typeId: typeKey,
			typeName: row.typeName ?? "Sem tipo",
			closed: 0,
			ratings: [],
		};
		type.closed += 1;
		if (row.rating !== null) type.ratings.push(row.rating);
		byType.set(typeKey, type);

		if (row.claimedById !== null) {
			const staff = byStaff.get(row.claimedById) ?? {
				userId: row.claimedById,
				name: row.claimedByName ?? row.claimedById,
				claimed: 0,
				closed: 0,
				ratings: [],
			};
			staff.claimed += 1;
			if (row.rating !== null) staff.ratings.push(row.rating);
			byStaff.set(row.claimedById, staff);
		}
		const closer = byStaff.get(row.closedById) ?? {
			userId: row.closedById,
			name: row.closedByName,
			claimed: 0,
			closed: 0,
			ratings: [],
		};
		closer.closed += 1;
		byStaff.set(row.closedById, closer);
	}

	return {
		open,
		closedTotal: history.length,
		closed7d: history.filter((row) => now - row.closedAt.getTime() <= 7 * DAY).length,
		closed30d: history.filter((row) => now - row.closedAt.getTime() <= 30 * DAY).length,
		ratingCount: ratings.length,
		ratingAverage: average(ratings),
		ratingDistribution: distribution,
		averageResolutionMinutes: average(
			history.map((row) => Math.max(0, (row.closedAt.getTime() - row.openedAt.getTime()) / 60000)),
		),
		byType: [...byType.values()]
			.map(({ ratings: typeRatings, ...type }) => ({ ...type, ratingAverage: average(typeRatings) }))
			.sort((a, b) => b.closed - a.closed),
		byStaff: [...byStaff.values()]
			.map(({ ratings: staffRatings, ...staff }) => ({ ...staff, ratingAverage: average(staffRatings) }))
			.sort((a, b) => b.claimed + b.closed - (a.claimed + a.closed))
			.slice(0, 10),
	};
}
