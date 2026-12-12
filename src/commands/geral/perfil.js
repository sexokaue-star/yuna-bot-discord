// /perfil em imagem PNG, black premium (moldura dupla, banner,
// avatar sobrepondo, bio, barra de XP e grade 2×2 de stats). Só dados
// reais: moedas (carteira+banco), nível + XP do servidor atual
// (per-server, como o /rank — na DM usa o grupo 'DM'), sequência do
// daily e mensagens. A Kurova NÃO tem Badges nem Reps — nunca mostra.
// Se a imagem falhar, volta para o embed com os mesmos dados.
// Embaixo do cartão vai o botão Atualizar: só quem executou o
// comando regenera o cartão com dados frescos, editando a mesma
// mensagem (handler em interactionCreate.js, cooldown de 5s).
const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
} = require('discord.js');
const { formatar, getCarteira, getDailyInfo } = require('../../database/economy');
const { getPerfil, xpParaProximoNivel } = require('../../database/levels');
const { nomeMoeda } = require('../../database/config');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { getLojaUser, getVisualUsuario } = require('../../systems/loja/store');
const { getBannerAtivo } = require('../../systems/loja/banner');
const { ESPECIES, getPet, petEquipadoPerfil } = require('../../systems/pet/store');
// O require do perfilCard é preguiçoso (dentro do try): se o
// @napi-rs/canvas não instalar no Render, o comando usa o embed
// em vez de derrubar o bot inteiro no carregamento.

// Botão Atualizar do /perfil. O customId carrega o executor e o
// dono do perfil exibido — só o executor atualiza a visualização.
function botaoAtualizarPerfil(executorId, alvoId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`btn_perfil_atualizar:${executorId}:${alvoId}`)
      .setLabel('Atualizar')
      .setEmoji(emojiOption('atualizar'))
      .setStyle(ButtonStyle.Secondary),
  );
}

// Cooldown anti-spam do botão Atualizar: 5s por usuário (em
// memória; reiniciar o bot zera, sem problema).
const COOLDOWN_ATUALIZAR_MS = 5_000;
const ultimasAtualizacoes = new Map();

// Devolve quantos segundos faltam (0 = pode atualizar; já registra
// o clique). `agora` é injetável para teste.
function esperaAtualizarPerfil(userId, agora = Date.now()) {
  const ultima = ultimasAtualizacoes.get(userId) ?? 0;
  const faltaMs = COOLDOWN_ATUALIZAR_MS - (agora - ultima);
  if (faltaMs > 0) return Math.ceil(faltaMs / 1000);
  ultimasAtualizacoes.set(userId, agora);
  return 0;
}

// Monta o payload do /perfil (imagem ou embed de reserva) com os
// dados atuais de `user` no servidor `guildId`, já com o botão
// Atualizar. Usado pelo comando e pelo botão (dados frescos).
async function montarPayloadPerfil(user, guildId, executorId) {
  const c = getCarteira(user.id);
  const nome = nomeMoeda(guildId);
  const perfil = getPerfil(guildId, user.id);
  const necessario = xpParaProximoNivel(perfil.nivel);
  const daily = getDailyInfo(user.id);
  const visual = getVisualUsuario(user.id);
  const loja = getLojaUser(user.id);
  const dados = {
    moedas: c.moedas,
    banco: c.banco,
    nomeMoeda: nome,
    nivel: perfil.nivel,
    xp: perfil.xp,
    necessario,
    sequencia: daily.sequencia ?? 0,
    mensagens: perfil.mensagens ?? 0,
    bio: loja.bio,
    tema: visual.tema,
    mostrarYuna: visual.mostrarYuna,
    corFundo: visual.corFundo,
    corBarra: visual.corBarra,
    corCirculo: visual.corCirculo,
    bannerUrl: getBannerAtivo(user.id),
  };
  const components = [botaoAtualizarPerfil(executorId, user.id)];
  // Pet do dono do perfil (se tiver): linha -# no content; sem pet,
  // content fica undefined como antes. Pet EQUIPADO (botão no /pet)
  // vai desenhado no cartão PNG — aí a linha -# sai da imagem para
  // não duplicar (no embed de reserva ela fica, com o campo Pet).
  const pet = getPet(user.id);
  const especiePet = pet ? (ESPECIES[pet.especie]?.nome ?? pet.especie) : null;
  const emojiPet = pet ? emojiText(ESPECIES[pet.especie]?.emoji ?? 'pata') : null;
  const linhaPet = pet ? `-# ${emojiPet} Pet: **${pet.nome}** (${especiePet}) • nível ${pet.nivel}` : undefined;
  const equipado = petEquipadoPerfil(pet);
  if (pet && equipado) {
    dados.pet = {
      nome: pet.nome,
      nivel: pet.nivel,
      especie: especiePet,
      emojiArquivo: `yuna_${ESPECIES[pet.especie]?.emoji ?? 'pata'}.png`,
    };
  }
  try {
    const perfilCard = require('../../utils/perfilCard');
    const buffer = await perfilCard.gerarCardPerfil(user, dados);
    const anexo = new AttachmentBuilder(buffer, { name: 'perfil.png' });
    return { content: equipado ? undefined : linhaPet, files: [anexo], embeds: [], components };
  } catch (err) {
    console.error('[perfil] Não consegui gerar a imagem, usando embed:', err.message);
    const embed = new EmbedBuilder()
      .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
      .setTitle(`${emojiText('coracao')} Perfil de ${user.tag}`)
      .setThumbnail(user.displayAvatarURL())
      .setDescription(dados.bio ?? 'Use /bio definir para alterar esta frase.')
      .addFields(
        { name: nome.charAt(0).toUpperCase() + nome.slice(1), value: `${formatar(c.moedas + c.banco)} (carteira ${formatar(c.moedas)} + banco ${formatar(c.banco)})`, inline: true },
        { name: 'Nível', value: `${perfil.nivel} (${perfil.xp} / ${necessario} XP)`, inline: true },
        { name: 'Sequência do daily', value: `${daily.sequencia ?? 0} ${daily.sequencia === 1 ? 'dia' : 'dias'}`, inline: true },
        { name: 'Mensagens', value: String(perfil.mensagens ?? 0), inline: true },
        { name: 'Tema', value: visual.tema.nome, inline: true },
      );
    if (pet) {
      embed.addFields({ name: 'Pet', value: `${emojiPet} **${pet.nome}** (${especiePet}) • nível ${pet.nivel}`, inline: true });
    }
    return { content: linhaPet, files: [], embeds: [embed], components };
  }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('perfil')
    .setDescription('Veja o perfil de um usuário neste servidor')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    await interaction.deferReply();
    const payload = await montarPayloadPerfil(user, interaction.guildId, interaction.user.id);
    await interaction.editReply(payload).catch(() => {});
  },
  botaoAtualizarPerfil,
  montarPayloadPerfil,
  esperaAtualizarPerfil,
  COOLDOWN_ATUALIZAR_MS,
};
