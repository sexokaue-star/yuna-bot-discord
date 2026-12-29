import { type Guild, type GuildMember, PermissionFlagsBits, type Role } from "discord.js";
import { POWERFUL_PERMISSIONS } from "@lib/roles/roles.constants";

/** Who may have the bot hand out which role: the rule the dashboard, `/role-menu` and a member's own pick all share. */

/** Why the bot itself cannot give this role, whoever asks, or null when it can. */
function botGrantProblem(role: Role | undefined, guild: Guild): string | null {
	if (role === undefined) return "Esse cargo não está neste servidor.";
	if (role.id === guild.id || role.managed) {
		return `${role.name} é gerenciado pelo Discord ou por uma integração, então ninguém pode entregar ele.`;
	}

	const ceiling = guild.members.me?.roles.highest.position ?? 0;
	if (role.position >= ceiling)
		return `${role.name} está no mesmo nível ou acima do maior cargo do bot, então ele não consegue entregar.`;

	return null;
}

/** Why the bot may not hand out this role on `member`'s behalf, or null when it may; no member means a bot owner. */
export function grantProblem(member: GuildMember | undefined, roleId: string, guild: Guild): string | null {
	const role = guild.roles.cache.get(roleId);
	const problem = botGrantProblem(role, guild);
	if (problem !== null || role === undefined) return problem;

	// Discord's own rule for Manage Roles: only below your highest role, unless you own the server.
	if (member !== undefined && member.id !== guild.ownerId && role.position >= member.roles.highest.position) {
		return `${role.name} está no mesmo nível ou acima do seu maior cargo, então você não pode mandar o bot entregar ele.`;
	}

	return null;
}

/**
 * Why `member` may not choose a role the bot then hands out by itself — on joining, on verifying, at a level — or null
 * when they may: Manage Roles, as Discord asks before anybody gives a role, then `rule`.
 */
export function chooserProblem(
	member: GuildMember,
	roleId: string,
	guild: Guild,
	rule: (member: GuildMember, roleId: string, guild: Guild) => string | null = grantProblem,
): string | null {
	if (!member.permissions.has(PermissionFlagsBits.ManageRoles)) {
		return "Você precisa da permissão Gerenciar Cargos para escolher um cargo que o bot entrega.";
	}

	return rule(member, roleId, guild);
}

export function isPowerful(role: Role): boolean {
	return role.permissions.any([...POWERFUL_PERMISSIONS]);
}

/** Why a role cannot go on a menu members pick from: the grant rule, and nothing that moderates or administers. */
export function offerProblem(member: GuildMember | undefined, roleId: string, guild: Guild): string | null {
	const problem = grantProblem(member, roleId, guild);
	if (problem !== null) return problem;

	const role = guild.roles.cache.get(roleId);
	if (role !== undefined && isPowerful(role)) {
		return `${role.name} tem permissões de moderação ou administração, então os membros não podem escolher ele por conta própria.`;
	}

	return null;
}

/** Checked again on every pick, because a role's permissions or position can change after the menu was made. */
export function pickProblem(role: Role | undefined, guild: Guild): string | null {
	const problem = botGrantProblem(role, guild);
	if (problem !== null || role === undefined) return problem;

	return isPowerful(role) ? `${role.name} agora tem permissões de moderação ou administração.` : null;
}

/** Why the bot may not ping this role for somebody: Discord lets anybody ping a mentionable role, and the rest only to Mention Everyone. */
export function pingProblem(role: Role, mentionsEveryRole: boolean): string | null {
	if (role.mentionable || mentionsEveryRole) return null;
	return "Os membros não podem mencionar esse cargo, então fazer o bot mencionar ele precisa da permissão Mencionar Todos.";
}
