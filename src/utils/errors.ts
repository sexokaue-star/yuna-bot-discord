import { logger } from "./logger.js";

/** Erro esperado, com mensagem segura para mostrar ao usuário. */
export class UserError extends Error {}

/** Tratamento centralizado: loga o erro técnico e devolve mensagem segura. */
export function handleError(error: unknown, context: string): string {
  if (error instanceof UserError) return error.message;
  logger.error(`Erro em ${context}`, error);
  return "Algo deu errado. Tenta de novo em instantes.";
}
