// Lembretes de cooldown: o usuário aperta "Definir lembrete" na
// resposta de um comando com cooldown (/daily, /semanal, /mensal,
// /trabalhar, /crime, /roubar, /pescar, /caçar, /minerar, /rep,
// /caixa) e a Kurova avisa NO CANAL onde ele apertou o botão quando
// o comando dele liberar de novo (mencionando ele). Sem canal salvo
// (lembrete antigo ou comando usado na DM), cai para DM como antes.
//
// Fica em src/data/lembretes.json, um lembrete por comando por
// usuário (clicar de novo atualiza o daquele comando, nunca duplica):
//   { userId: { daily: { remindAt, channelId }, semanal: { ... } } }
// Formato antigo (só existia o daily) continua funcionando na leitura:
//   { userId: { remindAt, channelId } }  →  tratado como o daily.
// Na primeira escrita o arquivo inteiro já sai no formato novo.
// O /trabalhar guarda também o guildId: o cooldown dele é por
// servidor (compartilhado entre as profissões daquele servidor).
//
// O disco do Render é temporário: cada deploy apagava o lembretes.json
// e o lembrete sumia sem avisar ninguém — foi por isso que o botão
// "não funcionava". Por isso a Kurova também guarda uma cópia no GitHub
// (data/lembretes.json no repositório): ao ligar, se não houver nada
// salvo localmente, ela baixa a cópia; a cada mudança, envia a atualizada.
const path = require('node:path');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { read, write } = require('../database/db');
const { emojiText, emojiOption } = require('./emojis');
const {
  baixarDoGitHub: baixarGitHub,
  enviarParaGitHub: enviarGitHub,
  enfileirarEnvio,
} = require('./github');

const LEMBRETES_PATH = 'data/lembretes.json';

// Comandos com botão de lembrete. A chave é a interna (a mesma dos
// cooldowns em eco-novos.json; 'cacar' sem cedilha) e viaja no
// customId do botão. `nome` entra nas confirmações ("quando o
// /semanal estiver disponível"; o daily mantém o texto de sempre,
// sem barra), `disponivel`/`acao` são o aviso ao disparar.
const COMANDOS_LEMBRETE = {
  daily: {
    nome: 'daily',
    disponivel: 'Seu **daily** já está disponível!',
    acao: 'Use /daily para coletar sua recompensa.',
  },
  semanal: {
    nome: '/semanal',
    disponivel: 'Seu **/semanal** já está disponível!',
    acao: 'Use /semanal para coletar sua recompensa.',
  },
  mensal: {
    nome: '/mensal',
    disponivel: 'Seu **/mensal** já está disponível!',
    acao: 'Use /mensal para coletar sua recompensa.',
  },
  trabalhar: {
    nome: '/trabalhar',
    disponivel: 'O **/trabalhar** já liberou!',
    acao: 'Use /trabalhar para começar outro turno.',
  },
  crime: {
    nome: '/crime',
    disponivel: 'Seu **/crime** já está disponível!',
    acao: 'Use /crime para tentar outro golpe.',
  },
  roubar: {
    nome: '/roubar',
    disponivel: 'Seu **/roubar** já está disponível!',
    acao: 'Use /roubar para tentar de novo.',
  },
  pescar: {
    nome: '/pescar',
    disponivel: 'Seu **/pescar** já está disponível!',
    acao: 'Use /pescar para pescar de novo.',
  },
  cacar: {
    nome: '/caçar',
    disponivel: 'Seu **/caçar** já está disponível!',
    acao: 'Use /caçar para caçar de novo.',
  },
  minerar: {
    nome: '/minerar',
    disponivel: 'Seu **/minerar** já está disponível!',
    acao: 'Use /minerar para minerar de novo.',
  },
  rep: {
    nome: '/rep',
    disponivel: 'Seu **/rep** já está disponível!',
    acao: 'Use /rep para dar reputação de novo.',
  },
  caixa: {
    nome: '/caixa',
    disponivel: 'Você já pode comprar outra **caixa**!',
    acao: 'Use /caixa para escolher e abrir uma caixa.',
  },
};

function caminhoLocal() {
  return path.join(__dirname, '..', 'data', 'lembretes.json');
}

// Baixa os lembretes do GitHub quando não há nenhum salvo localmente.
async function baixarDoGitHub() {
  return baixarGitHub(caminhoLocal(), LEMBRETES_PATH, 'lembrete');
}

