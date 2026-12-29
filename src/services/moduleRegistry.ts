import type { ModuleDef, ModuleId } from "../structures/types.js";

export const MODULES: ModuleDef[] = [
  { id: "moderation", name: "Moderação", description: "Punições e controle do servidor." },
  { id: "welcome", name: "Boas-vindas", description: "Mensagem quando alguém entra." },
  { id: "goodbye", name: "Despedidas", description: "Mensagem quando alguém sai." },
  { id: "logs", name: "Logs", description: "Registro de eventos do servidor." },
  { id: "tickets", name: "Tickets", description: "Atendimento privado com a equipe." },
  { id: "autorole", name: "Autorole", description: "Cargo automático ao entrar." },
  { id: "levels", name: "Níveis", description: "XP e nível por mensagem." },
  { id: "economy", name: "Economia", description: "Moedas, loja e recompensas." },
  { id: "utility", name: "Utilidades", description: "Comandos gerais do dia a dia." },
  { id: "suggestions", name: "Sugestões", description: "Sugestões dos membros com votação." },
];

export const MODULE_IDS = MODULES.map((m) => m.id);

export function isModuleId(value: string): value is ModuleId {
  return (MODULE_IDS as string[]).includes(value);
}
