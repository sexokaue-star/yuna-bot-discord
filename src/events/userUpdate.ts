import { Events, type User } from 'discord.js';
import type { BotEvent } from '../structures/client.js';
import { snapshotProfile } from '../database/index.js';
const ev: BotEvent = { name: Events.UserUpdate,
  execute: async (_c, _o: User, n: User) => { await snapshotProfile(n).catch(() => undefined); } };
export default ev;