// Envia os lembretes atuais para o GitHub (em fila, para não conflitar).
function salvarNoGitHub() {
  enfileirarEnvio(async () => {
    await enviarGitHub(caminhoLocal(), LEMBRETES_PATH, 'Atualiza lembretes de cooldown', 'lembrete');
  });
}

// Normaliza o que está no arquivo para o formato por comando,
// aceitando o formato antigo do daily ({ remindAt, channelId }
// direto no usuário). Entradas inválidas ou de comando desconhecido
// são descartadas na leitura (e somem na próxima escrita).
function normalizar(bruto) {
  const all = {};
  for (const [userId, valor] of Object.entries(bruto ?? {})) {
    if (!valor || typeof valor !== 'object') continue;
    const entradas = typeof valor.remindAt === 'number'
      ? [['daily', valor]] // formato antigo: era sempre o daily
      : Object.entries(valor);
    const porComando = {};
    for (const [comando, l] of entradas) {
      if (!COMANDOS_LEMBRETE[comando] || !l || typeof l.remindAt !== 'number') continue;
      porComando[comando] = {
        remindAt: l.remindAt,
        channelId: l.channelId ?? null,
        ...(l.guildId ? { guildId: l.guildId } : {}),
      };
    }
    if (Object.keys(porComando).length) all[userId] = porComando;
  }
  return all;
}

function getLembretes() {
  return normalizar(read('lembretes.json'));
}

function salvar(all) {
  for (const [userId, porComando] of Object.entries(all)) {
    if (!Object.keys(porComando).length) delete all[userId];
  }
  write('lembretes.json', all);
  salvarNoGitHub();
}

function getLembrete(userId, comando = 'daily') {
  return getLembretes()[userId]?.[comando] ?? null;
}

function temLembrete(userId, comando = 'daily') {
  return !!getLembrete(userId, comando);
}

// Agenda (ou atualiza) o lembrete daquele comando: um por usuário
// por comando, clique repetido substitui horário/canal, nunca
// duplica. A assinatura antiga setLembrete(userId, remindAt,
// channelId) continua valendo e agenda o daily.
function setLembrete(userId, remindAt, channelId = null, comando = 'daily', guildId = null) {
  if (!COMANDOS_LEMBRETE[comando]) return null;
  const all = getLembretes();
  if (!all[userId]) all[userId] = {};
  all[userId][comando] = {
    remindAt,
    channelId,
    ...(guildId ? { guildId } : {}),
  };
  salvar(all);
  return all[userId][comando];
}

function removerLembrete(userId, comando = 'daily') {
  const all = getLembretes();
  if (all[userId]) delete all[userId][comando];
  salvar(all);
}

// Quando o comando realmente libera para o usuário (timestamp), ou 0
// se já está liberado/nunca usou. /crime e /roubar consideram a
// prisão de 15 minutos: libera no maior entre cooldown e prisão.
// Os requires são preguiçosos: atividades.js importa daqui o botão
// do painel, então nada de ciclo na carga dos módulos.
function quandoLibera(comando, userId, guildId = null) {
  if (comando === 'daily') {
    const { DAILY_COOLDOWN_MS, getDailyInfo } = require('../database/economy');
    const ultimo = getDailyInfo(userId).ultimo;
    return ultimo ? ultimo + DAILY_COOLDOWN_MS : 0;
  }
  if (comando === 'trabalhar') {
    // Cooldown por servidor, compartilhado entre as profissões.
    if (!guildId) return 0;
    const jobsStore = require('../systems/jobs/store');
    const { configEfetiva } = require('../systems/jobs/professions');
    const registro = jobsStore.getRegistro(guildId, userId);
    const ultimo = registro?.ultimoTrabalho ?? 0;
    if (!ultimo) return 0;
    const cfg = configEfetiva(guildId, registro.profissao ?? 'organizador');
    return ultimo + (cfg?.cooldownSegundos ?? 3600) * 1000;
  }
  const atividades = require('../systems/economia/atividades');
  const store = require('../systems/economia/store');
  if (comando === 'semanal' || comando === 'mensal') {
    const ultimo = store.getUltimoUso(comando, userId);
    return ultimo ? ultimo + atividades.PERIODICOS[comando].cooldownMs : 0;
  }
  if (comando === 'crime' || comando === 'roubar') {
    const cooldownMs = comando === 'crime' ? atividades.CRIME.cooldownMs : atividades.ROUBAR.cooldownMs;
    const ultimo = store.getUltimoUso(comando, userId);
    return Math.max(ultimo ? ultimo + cooldownMs : 0, store.presoAte(userId));
  }
  if (comando === 'pescar' || comando === 'cacar' || comando === 'minerar') {
    const ultimo = store.getUltimoUso(comando, userId);
    return ultimo ? ultimo + atividades.COLETA_COOLDOWN_MS : 0;
  }
  if (comando === 'rep') {
    const ultima = store.ultimaDoacaoRep(userId);
    return ultima ? ultima + atividades.REP_COOLDOWN_MS : 0;
  }
  if (comando === 'caixa') {
    // Cooldown compartilhado de 6h entre qualquer nível de caixa.
    const ultimo = store.getUltimoUso('caixa', userId);
    return ultimo ? ultimo + atividades.CAIXA_COOLDOWN_MS : 0;
  }
  return 0;
}

