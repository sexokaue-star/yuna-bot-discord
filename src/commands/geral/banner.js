// /banner — banner personalizado do seu /perfil (só no /perfil; os
// outros cartões continuam no tema). 150 moedas da carteira por
// banner NOVO, cooldown de 1h entre mudanças. Remover (volta ao
// tema) e reaplicar um banner já salvo é grátis e sem cooldown.
// Caminhos: /banner imagem (anexo direto no comando — o confiável),
// /banner url <link> e /banner enviar (manda a imagem no chat e o
// bot apaga a mensagem depois de reconhecer a imagem).
// A cobrança acontece DEPOIS do upload para o GitHub (banner.js):
// se o upload falhar, nada é debitado. Antes de debitar, sempre
// passa pela confirmação, com saldo e cooldown revalidados na hora.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { formatar, getCarteira } = require('../../database/economy');
const { emojiText } = require('../../utils/emojis');
const {
  PRECO_BANNER,
  validarImagem,
  baixarImagem,
  podeDefinir,
  formatarTempoRestante,
  criarPendente,
} = require('../../systems/loja/banner');
const { containerConfirmarBanner } = require('../../systems/loja/painel');

const MOTIVOS_VALIDACAO = {
  vazio: 'Não consegui ler essa imagem.',
  grande_demais: 'A imagem tem no máximo 5MB.',
  tipo_invalido: 'Só vale PNG, JPG ou WEBP de verdade.',
  imagem_invalida: 'Não consegui ler essa imagem — o arquivo parece corrompido.',
  dimensoes_pequenas: 'A imagem é pequena demais: no mínimo 800×200.',
  dimensoes_grandes: 'A imagem é grande demais: no máximo 4000×4000.',
  baixar_falhou: 'Não consegui baixar essa imagem — confere o link e tenta de novo.',
};

function erroValidacao(interaction, motivo, info = null) {
  const detalhe = motivo === 'dimensoes_pequenas' && info
    ? ` A sua tem ${info.largura}×${info.altura}.`
    : motivo === 'dimensoes_grandes' && info
      ? ` A sua tem ${info.largura}×${info.altura}.`
      : '';
  return interaction.editReply({
    content: `${emojiText('status_off')} ${MOTIVOS_VALIDACAO[motivo] ?? 'Essa imagem não vale.'}${detalhe}`,
  }).catch(() => {});
}

