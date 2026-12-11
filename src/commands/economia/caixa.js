// /caixa: compra por 250 moedas da carteira e abre na hora.
// Prêmio aleatório de 50 a 2.000 moedas (faixas com peso) mais um
// XP pequeno que respeita o toggle por servidor. Sem prêmio de
// tema — a loja continua intacta. Lógica em systems/economia.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { CAIXA, abrirCaixa, linhaSaldo, painel } = require('../../systems/economia/atividades');

module.exports = {
  data: new SlashCommandBuilder().setName('caixa').setDescription('Compre e abra uma caixa de prêmios'),
  async execute(interaction) {
    const nome = nomeMoeda(interaction.guildId);
    const r = abrirCaixa({
      userId: interaction.user.id,
      guildId: interaction.guildId,
      sistemaId: interaction.client.user.id,
    });
    if (!r.ok) {
      const container = painel({
        emoji: 'presente',
        titulo: 'Caixa - Kurova',
        texto: `Saldo insuficiente: a caixa custa **${formatar(CAIXA.preco)}** ${nome} e você tem **${formatar(r.antes)}** na carteira.`,
        rodape: 'Junte moedas com /daily, /trabalhar, /pescar, /caçar e /minerar — ou saque do banco com /sacar.',
      });
      return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    }
    const linhas = [
      `${emojiText('dinheiro')} **Custo:** -${formatar(r.preco)} ${nome}`,
      `${emojiText('mais')} **Prêmio:** +${formatar(r.premio)} ${emojiText('moeda')} ${nome}`,
    ];
    if (r.xpGanho > 0) linhas.push(`${emojiText('estrela')} **XP:** +${r.xpGanho}${r.subiu ? ` — você subiu para o **nível ${r.nivel}**!` : ''}`);
    linhas.push(linhaSaldo(r.antes, r.depois, interaction.guildId));
    const container = painel({
      emoji: 'presente',
      titulo: 'Caixa - Kurova',
      texto: `${interaction.user} abriu uma caixa e ganhou **${formatar(r.premio)}** ${nome}!`,
      linhas,
      rodape: `A caixa custa ${formatar(CAIXA.preco)} ${nome} e o prêmio vai de 50 a 2.000`,
    });
    return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};
