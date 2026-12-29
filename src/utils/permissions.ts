import { PermissionFlagsBits, type GuildMember } from "discord.js";
import { UserError } from "./errors.js";

export function requireAdmin(member: GuildMember | null): void {
  if (!member?.permissions.has(PermissionFlagsBits.Administrator)) {
    throw new UserError("Só administradores do servidor podem usar isso.");
  }
}

export function isOwner(userId: string, ownerId: string): boolean {
  return userId === ownerId;
}
