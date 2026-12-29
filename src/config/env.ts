export interface Env {
  discordToken: string;
  clientId: string;
  databaseUrl: string;
  ownerId: string;
}

const REQUIRED = ["DISCORD_TOKEN", "CLIENT_ID", "DATABASE_URL", "OWNER_ID"] as const;

/** Valida as variáveis de ambiente e falha rápido com mensagem clara. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const missing = REQUIRED.filter((key) => !source[key]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `Variáveis de ambiente faltando: ${missing.join(", ")}. ` +
        "Copie .env.example para .env e preencha os valores.",
    );
  }
  if (!source.DATABASE_URL!.startsWith("postgresql://") && !source.DATABASE_URL!.startsWith("postgres://")) {
    throw new Error("DATABASE_URL deve ser uma URL PostgreSQL (postgresql://...).");
  }
  return {
    discordToken: source.DISCORD_TOKEN!,
    clientId: source.CLIENT_ID!,
    databaseUrl: source.DATABASE_URL!,
    ownerId: source.OWNER_ID!,
  };
}
