import type { ModuleToggles } from "../database/repositories/guildRepository.js";
import type { ModuleId } from "../structures/types.js";
import { MODULES } from "./moduleRegistry.js";

export interface CatalogEntry { name: string; module: ModuleId; description: string; }

/**
 * Catálogo do /ajuda. Precisa espelhar os comandos registrados no
 * commandLoader — um teste garante que os dois não divergem.
 */
export const COMMAND_CATALOG: CatalogEntry[] = [
  { name: "ban", module: "moderation", description: "Bane um membro do servidor." },
  { name: "kick", module: "moderation", description: "Expulsa um membro do servidor." },
  { name: "timeout", module: "moderation", description: "Deixa um membro de castigo por um tempo." },
  { name: "unban", module: "moderation", description: "Remove o banimento de um usuário." },
  { name: "clear", module: "moderation", description: "Apaga mensagens recentes do canal." },
  { name: "warn", module: "moderation", description: "Aplica um aviso a um membro." },
  { name: "avisos", module: "moderation", description: "Mostra o histórico de avisos de um membro." },
  { name: "sugerir", module: "suggestions", description: "Envia uma sugestão para votação." },
  { name: "ping", module: "utility", description: "Mostra a latência da Kurova." },
  { name: "ajuda", module: "utility", description: "Lista os comandos disponíveis." },
  { name: "userinfo", module: "utility", description: "Mostra informações de um usuário." },
  { name: "serverinfo", module: "utility", description: "Mostra informações do servidor." },
  { name: "avatar", module: "utility", description: "Mostra o avatar de um usuário." },
  { name: "config", module: "utility", description: "Configura os módulos da Kurova neste servidor." },
  { name: "rank", module: "levels", description: "Mostra nível, XP e posição no servidor." },
  { name: "leaderboard", module: "levels", description: "Ranking de níveis do servidor." },
  { name: "nivel-cargo", module: "levels", description: "Cargos entregues ao atingir um nível." },
  { name: "painel-ticket", module: "tickets", description: "Publica o painel de abertura de tickets." },
  { name: "saldo", module: "economy", description: "Mostra carteira e banco." },
  { name: "diario", module: "economy", description: "Resgata a recompensa diária." },
  { name: "semanal", module: "economy", description: "Resgata a recompensa da semana." },
  { name: "mensal", module: "economy", description: "Resgata a recompensa do mês." },
  { name: "trabalhar", module: "economy", description: "Trabalha e ganha moedas." },
  { name: "depositar", module: "economy", description: "Deposita moedas no banco." },
  { name: "sacar", module: "economy", description: "Saca moedas do banco." },
  { name: "pagar", module: "economy", description: "Paga moedas para outro usuário." },
  { name: "crime", module: "economy", description: "Tente um golpe no jogo e ganhe moedas." },
  { name: "roubar", module: "economy", description: "Tente roubar moedas da carteira de alguém." },
  { name: "roleta", module: "economy", description: "Aposte moedas no vermelho, preto ou verde." },
  { name: "pescar", module: "economy", description: "Pesque um peixe e venda por moedas." },
  { name: "caçar", module: "economy", description: "Cace um animal e venda por moedas." },
  { name: "minerar", module: "economy", description: "Minere um minério e venda por moedas." },
  { name: "caixa", module: "economy", description: "Compre e abra uma caixa de prêmios." },
  { name: "extrato", module: "economy", description: "Veja seu histórico de transferências." },
  { name: "transferir", module: "economy", description: "Envie moedas para outro usuário." },
  { name: "solicitar", module: "economy", description: "Peça moedas a outro membro." },
  { name: "daily", module: "economy", description: "Resgate suas moedas do dia." },
  { name: "top", module: "economy", description: "Veja os membros com mais moedas." },
  { name: "trabalhos", module: "economy", description: "Veja as profissões e escolha a sua." },
  { name: "investir", module: "economy", description: "Invista suas moedas na bolsa da Kurova." },
  { name: "loja", module: "economy", description: "Compre banners e decorações para seu perfil." },
  { name: "afk", module: "utility", description: "Marque-se como ausente neste servidor." },
  { name: "bio", module: "utility", description: "Defina ou remova a frase do seu perfil." },
  { name: "casar", module: "utility", description: "Peça alguém em casamento." },
  { name: "divorciar", module: "utility", description: "Encerre seu casamento atual." },
  { name: "rep", module: "utility", description: "Dê reputação para outro usuário." },
  { name: "perfil", module: "utility", description: "Veja o perfil de um usuário neste servidor." },
  { name: "pet", module: "utility", description: "Adote e cuide do seu pet." },
  { name: "missoes", module: "utility", description: "Veja e resgate suas missões diárias." },
  { name: "cla", module: "utility", description: "Crie ou entre em um clã." },
  { name: "pd", module: "utility", description: "Escolha o teu PD/Lady neste servidor." },
  { name: "apostar", module: "utility", description: "Duele na Arena respondendo perguntas." },
  { name: "lock", module: "moderation", description: "Tranque um canal para @everyone." },
  { name: "unlock", module: "moderation", description: "Destranque um canal trancado." },
  { name: "tempban", module: "moderation", description: "Bana um membro por tempo determinado." },
  { name: "antiraid", module: "moderation", description: "Proteja o servidor contra raids e spam." },
  { name: "cblock", module: "moderation", description: "Bloqueie comandos fora dos canais permitidos." },
  { name: "painel", module: "moderation", description: "Envie mensagens formatadas do servidor." },
  { name: "autorole", module: "moderation", description: "Configure os cargos automáticos de quem entra." },
  { name: "ticket", module: "tickets", description: "Configure os tickets de atendimento." },
];

/** Texto do /ajuda: só módulos ligados (toggles null = DM, só utilidades). */
export function buildHelpText(toggles: ModuleToggles | null): string {
  const sections: string[] = [];
  for (const mod of MODULES) {
    const enabled = toggles ? toggles[mod.id] : mod.id === "utility";
    if (!enabled) continue;
    const commands = COMMAND_CATALOG.filter((c) => c.module === mod.id);
    if (!commands.length) continue;
    sections.push(
      `**${mod.name}**\n` + commands.map((c) => `\`/${c.name}\` — ${c.description}`).join("\n"),
    );
  }
  return sections.length ? sections.join("\n\n") : "Nenhum módulo ligado neste servidor.";
}
