// Evento: interações da Loja (/loja, /inventario, /bio).
// Arquivo separado do interactionCreate.js: o discord.js chama TODOS
// os listeners de InteractionCreate, então este só trata os customIds
// dele (btn_loja_* e btn_inv_*) e ignora o resto.
// A compra passa por confirmação: o botão Comprar mostra o painel
// de confirmação (com o preço e o saldo antes/depois); o Confirmar
// revalida o saldo e executa a compra num bloco síncrono — se a
// pessoa já comprou ou ficou sem saldo no meio do caminho, nada é
// debitado. A confirmação expira em 5 minutos.
// REGRA: as mensagens da loja são Components V2 (IsComponentsV2).
// Ao EDITAR uma mensagem V2, o Discord PROÍBE o campo `content`
// (erro 50035) — por isso todo editReply/update aqui usa container
// V2, nunca `content`. Só `reply`/`followUp` (mensagem nova) usam
// `content`. Após deferUpdate, um erro precisa de resposta visível,
// nunca falhar em silêncio.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  TextDisplayBuilder,
} = require('discord.js');
const { formatar } = require('../database/economy');
const { emojiText, emojiOption } = require('../utils/emojis');
const { getTema } = require('../systems/loja/temas');
const {
  BIO_MAX,
  getLojaUser,
  comprarTema,
  equiparTema,
  desequiparTema,
  setMostrarYuna,
  setBio,
  removerBio,
} = require('../systems/loja/store');
const {
  PRECO_BANNER,
  baixarImagem,
  validarImagem,
  enviarBanner,
  aplicarBannerNovo,
  consumirPendente,
  removerBanner,
  reaplicarBanner,
  formatarTempoRestante,
} = require('../systems/loja/banner');
const {
  containerLoja,
  containerConfirmarCompra,
  containerInventario,
  containerTexto,
} = require('../systems/loja/painel');

const CONFIRMAR_TTL_MS = 5 * 60 * 1000;

