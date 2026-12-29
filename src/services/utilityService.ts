/** Formatação pura das utilidades, testável sem Discord. Sem dados inventados:
 * campo desconhecido simplesmente não aparece. */

export function discordTimestamp(date: Date): string {
  const seconds = Math.floor(date.getTime() / 1000);
  return `<t:${seconds}:D> (<t:${seconds}:R>)`;
}

export interface UserInfoData {
  username: string;
  id: string;
  isBot: boolean;
  createdAt: Date;
  /** Só quando a pessoa é membro do servidor. */
  joinedAt?: Date | null;
  nickname?: string | null;
  roleNames?: string[];
  highestRoleName?: string | null;
}

export function formatUserInfo(data: UserInfoData): string {
  const lines = [
    `**${data.username}**${data.isBot ? " (bot)" : ""}`,
    `ID: \`${data.id}\``,
    `Conta criada: ${discordTimestamp(data.createdAt)}`,
  ];
  if (data.joinedAt) lines.push(`Entrou no servidor: ${discordTimestamp(data.joinedAt)}`);
  if (data.nickname) lines.push(`Apelido aqui: ${data.nickname}`);
  if (data.highestRoleName) lines.push(`Cargo mais alto: ${data.highestRoleName}`);
  if (data.roleNames?.length) lines.push(`Cargos (${data.roleNames.length}): ${data.roleNames.join(", ")}`);
  return lines.join("\n");
}

export interface ServerInfoData {
  name: string;
  id: string;
  ownerId: string;
  createdAt: Date;
  memberCount: number;
  channelCount: number;
  roleCount: number;
  boostLevel: number;
  boostCount: number | null;
}

export function formatServerInfo(data: ServerInfoData): string {
  const lines = [
    `**${data.name}**`,
    `ID: \`${data.id}\``,
    `Dono: <@${data.ownerId}>`,
    `Criado: ${discordTimestamp(data.createdAt)}`,
    `Membros: ${data.memberCount}`,
    `Canais: ${data.channelCount} · Cargos: ${data.roleCount}`,
    `Boost: nível ${data.boostLevel}${data.boostCount !== null ? ` (${data.boostCount} boosts)` : ""}`,
  ];
  return lines.join("\n");
}
