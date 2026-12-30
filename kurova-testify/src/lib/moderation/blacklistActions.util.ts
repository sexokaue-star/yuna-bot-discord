import { type TestifyClient } from "@core/client";
import { UserFacingError } from "@core/errors";

/** The rules about who may be blacklisted, in one place, because the command and the dashboard both apply them. */

export function blacklistProblem(client: TestifyClient, userId: string): string | null {
	if (client.isOwner(userId)) return "Você não pode colocar um dono do bot na lista negra.";
	if (client.user?.id === userId) return "Você não pode colocar o próprio bot na lista negra.";

	return null;
}

export function assertBlacklistable(client: TestifyClient, userId: string): void {
	const problem = blacklistProblem(client, userId);
	if (problem !== null) throw new UserFacingError(problem);
}
