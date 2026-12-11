const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { emojiText } = require('../../utils/emojis');

// O Discord só apaga 100 mensagens por chamada e só as com menos de
// 14 dias. Para limpar até 500, o comando repete a exclusão em lotes
// de 100, com uma pausa entre eles para não bater no rate limit.
const POR_LOTE = 100;
const MAX_TOTAL = 500;
const IDADE_MAXIMA_MS = 14 * 24 * 60 * 60 * 1000; // 14 dias
const PAUSA_ENTRE_LOTES_MS = 1000;
const MAX_BUSCAS = 50; // teto ao procurar mensagens de um usuário

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

module.exports = {
  data: new SlashCommandBuilder()
    .setName('clear')
    .setDescription('🧹 Apague mensagens do canal')
    .addIntegerOption((o) =>
      o.setName('quantidade').setDescription('Quantas mensagens apagar (1 a 500)').setRequired(true).setMinValue(1).setMaxValue(MAX_TOTAL),
    )
    .addUserOption((o) => o.setName('usuario').setDescription('Apagar só as mensagens dessa pessoa').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false),
  async execute(interaction) {
    const qtd = interaction.options.getInteger('quantidade');
    const alvo = interaction.options.getUser('usuario');
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const canal = interaction.channel;
    if (!canal || typeof canal.bulkDelete !== 'function') {
      await interaction.editReply(`${emojiText('status_off')} Este comando só funciona em um canal de texto do servidor.`);
      return;
    }
    if (!canal.permissionsFor(interaction.client.user)?.has(PermissionFlagsBits.ManageMessages)) {
      await interaction.editReply(`${emojiText('status_off')} Não é possível apagar mensagens neste canal: falta a permissão "Gerenciar Mensagens".`);
      return;
    }

    let apagadas = 0;
    let antigas = 0;
    let haAntigas = false;
    try {
      if (!alvo) {
        let restante = qtd;
        while (restante > 0) {
          const lote = await canal.bulkDelete(Math.min(POR_LOTE, restante), true);
          apagadas += lote.size;
          restante -= lote.size;
          if (lote.size === 0) break; // canal vazio ou só mensagens com 14+ dias
          if (restante > 0) await esperar(PAUSA_ENTRE_LOTES_MS);
        }
        if (apagadas < qtd) {
          // Conta quantas mensagens antigas sobraram. Só é exato até 100:
          // se sobraram mais que isso, só dá pra dizer que há antigas.
          const restantes = await canal.messages.fetch({ limit: POR_LOTE });
          const velhas = [...restantes.values()].filter((m) => Date.now() - m.createdTimestamp >= IDADE_MAXIMA_MS).length;
          if (restantes.size < POR_LOTE) antigas = velhas;
          else if (velhas > 0) haAntigas = true;
        }
      } else {
        // Com filtro de usuário: busca as mensagens em lotes e apaga só as dele.
        let antesDe = null;
        let buscas = 0;
        while (apagadas < qtd && buscas < MAX_BUSCAS) {
          buscas += 1;
          const buscadas = await canal.messages.fetch({
            limit: POR_LOTE,
            ...(antesDe ? { before: antesDe } : {}),
          });
          if (buscadas.size === 0) break;
          antesDe = buscadas.last().id;
          const recentes = buscadas.filter((m) => Date.now() - m.createdTimestamp < IDADE_MAXIMA_MS);
          antigas += buscadas.size - recentes.size;
          const doAlvo = [...recentes.values()].filter((m) => m.author.id === alvo.id).slice(0, qtd - apagadas);
          if (doAlvo.length > 0) {
            const lote = await canal.bulkDelete(doAlvo, true);
            apagadas += lote.size;
            antigas += doAlvo.length - lote.size;
            await esperar(PAUSA_ENTRE_LOTES_MS);
          }
          if (buscadas.size < POR_LOTE) break; // chegou no fim do canal
          if (recentes.size === 0) break; // o resto do canal é só mensagem antiga
        }
      }
    } catch (err) {
      console.error('[clear] Falha ao apagar:', err);
      await interaction.editReply(`${emojiText('status_off')} Foram apagadas **${apagadas}** mensagens antes do erro. Tente novamente com uma quantidade menor.`);
      return;
    }

    const alvoTxt = alvo ? ` de ${alvo}` : '';
    if (apagadas === 0) {
      await interaction.editReply(`${emojiText('vassoura')} Nenhuma mensagem foi apagada: só é possível apagar mensagens com menos de 14 dias.`);
      return;
    }
    let resposta = `${emojiText('vassoura')} Apaguei **${apagadas}** ${apagadas === 1 ? 'mensagem' : 'mensagens'}${alvoTxt}.`;
    if (antigas > 0) {
      resposta += `\n-# ${antigas} ${antigas === 1 ? 'mensagem era' : 'mensagens eram'} antiga(s) demais (14+ dias) e não ${antigas === 1 ? 'pôde' : 'puderam'} ser apagadas.`;
    } else if (haAntigas) {
      resposta += '\n-# Algumas mensagens eram antigas demais (14+ dias) e não puderam ser apagadas.';
    }
    await interaction.editReply(resposta);
  },
};
