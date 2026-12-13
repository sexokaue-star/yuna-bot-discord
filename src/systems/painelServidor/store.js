// Painéis do servidor (por servidor): mensagens formatadas enviadas
// PELA Kurova nos canais escolhidos — boas-vindas, regras, novidades
// e suporte — com banner, container e botões, no visual de bot
// grande. Cada template guarda canal, mensagem enviada e textos
// editáveis; reenviar atualiza a mesma mensagem. Fica em
// paineis.json via database/db.js (backup em persistencia.js), então
// sobrevive a restart/deploy.
//
// paineis.json: {
//   guilds: { guildId: {
//     templates: { boas-vindas|regras|novidades|suporte: {
//       canalId, mensagemId, titulo, texto, atualizadoEm,
//     } },
//   } },
// }
const { read, write } = require('../../database/db');

const ARQUIVO = 'paineis.json';

// Templates prontos, textos escritos para servidor de suporte de bot.
// {servidor} vira o nome do servidor na hora de enviar.
const TEMPLATES = {
  'boas-vindas': {
    nome: 'Boas-vindas',
    emoji: 'ola',
    descricao: 'Recepção de quem chega ao servidor',
    tituloPadrao: 'Bem-vindo(a)!',
    subtituloBanner: 'Que bom ter você por aqui',
    textoPadrao: [
      'Olá! 👋 Seja muito bem-vindo(a) ao **{servidor}**, o servidor oficial de suporte da **Kurova** 🖤',
      '',
      'Aqui você tira dúvidas, pede ajuda, acompanha as novidades e fala direto com a equipe.',
      '',
      '• 📜 Leia as **regras** para manter tudo organizado',
      '• 🎫 Precisa de ajuda? Abra um **ticket** no canal de suporte',
      '• 📢 Fique de olho nas **novidades** para não perder atualizações',
      '• 💬 Use `/ajuda` para conhecer todos os comandos da Kurova',
      '',
      'Aproveite e seja bem-vindo(a) à comunidade! ✨',
    ].join('\n'),
  },
  regras: {
    nome: 'Regras',
    emoji: 'historia',
    descricao: 'Regras de convivência do servidor',
    tituloPadrao: 'Regras do Servidor',
    subtituloBanner: 'Leia antes de participar',
    textoPadrao: [
      'Para o **{servidor}** continuar um lugar agradável para todo mundo, siga as regras abaixo. 📜',
      '',
      '**1. Respeito sempre** — nada de ofensas, preconceito ou assédio.',
      '**2. Sem spam** — não flooda canais nem mencione a equipe sem necessidade.',
      '**3. Conteúdo apropriado** — proibido conteúdo adulto, ilegal ou chocante.',
      '**4. Sem divulgação** — links e convites só com permissão da equipe.',
      '**5. Suporte pelo ticket** — dúvidas e denúncias vão pelo canal de suporte, não por DM.',
      '**6. Siga os Termos do Discord** — as regras da plataforma valem aqui também.',
      '',
      '-# Quebrar as regras pode resultar em advertência, silêncio ou banimento, conforme a gravidade. A equipe tem a palavra final.',
    ].join('\n'),
  },
  novidades: {
    nome: 'Novidades',
    emoji: 'megafone',
    descricao: 'Atualizações e anúncios da Kurova',
    tituloPadrao: 'Novidades',
    subtituloBanner: 'Atualizações da Kurova',
    textoPadrao: [
      '📢 **A Kurova não para de evoluir!** 🖤',
      '',
      'Este canal reúne as **atualizações, novos comandos e melhorias** do bot. Ative as notificações para ficar por dentro de tudo em primeira mão.',
      '',
      '• 🎫 Sistema de **tickets** totalmente configurável',
      '• 🛒 **Loja** com temas, banners, decorações e presets',
      '• 🐾 **Pet**, casamento, clãs e missões diárias',
      '• 🛡️ Moderação completa: antiraid, logs, autorole e mais',
      '',
      'Ainda não tem a Kurova no seu servidor? Clique no botão abaixo e adicione em segundos. ✨',
    ].join('\n'),
  },
  suporte: {
    nome: 'Suporte',
    emoji: 'msg',
    descricao: 'Painel de tickets de atendimento',
    tituloPadrao: 'Suporte',
    subtituloBanner: 'Fale com a nossa equipe',
    // O suporte usa o painel público de tickets (banner + botões por
    // categoria); título/texto daqui são só referência no /painel —
    // quem manda nos textos é a configuração do /ticket.
    textoPadrao: 'Painel de tickets da Kurova. Os textos e categorias são configurados no /ticket.',
  },
};
const IDS_TEMPLATES = Object.keys(TEMPLATES);

function texto(valor, padrao, max) {
  const t = typeof valor === 'string' ? valor.trim() : '';
  return (t || padrao).slice(0, max);
}

function idOuNull(valor) {
  return typeof valor === 'string' && valor ? valor : null;
}

function normalizarTemplate(id, bruto) {
  const def = TEMPLATES[id];
  const t = bruto && typeof bruto === 'object' ? bruto : {};
  return {
    canalId: idOuNull(t.canalId),
    mensagemId: idOuNull(t.mensagemId),
    titulo: texto(t.titulo, def.tituloPadrao, 100),
    texto: texto(t.texto, def.textoPadrao, 3000),
    atualizadoEm: Number(t.atualizadoEm) || null,
  };
}

function normalizar(bruto) {
  const cfg = bruto && typeof bruto === 'object' ? bruto : {};
  const templates = {};
  for (const id of IDS_TEMPLATES) {
    templates[id] = normalizarTemplate(id, cfg.templates?.[id]);
  }
  return { templates };
}

function getDados() {
  const d = read(ARQUIVO);
  const guilds = {};
  if (d && typeof d === 'object' && d.guilds && typeof d.guilds === 'object') {
    for (const [guildId, cfg] of Object.entries(d.guilds)) guilds[guildId] = normalizar(cfg);
  }
  return { guilds };
}

function getConfig(guildId) {
  return normalizar(getDados().guilds[guildId]);
}

function getTemplate(guildId, templateId) {
  if (!TEMPLATES[templateId]) return null;
  return getConfig(guildId).templates[templateId];
}

// Grava campos de um template preservando os demais.
function setTemplate(guildId, templateId, patch) {
  if (!TEMPLATES[templateId]) return null;
  const dados = getDados();
  const cfg = normalizar(dados.guilds[guildId]);
  cfg.templates[templateId] = normalizarTemplate(templateId, {
    ...cfg.templates[templateId],
    ...patch,
  });
  dados.guilds[guildId] = cfg;
  write(ARQUIVO, dados);
  return cfg.templates[templateId];
}

module.exports = {
  ARQUIVO,
  TEMPLATES,
  IDS_TEMPLATES,
  normalizar,
  getConfig,
  getTemplate,
  setTemplate,
};
