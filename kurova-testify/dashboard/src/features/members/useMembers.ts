import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { type BoardPage, type MemberBoard } from "@testify/shared";
import { api } from "@/lib/api";
import { keys } from "@/lib/queries";

export function useBoard(guildId: string, board: MemberBoard, page: number): UseQueryResult<BoardPage> {
	const query = new URLSearchParams({ board, page: String(page) });

	return useQuery({
		queryKey: keys.guild(guildId).board(board, page),
		queryFn: () => api.get<BoardPage>(`/guilds/${guildId}/members/leaderboard?${query.toString()}`),
	});
}
