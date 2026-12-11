// Sistema de LOGS — formatador das entradas de log.
// Embed elegante e consistente: autor = responsável (quando
// identificável), membro afetado, descrição, data/hora, canal
// relacionado, motivo e identificador do evento no rodapé.
// Formato detalhado: embed completo. Compacto: 1 linha de descrição.
const { EmbedBuilder } = require('discord.js');
const { CATEGORIAS } = require('./store');

function tituloEvento(categoria, evento) {
  return CATEGORIAS[categoria]?.eventos[evento] ?? evento;
}

function nomeCategoria(categoria) {
  return CATEGORIAS[categoria]?.nome ?? categoria;
}

// dados: { titulo, descricao, responsavel:{id,nome,avatar}, afetado:{id,nome,avatar},
//          canalId, canalNome, motivo, eventoId, em, campos:[{nome,valor,inline}] }
function montarEmbedLog(categoria, evento, dados, cor, formato = 'detalhado') {
  const em = dados.em ?? Date.now();
  const embed = new EmbedBuilder()
    .setColor(cor ?? CATEGORIAS[categoria]?.corPadrao ?? 0x111111)
    .setTimestamp(new Date(em))
    .setFooter({
      text: `${nomeCategoria(categoria)} • ${tituloEvento(categoria, evento)}${dados.eventoId ? ` • #${dados.eventoId}` : ''}`,
    });

  if (formato === 'compacto') {
    embed.setDescription(
      `**${dados.titulo}**\n${dados.descricao}\n-# <t:${Math.floor(em / 1000)}:f>`,
    );
    if (dados.responsavel?.avatar) embed.setAuthor({ name: dados.responsavel.nome, iconURL: dados.responsavel.avatar });
    else if (dados.responsavel?.nome) embed.setAuthor({ name: dados.responsavel.nome });
    return embed;
  }

  // Detalhado
  if (dados.responsavel?.nome) {
    embed.setAuthor({
      name: dados.responsavel.nome,
      iconURL: dados.responsavel.avatar ?? undefined,
    });
  } else {
    embed.setAuthor({ name: 'Kurova — Logs' });
  }
  embed.setTitle(dados.titulo);
  embed.setDescription(dados.descricao);
  if (dados.afetado?.avatar) embed.setThumbnail(dados.afetado.avatar);
  const campos = [];
  if (dados.afetado?.nome) {
    campos.push({
      name: 'Membro afetado',
      value: dados.afetado.id ? `<@${dados.afetado.id}> (${dados.afetado.nome})` : dados.afetado.nome,
      inline: true,
    });
  }
  if (dados.responsavel?.nome && dados.afetado?.id !== dados.responsavel?.id) {
    campos.push({
      name: 'Responsável',
      value: dados.responsavel.id ? `<@${dados.responsavel.id}>` : dados.responsavel.nome,
      inline: true,
    });
  }
  if (dados.canalId) {
    campos.push({ name: 'Canal', value: `<#${dados.canalId}>`, inline: true });
  } else if (dados.canalNome) {
    campos.push({ name: 'Canal', value: dados.canalNome, inline: true });
  }
  campos.push({ name: 'Data e hora', value: `<t:${Math.floor(em / 1000)}:f>`, inline: true });
  if (dados.motivo) campos.push({ name: 'Motivo', value: String(dados.motivo).slice(0, 1024), inline: false });
  for (const c of dados.campos ?? []) {
    campos.push({ name: c.nome, value: String(c.valor).slice(0, 1024), inline: c.inline ?? false });
  }
  if (campos.length > 0) embed.addFields(campos);
  return embed;
}

module.exports = { montarEmbedLog, tituloEvento, nomeCategoria };