// Container de erro/resultado com um botão "Voltar à loja".
function containerResultado(texto, temaId = null) {
  const container = new ContainerBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(texto),
  );
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('btn_loja_voltar')
      .setLabel('Voltar à loja')
      .setEmoji(emojiOption('presente'))
      .setStyle(ButtonStyle.Secondary),
  );
  if (temaId) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_loja_equipar:${temaId}`)
        .setLabel('Equipar agora')
        .setEmoji(emojiOption('quadro'))
        .setStyle(ButtonStyle.Primary),
    );
  }
  container.addActionRowComponents(row);
  return container;
}

async function atualizarLoja(interaction) {
  await interaction.update({
    components: [containerLoja(interaction.user.id)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

async function atualizarInventario(interaction) {
  await interaction.update({
    components: [containerInventario(interaction.user.id)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      // ---- Botões da loja e do inventário ----
      if (interaction.isButton()) {
        const [acao, ...resto] = interaction.customId.split(':');

        // Abrir a confirmação de compra (painel efêmero da /loja).
        if (acao === 'btn_loja_comprar') {
          const tema = getTema(resto[0]);
          if (!tema || resto[0] === 'padrao') return;
          await interaction.update({
            components: [containerConfirmarCompra(interaction.user.id, tema, Date.now())],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }

        // Confirmar a compra: dono, expiração, saldo revalidado.
        if (acao === 'btn_loja_confirmar') {
          const [userId, temaId, ts] = resto;
          if (interaction.user.id !== userId) {
            await interaction.reply({ content: 'Essa compra é de outra pessoa.', ephemeral: true });
            return;
          }
          const tema = getTema(temaId);
          if (!tema || temaId === 'padrao') {
            await interaction.update({
              components: [containerResultado(`${emojiText('status_off')} Esse tema não existe mais.`)],
              flags: MessageFlags.IsComponentsV2,
            });
            return;
          }
          if (Date.now() - Number(ts) > CONFIRMAR_TTL_MS) {
            await interaction.update({
              components: [containerResultado(`${emojiText('relogio')} Essa confirmação expirou. Abre a /loja de novo pra comprar.`)],
              flags: MessageFlags.IsComponentsV2,
            });
            return;
          }
          const res = comprarTema(userId, temaId);
          if (!res.ok) {
            const texto = res.motivo === 'ja_possui'
              ? `${emojiText('status_off')} Você já tem o tema **${tema.nome}**!`
              : res.motivo === 'sem_saldo'
                ? `${emojiText('status_off')} Você precisa de **${formatar(res.preco)} moedas** e só tem **${formatar(res.saldo)}** na carteira.`
                : `${emojiText('status_off')} Não consegui concluir essa compra.`;
            await interaction.update({
              components: [containerResultado(texto)],
              flags: MessageFlags.IsComponentsV2,
            });
            return;
          }
          await interaction.update({
            components: [containerResultado(
              `${emojiText('status_on')} Você comprou o tema **${tema.nome}** por **${formatar(tema.preco)} moedas**!\nSua carteira agora tem **${formatar(res.saldoDepois)} moedas**.`,
              temaId,
            )],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }

        // Cancelar a confirmação: volta para a loja.
        if (acao === 'btn_loja_cancelar' || acao === 'btn_loja_voltar') {
          await atualizarLoja(interaction);
          return;
        }

        // Equipar um tema possuído (botão da /loja).
        if (acao === 'btn_loja_equipar') {
          const res = equiparTema(interaction.user.id, resto[0]);
          if (!res.ok) {
            await interaction.update({
              components: [containerResultado(`${emojiText('status_off')} Você ainda não tem esse tema — compra ele primeiro na /loja.`)],
              flags: MessageFlags.IsComponentsV2,
            });
            return;
          }
          await atualizarLoja(interaction);
          return;
        }

        // ---- Inventário: equipar / desequipar / Yuna / bio ----
        if (acao === 'btn_inv_equipar') {
          const res = equiparTema(interaction.user.id, resto[0]);
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Você ainda não tem esse tema.`, ephemeral: true });
            return;
          }
          await atualizarInventario(interaction);
          return;
        }
        if (acao === 'btn_inv_desequipar') {
          desequiparTema(interaction.user.id);
          await atualizarInventario(interaction);
          return;
        }
        if (acao === 'btn_inv_yuna') {
          const atual = getLojaUser(interaction.user.id).mostrarYuna;
          const ligado = setMostrarYuna(interaction.user.id, !atual);
          await interaction.update({
            components: [containerInventario(interaction.user.id)],
            flags: MessageFlags.IsComponentsV2,
          }).catch(async () => {
            await interaction.followUp({
              content: `${emojiText('status_on')} Yuna no fundo dos cartões: **${ligado ? 'ligada' : 'desligada'}**.`,
              ephemeral: true,
            }).catch(() => {});
          });
          return;
        }
        if (acao === 'btn_inv_bio') {
          const modal = new ModalBuilder()
            .setCustomId('modal_inv_bio')
            .setTitle('Definir bio');
          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('bio')
                .setLabel('A sua frase (até 100 caracteres)')
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
                .setMaxLength(BIO_MAX),
            ),
          );
          await interaction.showModal(modal);
          return;
        }
        if (acao === 'btn_inv_bio_remover') {
          removerBio(interaction.user.id);
          await atualizarInventario(interaction);
          return;
        }

        // ---- Banner personalizado (/banner, /inventario) ----
        // Confirmar: baixa de novo, valida, sobe para o GitHub e só
        // depois debita (bloco síncrono, revalidando tudo na hora).
        if (acao === 'btn_banner_confirmar') {
          const [userId, ts] = resto;
          if (interaction.user.id !== userId) {
            await interaction.reply({ content: 'Essa confirmação é de outra pessoa.', ephemeral: true });
            return;
          }
          const pendente = consumirPendente(userId, ts);
          if (!pendente) {
            await interaction.update({
              components: [containerTexto(`${emojiText('relogio')} Essa confirmação expirou. Manda o banner de novo com /banner.`)],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
            return;
          }
          await interaction.deferUpdate().catch(() => {});
          const falhou = async (texto) => {
            await interaction.editReply({
              components: [containerTexto(texto)],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
          };
          const baixado = await baixarImagem(pendente.fonteUrl);
          if (!baixado.ok) {
            await falhou(`${emojiText('status_off')} Não consegui baixar a imagem de novo — manda o banner de novo com /banner.`);
            return;
          }
          const valido = validarImagem(baixado.buffer);
          if (!valido.ok) {
            await falhou(`${emojiText('status_off')} Essa imagem não vale mais — manda outra com /banner.`);
            return;
          }
          const enviado = await enviarBanner(userId, baixado.buffer, valido.tipo);
          if (!enviado.ok) {
            await falhou(`${emojiText('status_off')} Não consegui salvar o banner no GitHub agora — nada foi cobrado. Tenta de novo em um pouco.`);
            return;
          }
          const res = aplicarBannerNovo(userId, enviado.url, valido.tipo);
          if (!res.ok) {
            const texto = res.motivo === 'cooldown'
              ? `${emojiText('relogio')} Calma! Você só pode trocar o banner de novo em **${formatarTempoRestante(res.faltaMs)}**. Nada foi cobrado.`
              : res.motivo === 'sem_saldo'
                ? `${emojiText('status_off')} O banner custa **${formatar(res.preco)} moedas** e você só tem **${formatar(res.saldo)}** na carteira. Nada foi cobrado.`
                : `${emojiText('status_off')} Não consegui aplicar esse banner. Nada foi cobrado.`;
            await falhou(texto);
            return;
          }
          await interaction.editReply({
            components: [containerTexto(
              `${emojiText('status_on')} Banner definido! Ele já está no topo do seu /perfil.\nSua carteira agora tem **${formatar(res.saldoDepois)} moedas**.`,
            )],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
          return;
        }

        // Cancelar a confirmação do banner.
        if (acao === 'btn_banner_cancelar') {
          await interaction.update({
            components: [containerTexto('Cancelado — nada foi cobrado e o seu banner continua o mesmo.')],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
          return;
        }

        // Inventário: como definir o banner (botão não chama slash
        // command — mostra os três caminhos do /banner).
        if (acao === 'btn_inv_banner_definir') {
          await interaction.reply({
            content: `${emojiText('quadro')} Para definir o banner do /perfil:\n• **/banner imagem** — anexa a imagem direto no comando\n• **/banner url** — usa um link direto da imagem\n• **/banner enviar** — manda a imagem no chat que eu apago depois\n\nCusta **${formatar(PRECO_BANNER)} moedas** por mudança, com cooldown de 1h. Remover é grátis.`,
            ephemeral: true,
          }).catch(() => {});
          return;
        }
        if (acao === 'btn_inv_banner_remover') {
          const res = removerBanner(interaction.user.id);
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Você não tem nenhum banner personalizado ativo.`, ephemeral: true }).catch(() => {});
            return;
          }
          await atualizarInventario(interaction);
          return;
        }
        if (acao === 'btn_inv_banner_usar') {
          const res = reaplicarBanner(interaction.user.id);
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Você não tem nenhum banner salvo para usar.`, ephemeral: true }).catch(() => {});
            return;
          }
          await atualizarInventario(interaction);
          return;
        }
        return;
      }

      // ---- Modal da bio (do /inventario) ----
      if (interaction.isModalSubmit() && interaction.customId === 'modal_inv_bio') {
        const texto = interaction.fields.getTextInputValue('bio');
        const res = setBio(interaction.user.id, texto);
        if (!res.ok) {
          const motivo = res.motivo === 'bio_longa'
            ? `A bio tem no máximo ${BIO_MAX} caracteres.`
            : res.motivo === 'bio_proibida'
              ? 'A bio não pode ter @everyone, @here nem links.'
              : 'Escreve alguma coisa pra sua bio.';
          await interaction.reply({ content: `${emojiText('status_off')} ${motivo}`, ephemeral: true }).catch(() => {});
          return;
        }
        // O modal veio do painel do inventário: atualiza o painel.
        await interaction.update({
          components: [containerInventario(interaction.user.id)],
          flags: MessageFlags.IsComponentsV2,
        }).catch(async () => {
          await interaction.reply({ content: `${emojiText('status_on')} Bio definida: “${res.bio}”`, ephemeral: true }).catch(() => {});
        });
        return;
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação da loja:', err);
      if (interaction.isButton() || interaction.isModalSubmit()) {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro na loja, tenta de novo.`, ephemeral: true }).catch(() => {});
        }
      }
    }
  },
};
