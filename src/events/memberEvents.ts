import type { GuildMember, PartialGuildMember } from "discord.js";
import { handleAntiraidJoin, handleAutorole, handleGreeting, writeLog } from "../modules/shared.js";

export async function onGuildMemberAdd(member: GuildMember): Promise<void> {
  if (await handleAntiraidJoin(member)) return;
  await handleGreeting("welcome", member);
  await handleAutorole(member);
  await writeLog(member.guild, "memberJoin", "Membro entrou", [
    `<@${member.id}> (${member.user.tag})`, `Membros: ${member.guild.memberCount}`,
  ]);
}

export async function onGuildMemberRemove(member: GuildMember | PartialGuildMember): Promise<void> {
  if (!member.partial) await handleGreeting("goodbye", member as GuildMember);
  await writeLog(member.guild, "memberLeave", "Membro saiu", [
    `<@${member.id}> (${member.user.tag})`, `Membros: ${member.guild.memberCount}`,
  ]);
}

export async function onGuildMemberUpdate(oldMember: GuildMember | PartialGuildMember, newMember: GuildMember): Promise<void> {
  const oldRoles = new Set(oldMember.roles.cache.keys());
  const added = newMember.roles.cache.filter((r) => !oldRoles.has(r.id)).map((r) => r.name);
  const removed = oldMember.roles.cache.filter((r) => !newMember.roles.cache.has(r.id)).map((r) => r.name);
  if (!added.length && !removed.length) return;
  await writeLog(newMember.guild, "roleChange", "Cargos alterados", [
    `<@${newMember.id}> (${newMember.user.tag})`,
    added.length ? `Adicionados: ${added.join(", ")}` : "",
    removed.length ? `Removidos: ${removed.join(", ")}` : "",
  ]);
}
