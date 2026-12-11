// /trabalhar reformulado (sistema de profissões RPG):
// trabalha na profissão escolhida em /trabalhos (padrão: Organizador
// de Estoque), mostra um GIF escuro da profissão (catálogo em
// systems/jobs/gifs, URL do Giphy na media gallery) enquanto o turno
// rola e depois apresenta o resultado com o que ganhou, o saldo antes
// e depois e o horário. O trabalho também dá +10 XP no servidor.
// - Nível mínimo e cooldown consultados no banco (por servidor).
// - Cooldown: 1h compartilhado entre as profissões.
// - O pagamento é idempotente pelo ID da interação: se a mesma
//   interação for processada duas vezes, só paga uma.
// YUNA_TRABALHO_MS existe só para os testes encurtarem o turno.
const {
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SlashCommandBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { addXpQuantidade } = require('../../database/levels');
const { escolherGif } = require('../../systems/jobs/gifs');
const {
  cenarioAleatorio,
  pagarTrabalho,
  podeTrabalhar,
  recompensaAleatoria,
  tempoRestante,
} = require('../../systems/jobs/rewards');
const store = require('../../systems/jobs/store');
const { iconeProfissao } = require('../../systems/jobs/professions');
const { emojiText } = require('../../utils/emojis');
const { botaoLembrete } = require('../../utils/lembretes');

const DURACAO_TURNO_MS = Number(process.env.YUNA_TRABALHO_MS) || 8000;
const XP_POR_TURNO = 10;

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function containerTrabalhando(interaction, cfg, gifUrl) {
  const container = new ContainerBuilder();
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${iconeProfissao(cfg)} ${cfg.nome}`),
        new TextDisplayBuilder().setContent(`${interaction.user} está trabalhando...`),
      )
      .setThumbnailAccessory(
        new ThumbnailBuilder().setURL(interaction.user.displayAvatarURL({ size: 128 })),
      ),
  );
  if (gifUrl) {
    container.addSeparatorComponents(new SeparatorBuilder());
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(gifUrl),
      ),
    );
  }
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`-# O turno dura alguns segundos. Aguarde ${emojiText('relogio')}`),
  );
  return container;
}

function containerResultado(interaction, cfg, cenario, gifUrl, resultado, subiuNivel, nivel, nome = 'moedas', xpGanho = XP_POR_TURNO) {
  const agora = Math.floor(Date.now() / 1000);
  const container = new ContainerBuilder();
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${iconeProfissao(cfg)} ${cfg.nome}`),
        new TextDisplayBuilder().setContent(`${interaction.user} ${cenario} e ganhou **${formatar(resultado.recompensa)} ${nome}**!`),
      )
      .setThumbnailAccessory(
        new ThumbnailBuilder().setURL(interaction.user.displayAvatarURL({ size: 128 })),
      ),
  );
  if (gifUrl) {
    container.addSeparatorComponents(new SeparatorBuilder());
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(gifUrl),
      ),
    );
  }
  container.addSeparatorComponents(new SeparatorBuilder());
  const linhas = [
    `**Recompensa:** ${formatar(resultado.recompensa)} ${nome} ${emojiText('moeda')}`,
    `**Saldo:** ${formatar(resultado.saldoAntes)} → **${formatar(resultado.saldoDepois)}** ${nome}`,
  ];
  // XP desligado no servidor: ganho 0 e a linha de XP não aparece.
  if (xpGanho > 0) linhas.push(`**XP:** +${xpGanho} ${emojiText('estrela')}`);
  linhas.push(`**Concluído às:** <t:${agora}:T>`);
  if (subiuNivel) linhas.push(`**Você subiu para o nível ${nivel}!** ${emojiText('estrela')}`);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `-# ${emojiText('relogio')} Próximo turno em ${tempoRestante(resultado.cooldownSegundos * 1000)} • Troque de profissão com /trabalhos`,
    ),
  );
  if (interaction.user?.id) {
    container.addActionRowComponents(botaoLembrete('trabalhar', interaction.user.id));
  }
  return container;
}

module.exports = {
  data: new SlashCommandBuilder().setName('trabalhar').setDescription('Trabalhe na sua profissão e ganhe moedas'),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: `${emojiText('status_off')} O /trabalhar só funciona dentro de um servidor.`, flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.deferReply();

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    const estado = podeTrabalhar(guildId, userId);
    if (!estado.pode && estado.motivo === 'nivel') {
      // Mesmo padrão do cooldown: aviso só para quem usou o comando.
      try { await interaction.deleteReply(); } catch { /* já apagada */ }
      await interaction.followUp({
        content: `${emojiText('cadeado')} Sua profissão **${estado.profissao.nome}** exige nível **${estado.nivelMin}** e você está no nível **${estado.nivel}**. Escolha outra profissão em /trabalhos.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (!estado.pode && estado.motivo === 'cooldown') {
      // O aviso de cooldown é só para quem usou o comando: apaga a
      // resposta pública do defer e manda efêmero.
      try { await interaction.deleteReply(); } catch { /* já apagada */ }
      await interaction.followUp({
        content: `${emojiText('maleta')} Você já trabalhou! Descanse **${tempoRestante(estado.faltaMs)}** ${emojiText('relogio')} e volte depois.`,
        components: [botaoLembrete('trabalhar', userId)],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const cfg = estado.profissao;
    const cenario = cenarioAleatorio(cfg);
    const registro = store.getRegistroOuNovo(guildId, userId);
    const gif = escolherGif(cfg.id, registro.ultimoGif);
    if (gif) {
      registro.ultimoGif = gif.nome;
      store.saveRegistro(guildId, userId, registro);
    }

    try {
      await interaction.editReply({
        components: [containerTrabalhando(interaction, cfg, gif?.url)],
        flags: MessageFlags.IsComponentsV2,
      });
    } catch {
      // Discord recusou a URL do GIF: segue sem imagem.
      await interaction.editReply({
        components: [containerTrabalhando(interaction, cfg, null)],
        flags: MessageFlags.IsComponentsV2,
      });
    }

    await esperar(DURACAO_TURNO_MS);

    const recompensa = recompensaAleatoria(cfg);
    const resultado = pagarTrabalho({
      guildId,
      userId,
      profissaoId: cfg.id,
      recompensa,
      interactionId: interaction.id,
    });
    const xp = addXpQuantidade(guildId, userId, XP_POR_TURNO);

    const nome = nomeMoeda(guildId);
    try {
      await interaction.editReply({
        components: [containerResultado(interaction, cfg, cenario, gif?.url, resultado, xp.subiu, xp.perfil.nivel, nome, xp.ganho)],
        flags: MessageFlags.IsComponentsV2,
      });
    } catch {
      // URL do GIF recusada: tenta o mesmo resultado sem o GIF. Se
      // nem assim editar, o pagamento já foi feito: avisa por
      // follow-up em texto para o resultado não se perder.
      const editouSemGif = await interaction.editReply({
        components: [containerResultado(interaction, cfg, cenario, null, resultado, xp.subiu, xp.perfil.nivel, nome, xp.ganho)],
        flags: MessageFlags.IsComponentsV2,
      }).then(() => true).catch(() => false);
      if (editouSemGif) return;
      await interaction.followUp({
        content: `${iconeProfissao(cfg)} Você ${cenario} e ganhou **${formatar(resultado.recompensa)} ${nome}** ${emojiText('moeda')}! Saldo atual: **${formatar(resultado.saldoDepois)} ${nome}**.`,
        components: [botaoLembrete('trabalhar', userId)],
      }).catch(() => {});
    }
  },
  containerResultado,
  containerTrabalhando,
};
