/** Extrai comando de prefixo: "!ajuda" -> { name: 'ajuda', args: [] }. */
export function parsePrefixCommand(content: string, prefix: string): { name: string; args: string[] } | null {
  if (!prefix || !content.startsWith(prefix)) return null;
  const rest = content.slice(prefix.length).trim();
  if (!rest) return null;
  const parts = rest.split(/\s+/);
  const name = parts[0].toLowerCase();
  if (!/^[a-z0-9_-]+$/.test(name)) return null;
  return { name, args: parts.slice(1) };
}

/** Mensagem é só a menção da Kurova? ("<@id>" ou "<@!id>") */
export function isMentionOnly(content: string, botId: string): boolean {
  return new RegExp(`^<@!?${botId}>$`).test(content.trim());
}
