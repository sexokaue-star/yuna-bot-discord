import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7: a URL de conexão das migrações fica aqui, não no schema.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "" },
});
