// Evento: XP por mensagem (níveis) + resposta quando mencionam a Kurova.
// A central (/config) controla de verdade: automod (apaga antes de
// dar XP), XP por mensagem on/off, mensagem de level-up on/off +
// canal, e resposta a menção on/off. O ganho de XP em si não mudou.
const { Events } = require('discord.js');
const { addXp, contarMensagem } = require('../database/levels');
const { registrarMensagem } = require('../database/userinfo');
const { getCentral, nomeMoeda } = require('../database/config');
const { deveBloquearAutomod } = require('../systems/config/automod');
const { aplicarAntiraidMencoes } = require('../systems/antiraid/regras');
const { emojiText } = require('../utils/emojis');
const { processarMensagemAfk } = require('../systems/afk/mensagens');

// Respostas quando alguém menciona @Kurova no chat
function respostasMencao(guildId) {
  const nome = nomeMoeda(guildId);
  return [
    `Oi! ${emojiText('ola')} Eu sou a **Kurova**! Quer ver o que eu faço? Digita \`/ajuda\`!`,
    `Oii! ${emojiText('sorriso')} Você me chamou? Usa \`/ajuda\` pra ver meus comandos!`,
    `Eae! ${emojiText('brilho')} Sou a Kurova — digita \`/ajuda\` e descobre tudo que eu sei fazer!`,
    `Oi, oi! ${emojiText('ola')} Tá precisando de mim? \`/ajuda\` mostra meus comandos!`,
    `Fala comigo! ${emojiText('coracao')} Sou a Kurova — \`/rank\` mostra seu nível, \`/saldo\` suas ${nome}!`,
  ];
}

module.exports = {
  name: Events.MessageCreate,
  resolverCanalLevelUp,
  async execute(message) {
    if (message.author.bot || !message.guild) return;
    const central = getCentral(message.guild.id);

    // Automod primeiro: mensagem bloqueada é apagada e NÃO dá XP
    // nem dispara resposta a menção.
    const bloqueio = deveBloquearAutomod(message, central);
    if (bloqueio.bloqueado) {
      await message.delete().catch(() => {});
      const avisoId = central.automod.canalAvisosId;
      const destino = (avisoId ? message.guild.channels.cache.get(avisoId) : null) ?? message.channel;
      if (destino?.isTextBased?.()) {
        const aviso = await destino.send(
          `-# ${emojiText('aviso')} Mensagem de <@${message.author.id}> removida pelo automod (${bloqueio.detalhe}).`,
        ).catch(() => null);
        if (aviso) setTimeout(() => aviso.delete().catch(() => {}), 10_000);
      }
      return;
    }

    // Anti-raid de menções em massa: depois do automod, antes de
    // AFK/XP. Apagou a mensagem (e aplicou timeout) → para aqui,
    // sem resposta a menção e sem XP.
    const antiraid = await aplicarAntiraidMencoes(message).catch(() => null);
    if (antiraid?.apagou) return;

    // AFK: quem estava AFK e falou voltou; quem menciona um AFK
    // recebe o aviso curto (anti-spam dentro do módulo). Nunca
    // quebra o resto do evento.
    await processarMensagemAfk(message);

    // Responde quando mencionam a Kurova (se a automação estiver ligada)
    if (central.automacoes.mencaoEnabled && message.mentions.has(message.client.user)) {
      const respostas = respostasMencao(message.guild.id);
      const resposta = respostas[Math.floor(Math.random() * respostas.length)];
      await message.reply(resposta);
    }

    // Registra a mensagem para o /userinfo (últimas mensagens)
    registrarMensagem(message.author.id, {
      conteudo: message.content,
      canalId: message.channelId,
      canalNome: message.channel?.name ?? 'DM',
    });

    // Conta TODA mensagem (sem cooldown) e dá XP (com cooldown de 60s),
    // tudo por servidor: o XP de um servidor não aparece no outro.
    // XP desligado na central = sem ganho novo (o XP antigo fica salvo).
    contarMensagem(message.guild.id, message.author.id);
    if (!central.gerais.xpEnabled) return;
    const res = addXp(message.guild.id, message.author.id);
    if (res?.subiu) {
      if (!central.automacoes.levelUpEnabled) return;
      const destino = await resolverCanalLevelUp(message.guild, central, message.channel);
      await destino.send(
        `${emojiText('festa')} Parabéns <@${message.author.id}>! Você subiu para o **nível ${res.perfil.nivel}**!`,
      ).catch(() => {});
    }
  },
};

// Canal da mensagem de level-up: o configurado, senão o canal de
// avisos de Notificações, senão o canal onde a pessoa escreveu.
async function resolverCanalLevelUp(guild, central, canalMensagem) {
  const id = central.automacoes.levelUpChannelId ?? central.notificacoes.canalId;
  if (id) {
    const canal = guild.channels.cache.get(id) ?? await guild.channels.fetch(id).catch(() => null);
    if (canal?.isTextBased?.()) return canal;
  }
  return canalMensagem;
}
