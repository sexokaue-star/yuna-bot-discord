// /sacar (YUNA BANK): tira moedas do banco para a carteira.
// Interface premium em Components V2: cabeçalho YUNA BANK, cartão de
// destaque com o valor sacado e os dois saldos atualizados lado a lado.
// A lógica econômica NÃO mudou: getCarteira → banco < valor? erro
// efêmero sem alterar nada → addBanco(-valor) → addMoedas(+valor) →
// relê os saldos. Valores inválidos já são barrados pelo minValue(1)
// do comando (e por uma guarda extra aqui).
// REGRA CRÍTICA: Section SEMPRE precisa de accessory (miniatura ou
// botão) — o cabeçalho só usa Section quando há avatar do usuário;
// sem avatar, usa TextDisplay direto (o toJSON do Section quebra
// sem accessory).
const {
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SlashCommandBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { addBanco, addMoedas, formatar, getCarteira } = require('../../database/economy');
const { getCorPainel, nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { responderCartaoBanco } = require('../../systems/economia/cartaoBanco');
const { getVisualUsuario } = require('../../systems/loja/store');

// Um "cartão": ícone + valor em destaque + legenda pequena (mesmo
// padrão do /serverinfo V2).
function cartao(icone, valor, rotulo) {
  return `${icone} **${valor}** ${rotulo}`;
}

// Célula da coluna esquerda: igual ao cartão, com preenchimento para a
// segunda coluna começar sempre no mesmo ponto. O preenchimento é
// calculado pelo comprimento VISÍVEL (sem o markup do emoji), não pelo
// tamanho da string.
function celulaEsq(icone, valor, rotulo) {
  const raw = cartao(icone, valor, rotulo);
  const vis = 2 + 1 + String(valor).length + 1 + rotulo.length;
  return raw + ' '.repeat(Math.max(2, 24 - vis));
}

function containerSacar({ usuario, valor, carteira, banco, nomeMoeda: nome = 'moedas', guildId = null }) {
  // Fallback de texto do cartão PNG: acento = cor dos painéis do
  // servidor (roxo por padrão), nunca roxo fixo.
  const container = new ContainerBuilder().setAccentColor(getCorPainel(guildId));
  const avatar = usuario.displayAvatarURL?.({ size: 128 }) ?? null;

  // Cabeçalho YUNA BANK: ícone de banco + operação concluída.
  const cabecalho = [
    new TextDisplayBuilder().setContent(`# ${emojiText('banco')} YUNA BANK`),
    new TextDisplayBuilder().setContent(`${emojiText('status_on')} Saque concluído`),
  ];
  if (avatar) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(...cabecalho)
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar)),
    );
  } else {
    container.addTextDisplayComponents(...cabecalho);
  }
  container.addSeparatorComponents(new SeparatorBuilder());

  // Cartão de destaque: valor sacado (dinâmico) + confirmação.
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`## ${emojiText('moeda')} +${formatar(valor)} ${nome}`),
    new TextDisplayBuilder().setContent('Saque realizado com sucesso!'),
  );
  container.addSeparatorComponents(new SeparatorBuilder());

  // Saldos atualizados, lado a lado.
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      celulaEsq(emojiText('maleta'), `${formatar(carteira)} ${nome}`, 'Carteira')
      + cartao(emojiText('banco'), `${formatar(banco)} ${nome}`, 'Banco'),
    ),
  );
  return container;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sacar')
    .setDescription('💳 Tire do banco')
    .addIntegerOption((o) => o.setName('valor').setDescription('Quanto sacar').setRequired(true).setMinValue(1)),
  async execute(interaction) {
    const valor = interaction.options.getInteger('valor');
    if (!Number.isInteger(valor) || valor < 1) {
      return interaction.reply({ content: `${emojiText('status_off')} O valor precisa ser um número inteiro maior que zero.`, flags: MessageFlags.Ephemeral });
    }
    const nome = nomeMoeda(interaction.guildId);
    const carteira = getCarteira(interaction.user.id);
    if (carteira.banco < valor) {
      return interaction.reply({ content: `${emojiText('status_off')} Você só tem **${formatar(carteira.banco)} ${nome}** no banco.`, flags: MessageFlags.Ephemeral });
    }
    addBanco(interaction.user.id, -valor);
    const total = addMoedas(interaction.user.id, valor);
    const atual = getCarteira(interaction.user.id);
    // Resposta em cartão PNG (estilo Canva): o painel de texto
    // quebrava no celular. Defer primeiro — gerar o cartão pode
    // passar dos 3s. Se o cartão falhar, o painel de texto vira
    // fallback (containerSacar) — a operação já foi concluída.
    await interaction.deferReply();
    const visual = getVisualUsuario(interaction.user.id);
    await responderCartaoBanco(interaction, {
      operacao: 'saque',
      valor,
      carteira: total,
      banco: atual.banco,
      containerFallback: containerSacar({ usuario: interaction.user, valor, carteira: total, banco: atual.banco, nomeMoeda: nome, guildId: interaction.guildId }),
      tema: visual.tema,
      mostrarYuna: visual.mostrarYuna,
      nomeMoeda: nome,
    });
  },
  containerSacar,
};
