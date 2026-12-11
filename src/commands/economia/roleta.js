// /roleta: aposta da carteira no vermelho, preto ou verde.
// Vermelho/preto pagam 2×, verde paga 14×, com as probabilidades
// justas da roleta europeia (18/37, 18/37, 1/37) sorteadas de
// verdade. Aposta de 10 a 10.000. Lógica em systems/economia.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { ROLETA, girarRoleta, linhaSaldo, painel } = require('../../systems/economia/atividades');

const ROTULO_COR = { vermelho: 'vermelho', preto: 'preto', verde: 'verde' };

module.exports = {
  data: new SlashCommandBuilder()
    .setName('roleta')
    .setDescription('Aposte moedas no vermelho, preto ou verde')
    .addIntegerOption((o) => o
      .setName('valor')
      .setDescription(`Quanto apostar (${ROLETA.apostaMin} a ${ROLETA.apostaMax} moedas da carteira)`)
      .setMinValue(ROLETA.apostaMin)
      .setMaxValue(ROLETA.apostaMax)
      .setRequired(true))
    .addStringOption((o) => o
      .setName('cor')
      .setDescription('Cor da aposta: vermelho e preto pagam 2×, verde paga 14×')
      .addChoices(
        { name: 'Vermelho (2×)', value: 'vermelho' },
        { name: 'Preto (2×)', value: 'preto' },
        { name: 'Verde (14×)', value: 'verde' },
      )
      .setRequired(true)),
  async execute(interaction) {
    const valor = interaction.options.getInteger('valor', true);
    const cor = interaction.options.getString('cor', true);
    const nome = nomeMoeda(interaction.guildId);
    const r = girarRoleta({
      userId: interaction.user.id,
      valor,
      cor,
      guildId: interaction.guildId,
      sistemaId: interaction.client.user.id,
    });
    if (!r.ok) {
      const texto = r.motivo === 'saldo-insuficiente'
        ? `Saldo insuficiente: você tem **${formatar(r.antes)}** ${nome} na carteira e tentou apostar **${formatar(valor)}**.`
        : `A aposta precisa ser de **${formatar(ROLETA.apostaMin)}** a **${formatar(ROLETA.apostaMax)}** ${nome}.`;
      const container = painel({
        emoji: 'alvo',
        titulo: 'Roleta - Kurova',
        texto,
        rodape: 'A aposta sai da carteira. Saque do banco com /sacar se precisar.',
      });
      return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    }
    const ponto = { vermelho: 'ponto_vermelho', preto: 'alvo', verde: 'ponto_verde' }[r.corSorteada];
    const container = painel({
      emoji: 'alvo',
      titulo: 'Roleta - Kurova',
      texto: r.ganhou
        ? `${interaction.user} apostou **${formatar(r.aposta)}** ${nome} no **${ROTULO_COR[r.corApostada]}** e ganhou!`
        : `${interaction.user} apostou **${formatar(r.aposta)}** ${nome} no **${ROTULO_COR[r.corApostada]}** e perdeu.`,
      linhas: [
        `${emojiText(ponto)} **Saiu:** ${r.numero} (${ROTULO_COR[r.corSorteada]})`,
        r.ganhou
          ? `${emojiText('mais')} **Pagamento:** +${formatar(r.pagamento)} ${nome} (lucro de ${formatar(r.delta)})`
          : `${emojiText('dinheiro')} **Perda:** -${formatar(r.aposta)} ${nome}`,
        linhaSaldo(r.antes, r.depois, interaction.guildId),
      ],
      rodape: 'Vermelho e preto pagam 2× • Verde (o zero) paga 14×',
    });
    return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};
