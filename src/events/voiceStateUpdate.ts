import { Events, type VoiceState } from 'discord.js';
import type { BotEvent } from '../structures/client.js';
import { recordVoiceActivity, snapshotProfile } from '../database/index.js';
const ev: BotEvent = { name: Events.VoiceStateUpdate,
  execute: async (_c, oldState: VoiceState, newState: VoiceState) => {
    if (!newState.channel || newState.member?.user.bot) return;
    if (oldState.channelId === newState.channelId) return;
    await recordVoiceActivity(newState.id, newState.guild.id, newState.guild.name, newState.channel.name).catch(() => undefined);
    if (newState.member) await snapshotProfile(newState.member.user, newState.member).catch(() => undefined);
  } };
export default ev;