// Agenda o lembrete a partir do clique no botão: o horário é o de
// liberação real do comando (não "agora + cooldown"). Se já liberou
// (botão de mensagem antiga), não agenda nada e avisa na hora.
// Devolve { ok, remindAt, atualizado } ou { ok: false, motivo }.
function definirLembrete(comando, userId, { channelId = null, guildId = null, agora = Date.now() } = {}) {
  if (!COMANDOS_LEMBRETE[comando]) return { ok: false, motivo: 'comando-invalido' };
  const liberaEm = quandoLibera(comando, userId, guildId);
  if (liberaEm <= agora) return { ok: false, motivo: 'ja-disponivel', liberaEm };
  const atualizado = temLembrete(userId, comando);
  setLembrete(userId, liberaEm, channelId, comando, guildId);
  return { ok: true, remindAt: liberaEm, atualizado };
}

// Linha do botão "Definir lembrete" (padrão visual do /daily:
// Secondary + emoji alarme). O executor viaja no customId e o
// handler confere: só o dono da resposta ativa o lembrete dele.
function botaoLembrete(comando, userId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`btn_lembrete:${comando}:${userId}`)
      .setLabel('Definir lembrete')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('alarme')),
  );
}

// Verifica os lembretes vencidos e avisa no canal onde o botão foi
// apertado (chamado a cada minuto). Mensagem normal, texto pequeno
// com -#, mencionando o usuário. Se não der para mandar no canal
// (sem permissão, canal apagado), registra o erro e não tenta DM.
// Só usa DM quando não há canal salvo (lembrete de antes da mudança).
// Antes de avisar, reconfere a liberação real: se o comando voltou a
// travar depois do agendamento (prisão nova, uso novo), o lembrete é
// reagendado para quando liberar de verdade — nunca avisa errado.
async function verificarLembretes(client, agora = Date.now()) {
  for (const [userId, porComando] of Object.entries(getLembretes())) {
    for (const [comando, l] of Object.entries(porComando)) {
      if (agora < l.remindAt) continue;
      let liberaEm = 0;
      try {
        liberaEm = quandoLibera(comando, userId, l.guildId ?? null);
      } catch (err) {
        console.error(`[lembrete] Não consegui conferir a liberação do ${comando} de ${userId}:`, err.message);
      }
      if (liberaEm > agora) {
        setLembrete(userId, liberaEm, l.channelId, comando, l.guildId ?? null);
        continue;
      }
      removerLembrete(userId, comando);
      const cfg = COMANDOS_LEMBRETE[comando];
      const texto = `-# ${emojiText('alarme')} <@${userId}> ${cfg.disponivel}\n-# ${cfg.acao} ${emojiText('coracao')}`;
      if (l.channelId) {
        try {
          const canal = await client.channels.fetch(l.channelId);
          await canal.send(texto);
        } catch (err) {
          console.error(`[lembrete] Não consegui avisar ${userId} no canal ${l.channelId}:`, err.message);
        }
        continue;
      }
      try {
        const user = await client.users.fetch(userId);
        await user.send(texto.replace(`<@${userId}> `, ''));
      } catch (err) {
        console.error(`[lembrete] Não consegui avisar ${userId} por DM:`, err.message);
      }
    }
  }
}

module.exports = {
  COMANDOS_LEMBRETE,
  getLembretes,
  getLembrete,
  temLembrete,
  setLembrete,
  removerLembrete,
  quandoLibera,
  definirLembrete,
  botaoLembrete,
  verificarLembretes,
  baixarDoGitHub,
};
