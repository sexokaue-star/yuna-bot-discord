// Anúncios de eventos agendados do Discord (seção Eventos da central).
// A config (canal + o que anunciar: criação/início/fim) vive em
// data/config.json e é REAL. O disparo funciona: o client (src/index.js)
// tem o intent GuildScheduledEvents e os listeners
// src/events/guildScheduledEvent{Create,Update,Delete}.js chamam
// anunciarEvento(guild, tipo, evento).
// O toggle "anúncios do bot" (Notificações) também precisa estar ligado.
const { EmbedBuilder } = require('discord.js');
const { getCentral, getCorPainel } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');

const TIPOS = {
  criacao: { campo: 'anunciarCriacao', titulo: 'Novo evento agendado' },
  inicio: { campo: 'anunciarInicio', titulo: 'Evento começando agora' },
  fim: { campo: 'anunciarFim', titulo: 'Evento encerrado' },
};

// evento: { id, name, description?, scheduledStartTimestamp?, scheduledEndTimestamp?, channelId? }.
// Devolve { ok, motivo? } — motivo: 'tipo-desconhecido' | 'desligado'
// | 'sem-canal' | 'sem-permissao' | 'falha-envio'.
async function anunciarEvento(guild, tipo, evento) {
  const def = TIPOS[tipo];
  if (!def) return { ok: false, motivo: 'tipo-desconhecido' };
  const cfg = getCentral(guild.id);
  if (!cfg.eventos[def.campo]) return { ok: false, motivo: 'desligado' };
  if (!cfg.notificacoes.anunciosBot) return { ok: false, motivo: 'desligado' };
  const canalId = cfg.eventos.canalId ?? cfg.notificacoes.canalId;
  if (!canalId) return { ok: false, motivo: 'sem-canal' };
  const canal = guild.channels.cache.get(canalId) ?? await guild.channels.fetch(canalId).catch(() => null);
  if (!canal?.isTextBased()) return { ok: false, motivo: 'sem-canal' };
  const embed = new EmbedBuilder()
    .setTitle(`${emojiText('calendario')} ${def.titulo}: ${evento.name}`)
    .setColor(getCorPainel(guild.id));
  const linhas = [];
  if (evento.description) linhas.push(evento.description.slice(0, 500));
  if (evento.scheduledStartTimestamp) linhas.push(`Início: <t:${Math.floor(evento.scheduledStartTimestamp / 1000)}:f>`);
  if (evento.scheduledEndTimestamp) linhas.push(`Fim: <t:${Math.floor(evento.scheduledEndTimestamp / 1000)}:f>`);
  if (evento.channelId) linhas.push(`Onde: <#${evento.channelId}>`);
  if (linhas.length > 0) embed.setDescription(linhas.join('\n'));
  try {
    await canal.send({ embeds: [embed] });
    return { ok: true };
  } catch {
    return { ok: false, motivo: 'falha-envio' };
  }
}

module.exports = { TIPOS, anunciarEvento };
