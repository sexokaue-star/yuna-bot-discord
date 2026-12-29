import { getPrisma } from "../prisma.js";

export interface SuggestionsConfig { channelId: string | null; }
export interface SuggestionRecord {
  id: string; guildId: string; authorId: string; content: string;
  channelId: string; messageId: string | null; createdAt: Date;
}
export interface VoteCounts { up: number; down: number; }

export interface SuggestionRepository {
  getConfig(guildId: string): Promise<SuggestionsConfig>;
  setChannel(guildId: string, channelId: string | null): Promise<SuggestionsConfig>;
  create(guildId: string, authorId: string, content: string, channelId: string): Promise<SuggestionRecord>;
  setMessageId(id: string, messageId: string): Promise<void>;
  getById(id: string): Promise<SuggestionRecord | null>;
  getVote(suggestionId: string, userId: string): Promise<number | null>;
  setVote(suggestionId: string, userId: string, value: number): Promise<void>;
  removeVote(suggestionId: string, userId: string): Promise<void>;
  counts(suggestionId: string): Promise<VoteCounts>;
}

export class PrismaSuggestionRepository implements SuggestionRepository {
  async getConfig(guildId: string) {
    const c = await getPrisma().suggestionsConfig.upsert({
      where: { guildId }, update: {}, create: { guildId },
    });
    return { channelId: c.channelId };
  }
  async setChannel(guildId: string, channelId: string | null) {
    const c = await getPrisma().suggestionsConfig.upsert({
      where: { guildId }, update: { channelId }, create: { guildId, channelId },
    });
    return { channelId: c.channelId };
  }
  async create(guildId: string, authorId: string, content: string, channelId: string) {
    return getPrisma().suggestion.create({ data: { guildId, authorId, content, channelId } });
  }
  async setMessageId(id: string, messageId: string) {
    await getPrisma().suggestion.update({ where: { id }, data: { messageId } });
  }
  async getById(id: string) {
    return getPrisma().suggestion.findUnique({ where: { id } });
  }
  async getVote(suggestionId: string, userId: string) {
    const v = await getPrisma().suggestionVote.findUnique({
      where: { suggestionId_userId: { suggestionId, userId } },
    });
    return v?.value ?? null;
  }
  async setVote(suggestionId: string, userId: string, value: number) {
    await getPrisma().suggestionVote.upsert({
      where: { suggestionId_userId: { suggestionId, userId } },
      update: { value }, create: { suggestionId, userId, value },
    });
  }
  async removeVote(suggestionId: string, userId: string) {
    await getPrisma().suggestionVote.deleteMany({ where: { suggestionId, userId } });
  }
  async counts(suggestionId: string): Promise<VoteCounts> {
    const grouped = await getPrisma().suggestionVote.groupBy({
      by: ["value"], where: { suggestionId }, _count: { _all: true },
    });
    return {
      up: grouped.find((g) => g.value === 1)?._count._all ?? 0,
      down: grouped.find((g) => g.value === -1)?._count._all ?? 0,
    };
  }
}
