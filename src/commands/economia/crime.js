// /crime: golpe no jogo com cooldown de 1h. Sucesso (55%) rende
// 50–300 moedas; falha cobra multa de 50–150 da carteira (clamp) e
// prende por 15 minutos (sem crime nem roubo). O banco é intocável.
// Lógica em systems/economia/atividades.js.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { cometerCrime, linhaSaldo, painel, tempoRestanteLongo } = require('../../systems/economia/atividades');

module.exports = {
  data: new SlashCommandBuilder().setName('crime').setDescription('Tente um golpe no jogo e ganhe moedas'),
  async execute(interaction) {
    const r = cometerCrime({
      userId: interaction.user.id,
      guildId: interaction.guildId,
      sistemaId: interaction.client.user.id,
    });
    const nome = nomeMoeda(interaction.guildId);
    if (!r.ok) {
      const texto = r.motivo === 'preso'
        ? `Você está preso! Saia da prisão em **${tempoRestanteLongo(r.faltaMs)}** para tentar outro golpe.`
        : `A poeira ainda não baixou. Tente outro golpe em **${tempoRestanteLongo(r.faltaMs)}**.`;
      const container = painel({
        emoji: 'cadeado',
        titulo: 'Crime - Kurova',
        texto,
        lembrete: { comando: 'crime', userId: interaction.user.id },
        rodape: 'O banco guarda suas moedas a salvo de multas e roubos: use /depositar.',
      });
      return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    }
    const container = r.sucesso
      ? painel({
        emoji: 'cadeado_aberto',
        titulo: 'Crime - Kurova',
        texto: `${interaction.user} ${r.texto}`,
        linhas: [
          `${emojiText('mais')} **+${formatar(r.valor)}** ${emojiText('moeda')} ${nome}`,
          linhaSaldo(r.antes, r.depois, interaction.guildId),
        ],
        lembrete: { comando: 'crime', userId: interaction.user.id },
        rodape: 'Próximo golpe em 1h • Guarde no banco para proteger do /roubar: use /depositar',
      })
      : painel({
        emoji: 'cadeado',
        titulo: 'Crime - Kurova',
        texto: `${interaction.user} ${r.texto}`,
        linhas: [
          `${emojiText('dinheiro')} **Multa:** -${formatar(r.valor)} ${nome}${r.clamp ? ' (tudo que havia na carteira)' : ''}`,
          linhaSaldo(r.antes, r.depois, interaction.guildId),
        ],
        lembrete: { comando: 'crime', userId: interaction.user.id },
        rodape: 'Preso por 15 minutos: sem /crime e sem /roubar até sair.',
      });
    return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};
