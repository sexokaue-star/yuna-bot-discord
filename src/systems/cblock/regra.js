// Regra do bloqueio de comandos (/cblock).
// Ativado: comando slash só passa em canal permitido ou dentro de
// categoria permitida. Ignoram a regra: cargos/membros configurados,
// administradores do servidor e o dono da Kurova. /cblock e /config
// sempre passam (o admin nunca se tranca fora) e DM nunca bloqueia.
const { PermissionFlagsBits } = require('discord.js');
const { getCblock } = require('../../database/config');

const COMANDOS_SEMPRE_LIBERADOS = new Set(['cblock', 'config']);

function idsDosCargos(interaction) {
  const cache = interaction.member?.roles?.cache;
  if (!cache) return [];
  if (typeof cache.keys === 'function') return [...cache.keys()];
  if (Array.isArray(cache)) return cache.map((r) => r?.id ?? r).filter(Boolean);
  return [];
}

function categoriasDoCanal(interaction) {
  const categorias = new Set();
  const canal = interaction.channel;
  if (canal?.parentId) categorias.add(canal.parentId);
  // Thread: parentId é o canal pai; a categoria é o parentId dele.
  const pai = canal?.parentId
    ? interaction.guild?.channels?.cache?.get?.(canal.parentId)
    : null;
  if (pai?.parentId) categorias.add(pai.parentId);
  if (canal?.parent?.id) categorias.add(canal.parent.id);
  if (pai?.parent?.id) categorias.add(pai.parent.id);
  return categorias;
}

function comandoBloqueado(interaction, { ehDonoBot = false } = {}) {
  if (!interaction?.guild) return false;
  if (COMANDOS_SEMPRE_LIBERADOS.has(interaction.commandName)) return false;
  const cfg = getCblock(interaction.guild.id);
  if (!cfg.enabled) return false;
  // Sem nenhum canal/categoria permitido, não há onde liberar:
  // o sistema não bloqueia tudo por acidente de configuração.
  if (cfg.channelIds.length === 0 && cfg.categoryIds.length === 0) return false;
  if (ehDonoBot) return false;
  if (interaction.memberPermissions?.has?.(PermissionFlagsBits.Administrator)) return false;
  if (cfg.memberIds.includes(interaction.user?.id)) return false;
  const cargos = new Set(idsDosCargos(interaction));
  if (cfg.roleIds.some((id) => cargos.has(id))) return false;
  if (cfg.channelIds.includes(interaction.channelId)) return false;
  const categorias = categoriasDoCanal(interaction);
  if (cfg.categoryIds.some((id) => categorias.has(id))) return false;
  return true;
}

module.exports = { COMANDOS_SEMPRE_LIBERADOS, comandoBloqueado, categoriasDoCanal };
