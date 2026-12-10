// Automod da Central de Configurações (/config) — implementado de
// verdade, não é só um toggle na tela. O messageCreate chama
// deveBloquearAutomod antes de dar XP ou responder menção: se
// bloquear, a mensagem é apagada e o aviso vai para o canal de
// avisos de moderação (ou o canal da mensagem, se não configurado).
// Isentos: administradores, quem tem Gerenciar Servidor e os cargos
// de moderação configurados. Bots já são ignorados antes.
const { PermissionFlagsBits } = require('discord.js');

const REGEX_CONVITE = /(discord\.gg\/|discord\.com\/invite|discordapp\.com\/invite)/i;
const REGEX_LINK = /https?:\/\/\S+/i;

function ehIsento(member, cargosMod) {
  if (!member) return false;
  const perms = member.permissions;
  if (perms?.has(PermissionFlagsBits.Administrator)) return true;
  if (perms?.has(PermissionFlagsBits.ManageGuild)) return true;
  const cargos = new Set(cargosMod ?? []);
  if (cargos.size === 0) return false;
  const doMembro = member.roles?.cache ? [...member.roles.cache.keys()] : [];
  return doMembro.some((id) => cargos.has(id));
}

// Devolve { bloqueado: false } ou { bloqueado: true, motivo, detalhe }.
// motivo: 'convite' | 'link' | 'palavra'. Puro: não apaga nada, só decide.
function deveBloquearAutomod(message, central) {
  const cfg = central?.automod;
  if (!cfg?.enabled) return { bloqueado: false };
  if (ehIsento(message.member, cfg.cargosMod)) return { bloqueado: false };
  const conteudo = message.content ?? '';
  if (!conteudo) return { bloqueado: false };
  if (cfg.bloquearConvites && REGEX_CONVITE.test(conteudo)) {
    return { bloqueado: true, motivo: 'convite', detalhe: 'link de convite para outro servidor' };
  }
  if (cfg.bloquearLinks && REGEX_LINK.test(conteudo)) {
    return { bloqueado: true, motivo: 'link', detalhe: 'link' };
  }
  if (cfg.bloquearPalavras && (cfg.palavras ?? []).length > 0) {
    const baixo = conteudo.toLowerCase();
    const achada = cfg.palavras.find((p) => p && baixo.includes(p.toLowerCase()));
    if (achada) return { bloqueado: true, motivo: 'palavra', detalhe: `palavra bloqueada ("${achada}")` };
  }
  return { bloqueado: false };
}

module.exports = { REGEX_CONVITE, REGEX_LINK, ehIsento, deveBloquearAutomod };