// Baixa e valida a imagem, checa cooldown e saldo e mostra a
// confirmação. `aviso` (opcional) vai para o rodapé do painel —
// ex.: quando o bot não conseguiu apagar a mensagem do usuário.
async function processarFonte(interaction, fonteUrl, aviso = null) {
  const userId = interaction.user.id;
  const baixado = await baixarImagem(fonteUrl);
  if (!baixado.ok) {
    await erroValidacao(interaction, baixado.motivo);
    return;
  }
  const valido = validarImagem(baixado.buffer);
  if (!valido.ok) {
    await erroValidacao(interaction, valido.motivo, valido);
    return;
  }
  const cooldown = podeDefinir(userId);
  if (!cooldown.ok) {
    await interaction.editReply({
      content: `${emojiText('relogio')} Calma! Você só pode trocar o banner de novo em **${formatarTempoRestante(cooldown.faltaMs)}**. Remover o banner atual é grátis — usa /banner remover.`,
    }).catch(() => {});
    return;
  }
  const carteira = getCarteira(userId);
  if (carteira.moedas < PRECO_BANNER) {
    await interaction.editReply({
      content: `${emojiText('status_off')} O banner custa **${formatar(PRECO_BANNER)} moedas** e você só tem **${formatar(carteira.moedas)}** na carteira.`,
    }).catch(() => {});
    return;
  }
  const ts = criarPendente(userId, { fonteUrl, tipo: valido.tipo });
  await interaction.editReply({
    components: [containerConfirmarBanner(userId, {
      largura: valido.largura,
      altura: valido.altura,
      bytes: valido.bytes,
      aviso,
    }, ts)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('banner')
    .setDescription('🖼️ Banner personalizado do seu /perfil — 150 moedas por mudança')
    .addSubcommand((s) => s
      .setName('imagem')
      .setDescription('Anexa a imagem direto no comando')
      .addAttachmentOption((o) => o.setName('imagem').setDescription('A imagem do banner (PNG, JPG ou WEBP, até 5MB)').setRequired(true)))
    .addSubcommand((s) => s
      .setName('url')
      .setDescription('Usa uma imagem por link')
      .addStringOption((o) => o.setName('link').setDescription('O link direto da imagem').setRequired(true)))
    .addSubcommand((s) => s
      .setName('enviar')
      .setDescription('Envia a imagem no chat — o bot apaga a sua mensagem depois'))
    .addSubcommand((s) => s
      .setName('remover')
      .setDescription('Remove o banner personalizado (grátis, volta ao tema)')),
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const userId = interaction.user.id;

    // Remover é grátis e não entra no cooldown.
    if (sub === 'remover') {
      const { removerBanner } = require('../../systems/loja/banner');
      const res = removerBanner(userId);
      if (!res.ok) {
        await interaction.reply({
          content: `${emojiText('status_off')} Você não tem nenhum banner personalizado ativo — o /perfil já está usando o banner do tema.`,
          ephemeral: true,
        });
        return;
      }
      await interaction.reply({
        content: `${emojiText('status_on')} Banner removido! Seu /perfil voltou a usar o banner do tema. O arquivo salvo continua guardado — dá pra usar de novo de graça pelo /inventario.`,
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    // Anexo direto no comando: o caminho confiável.
    if (sub === 'imagem') {
      const anexo = interaction.options.getAttachment('imagem');
      if (!anexo?.url) {
        await interaction.editReply({ content: `${emojiText('status_off')} Anexa uma imagem no comando.` }).catch(() => {});
        return;
      }
      await processarFonte(interaction, anexo.url);
      return;
    }

    // Link direto: baixa, valida e confirma.
    if (sub === 'url') {
      const link = interaction.options.getString('link');
      if (!/^https?:\/\//i.test(link ?? '')) {
        await interaction.editReply({ content: `${emojiText('status_off')} Esse link não vale — manda um link direto começando com http:// ou https://.` }).catch(() => {});
        return;
      }
      await processarFonte(interaction, link);
      return;
    }

    // Enviar no chat: coletor de 60s aguardando a próxima mensagem
    // do usuário com anexo. Só precisa do anexo — não do conteúdo
    // da mensagem — então funciona mesmo sem o Message Content
    // Intent habilitado no Developer Portal.
    if (sub === 'enviar') {
      await interaction.editReply({
        content: `${emojiText('quadro')} Manda a imagem aqui no chat em até **60 segundos** — assim que eu reconhecer a imagem, **apago a sua mensagem** e mostro a confirmação.\n-# PNG, JPG ou WEBP, até 5MB, no mínimo 800×200.`,
      }).catch(() => {});
      let resolvido = false;
      const coletor = interaction.channel.createMessageCollector({
        filter: (m) => m.author.id === userId && m.attachments.size > 0,
        max: 1,
        time: 60_000,
      });
      coletor.on('collect', async (msg) => {
        resolvido = true;
        const anexo = msg.attachments.first();
        const baixado = await baixarImagem(anexo.url);
        if (!baixado.ok) {
          await interaction.editReply({
            content: `${emojiText('status_off')} ${MOTIVOS_VALIDACAO[baixado.motivo] ?? 'Não consegui ler essa imagem.'} Manda outra com /banner enviar.`,
          }).catch(() => {});
          return;
        }
        const valido = validarImagem(baixado.buffer);
        if (!valido.ok) {
          await erroValidacao(interaction, valido.motivo, valido);
          return;
        }
        // Imagem reconhecida: apaga a mensagem do usuário. Sem
        // permissão (ou em DM, onde o bot não apaga mensagem de
        // outra pessoa), avisa na confirmação — o banner segue.
        let aviso = null;
        try {
          await msg.delete();
        } catch {
          aviso = 'Não consegui apagar a sua mensagem (falta permissão), mas a imagem foi reconhecida.';
        }
        await processarFonte(interaction, anexo.url, aviso);
      });
      coletor.on('end', async (coletadas) => {
        if (resolvido || coletadas.size > 0) return;
        await interaction.editReply({
          content: `${emojiText('relogio')} Tempo esgotado — nenhuma imagem chegou em 60 segundos. Tenta de novo com /banner enviar, ou anexa direto com /banner imagem.`,
        }).catch(() => {});
      });
      return;
    }
  },
};
