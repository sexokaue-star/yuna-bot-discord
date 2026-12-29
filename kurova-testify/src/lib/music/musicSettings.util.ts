import { getMusicSettings, type StoredMusicSettings } from "@database/repositories/musicSettingsRepository";
import { MUSIC_LIMITS, type MusicSettings } from "@testify/shared";

/** Who is allowed to drive the player in a server, and whether it runs there at all. */

export { MUSIC_LIMITS };

/** A server with no record gets the system on and open to everybody, which is what a fresh install expects. */
export function normaliseMusicSettings(stored: StoredMusicSettings): MusicSettings {
	return {
		enabled: stored?.enabled ?? true,
		djRoleIds: stored?.djRoleIds ?? [],
		configured: stored !== null,
	};
}

/** No roles chosen means the player is open; otherwise one of them is the ticket. */
function isDj(settings: Pick<MusicSettings, "djRoleIds">, roleIds: readonly string[]): boolean {
	if (settings.djRoleIds.length === 0) return true;

	return settings.djRoleIds.some((roleId) => roleIds.includes(roleId));
}

/** Why the music system refused, or null; a manager can always reach the player, so a server cannot lock itself out. */
export function musicRefusal(
	settings: MusicSettings,
	member: { roleIds: readonly string[]; manager: boolean },
): string | null {
	if (!settings.enabled) {
		return "O sistema de música está desativado neste servidor. Quem tiver Gerenciar Servidor pode ligar de novo com `/music system`.";
	}

	if (member.manager || isDj(settings, member.roleIds)) return null;

	return "Você precisa de um cargo de DJ para usar os comandos de música aqui. Pergunte a quem tiver Gerenciar Servidor qual cargo é esse.";
}

export async function readMusicSettings(guildId: string): Promise<MusicSettings> {
	return normaliseMusicSettings(await getMusicSettings(guildId));
}
