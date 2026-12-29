import type {
  TicketRecord, TicketRepository, TicketsConfig,
} from "../database/repositories/ticketRepository.js";
import { UserError } from "../utils/errors.js";
import type { GuildConfigCache } from "./guildConfigCache.js";

export const DEFAULT_PANEL_MESSAGE =
  "Precisa de ajuda? Abra um ticket e a equipe responde aqui, em privado.";

/** Nome de canal seguro a partir do nome de usuário. */
export function ticketChannelName(username: string): string {
  const slug = username.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return `ticket-${slug || "membro"}`;
}

export interface TicketActor {
  userId: string; isAdmin: boolean; hasStaffRole: boolean;
}

/** Quem pode fechar: o autor do ticket, suporte ou administrador. */
export function canCloseTicket(ticket: Pick<TicketRecord, "userId" | "status">, actor: TicketActor): boolean {
  if (ticket.status !== "open") return false;
  return actor.userId === ticket.userId || actor.isAdmin || actor.hasStaffRole;
}

/** Quem pode assumir: só suporte ou administrador, ticket aberto. */
export function canClaimTicket(ticket: Pick<TicketRecord, "status">, actor: TicketActor): boolean {
  return ticket.status === "open" && (actor.isAdmin || actor.hasStaffRole);
}

export function formatTranscript(input: {
  guildName: string; ticket: Pick<TicketRecord, "id" | "userId" | "createdAt">;
  closedById: string;
  messages: { authorTag: string; authorId: string; createdAt: Date; content: string }[];
}): string {
  const lines = [
    `Ticket ${input.ticket.id} — ${input.guildName}`,
    `Aberto por: ${input.ticket.userId} em ${input.ticket.createdAt.toISOString()}`,
    `Fechado por: ${input.closedById} em ${new Date().toISOString()}`,
    "-".repeat(40),
    ...input.messages.map(
      (m) => `[${m.createdAt.toISOString()}] ${m.authorTag} (${m.authorId}): ${m.content || "(sem texto)"}`,
    ),
  ];
  return lines.join("\n");
}

export class TicketService {
  constructor(
    private readonly repo: TicketRepository,
    private readonly cache?: GuildConfigCache,
  ) {}

  getConfig(guildId: string): Promise<TicketsConfig> {
    const load = () => this.repo.getConfig(guildId);
    return this.cache ? this.cache.getOrLoad(guildId, "tickets", load) : load();
  }
  async setConfig(guildId: string, patch: Partial<TicketsConfig>): Promise<TicketsConfig> {
    const updated = await this.repo.setConfig(guildId, patch);
    this.cache?.set(guildId, "tickets", updated);
    return updated;
  }

  /** Regra central: um ticket aberto por usuário por servidor. */
  async assertCanOpen(guildId: string, userId: string): Promise<void> {
    const existing = await this.repo.findOpenByUser(guildId, userId);
    if (existing) {
      throw new UserError(`Você já tem um ticket aberto: <#${existing.channelId}>. Feche ele antes de abrir outro.`);
    }
  }
  create(guildId: string, userId: string, channelId: string) {
    return this.repo.create(guildId, userId, channelId);
  }
  findByChannel(channelId: string) { return this.repo.findByChannel(channelId); }

  async claim(channelId: string, actor: TicketActor): Promise<TicketRecord> {
    const ticket = await this.repo.findByChannel(channelId);
    if (!ticket || ticket.status !== "open") throw new UserError("Este canal não é um ticket aberto.");
    if (!canClaimTicket(ticket, actor)) throw new UserError("Só a equipe de suporte pode assumir tickets.");
    if (ticket.claimedById === actor.userId) throw new UserError("Você já assumiu este ticket.");
    return this.repo.claim(ticket.id, actor.userId);
  }

  async close(channelId: string, actor: TicketActor): Promise<TicketRecord> {
    const ticket = await this.repo.findByChannel(channelId);
    if (!ticket || ticket.status !== "open") throw new UserError("Este canal não é um ticket aberto.");
    if (!canCloseTicket(ticket, actor)) {
      throw new UserError("Só quem abriu o ticket ou a equipe pode fechar.");
    }
    await this.repo.close(ticket.id, actor.userId);
    return { ...ticket, status: "closed" };
  }
}
