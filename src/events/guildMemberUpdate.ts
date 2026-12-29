import { Events, type GuildMember } from 'discord.js';
import type { BotEvent } from '../structures/client.js';
import { snapshotProfile } from '../database/index.js';
const ev: BotEvent = { name: Events.GuildMemberUpdate,
  execute: async (_c, _o: GuildMember, n: GuildMember) => { await snapshotProfile(n.user, n).catch(() => undefined); } };
export default ev;
