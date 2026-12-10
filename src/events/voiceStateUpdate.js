// Evento: registra a última call de cada membro (para o /userinfo).
const { Events } = require('discord.js');
const { registrarCall } = require('../database/userinfo');
const { registrarLog } = require('../systems/logs/dispatcher');

// O intent GuildVoiceStates está habilitado no client (src/index.js),
// então este evento dispara — os logs de voz e o /userinfo (última
// call) funcionam. Sem o intent, nada aqui rodaria.
module.exports = {
  name: Events.VoiceStateUpdate,
  async execute(oldState, newState) {
    const member = newState.member ?? oldState.member;
    if (!member || member.user.bot) return;
    const guild = member.guild;
    const afetado = { id: member.id, nome: member.user.username, avatar: member.user.displayAvatarURL?.() ?? null };
    const cargos = [...(member.roles?.cache?.keys?.() ?? [])];
    if (!oldState.channelId && newState.channelId) {
      registrarCall(member.id, {
        canalId: newState.channelId,
        canalNome: newState.channel?.name ?? 'Call',
        entrouEm: new Date().toISOString(),
        saiuEm: null,
      });
      await registrarLog(guild, 'voz', 'entrada', {
        titulo: `${member.user.username} entrou em voz`,
        descricao: `**${member.user.username}** entrou no canal de voz **${newState.channel?.name ?? 'Call'}**.`,
        responsavel: null,
        afetado,
        canalId: newState.channelId,
        canalNome: newState.channel?.name ?? 'Call',
        chaveDedupe: `voz-in-${member.id}-${newState.channelId}`,
        cargosMembro: cargos,
      }).catch(() => {});
    } else if (oldState.channelId && !newState.channelId) {
      registrarCall(member.id, {
        canalId: oldState.channelId,
        canalNome: oldState.channel?.name ?? 'Call',
        entrouEm: null,
        saiuEm: new Date().toISOString(),
      });
      await registrarLog(guild, 'voz', 'saida', {
        titulo: `${member.user.username} saiu da voz`,
        descricao: `**${member.user.username}** saiu do canal de voz **${oldState.channel?.name ?? 'Call'}**.`,
        responsavel: null,
        afetado,
        canalId: oldState.channelId,
        canalNome: oldState.channel?.name ?? 'Call',
        chaveDedupe: `voz-out-${member.id}-${oldState.channelId}`,
        cargosMembro: cargos,
      }).catch(() => {});
    } else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
      registrarCall(member.id, {
        canalId: newState.channelId,
        canalNome: newState.channel?.name ?? 'Call',
        entrouEm: new Date().toISOString(),
        saiuEm: null,
      });
      await registrarLog(guild, 'voz', 'troca_canal', {
        titulo: `${member.user.username} trocou de canal de voz`,
        descricao: `**${member.user.username}** foi de **${oldState.channel?.name ?? 'Call'}** para **${newState.channel?.name ?? 'Call'}**.`,
        responsavel: null,
        afetado,
        canalId: newState.channelId,
        canalNome: newState.channel?.name ?? 'Call',
        chaveDedupe: `voz-move-${member.id}-${newState.channelId}`,
        cargosMembro: cargos,
      }).catch(() => {});
    }
    // Microfone / áudio / tela (mesmo canal, estado mudou)
    if (oldState.channelId && newState.channelId && oldState.channelId === newState.channelId) {
      if (oldState.mute !== newState.mute || oldState.selfMute !== newState.selfMute) {
        const mutado = newState.mute || newState.selfMute;
        await registrarLog(guild, 'voz', 'microfone', {
          titulo: `Microfone de ${member.user.username} ${mutado ? 'desativado' : 'ativado'}`,
          descricao: `**${member.user.username}** ${mutado ? 'mutou o microfone' : 'ativou o microfone'} em **${newState.channel?.name ?? 'Call'}**.`,
          responsavel: null,
          afetado,
          canalId: newState.channelId,
          canalNome: newState.channel?.name ?? 'Call',
          chaveDedupe: `voz-mic-${member.id}-${mutado ? 'off' : 'on'}`,
          cargosMembro: cargos,
        }).catch(() => {});
      }
      if (oldState.deaf !== newState.deaf || oldState.selfDeaf !== newState.selfDeaf) {
        const surdo = newState.deaf || newState.selfDeaf;
        await registrarLog(guild, 'voz', 'audio', {
          titulo: `Áudio de ${member.user.username} ${surdo ? 'desativado' : 'ativado'}`,
          descricao: `**${member.user.username}** ${surdo ? 'desativou o áudio (ensurdeceu)' : 'ativou o áudio'} em **${newState.channel?.name ?? 'Call'}**.`,
          responsavel: null,
          afetado,
          canalId: newState.channelId,
          canalNome: newState.channel?.name ?? 'Call',
          chaveDedupe: `voz-audio-${member.id}-${surdo ? 'off' : 'on'}`,
          cargosMembro: cargos,
        }).catch(() => {});
      }
      if (oldState.streaming !== newState.streaming) {
        await registrarLog(guild, 'voz', 'tela', {
          titulo: `${member.user.username} ${newState.streaming ? 'começou' : 'parou'} a compartilhar a tela`,
          descricao: `**${member.user.username}** ${newState.streaming ? 'começou a compartilhar a tela' : 'parou de compartilhar a tela'} em **${newState.channel?.name ?? 'Call'}**.`,
          responsavel: null,
          afetado,
          canalId: newState.channelId,
          canalNome: newState.channel?.name ?? 'Call',
          chaveDedupe: `voz-tela-${member.id}-${newState.streaming ? 'on' : 'off'}`,
          cargosMembro: cargos,
        }).catch(() => {});
      }
    }
  },
};
