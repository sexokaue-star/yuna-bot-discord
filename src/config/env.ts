import 'dotenv/config';

export interface Env { token: string; clientId: string; port: number; }

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const token = source.DISCORD_TOKEN?.trim();
  const clientId = source.CLIENT_ID?.trim();
  if (!token || !clientId) throw new Error('DISCORD_TOKEN e CLIENT_ID são obrigatórios.');
  const port = Number(source.PORT ?? 10000);
  if (!Number.isInteger(port) || port <= 0) throw new Error('PORT inválida.');
  return { token, clientId, port };
}
