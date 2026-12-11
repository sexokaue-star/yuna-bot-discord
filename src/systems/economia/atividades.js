// Comandos novos de economia (2026-12-11): /semanal, /mensal,
// /crime, /roubar, /roleta, /pescar, /caçar, /minerar, /caixa e
// /rep. Equilíbrio com o que já existe: /daily = 100 moedas/dia,
// /trabalhar = 50–150 com cooldown de 1h.
//
// Regras gerais de todos:
// - Cooldowns e prisão persistidos (store.js → eco-novos.json, com
//   backup no GitHub): sobrevivem a restart e deploy.
// - O cooldown é gravado ANTES de aplicar o resultado: clique duplo
//   ou interação repetida nunca paga duas vezes.
// - Saldo nunca fica negativo (perdas têm clamp até zerar).
// - Banco é intocável: crime, roubo, roleta e caixa mexem só na
//   carteira — guardar no banco protege as moedas.
// - Movimentações entram no extrato do servidor (yunapay.json) com
//   origem própria; em DM não há extrato (igual ao /dono).
// - XP (só /caixa) respeita o toggle por servidor via
//   addXpQuantidade: desligado, o ganho é 0 e a linha some.
// - /caixa tem 3 níveis (comum/rara/lendária) num select menu e
//   cooldown compartilhado de 6h entre qualquer nível; o valor
//   esperado do prêmio fica abaixo do preço em todos os níveis
//   (a casa ganha no longo prazo, como na roleta), com chance
//   real de lucro em cada abertura.
// - rng e agora são injetáveis para os testes controlarem sorteio
//   e relógio sem tocar no Discord real.
const {
  ActionRowBuilder, ContainerBuilder, SeparatorBuilder,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder, TextDisplayBuilder,
} = require('discord.js');
const { addMoedas, formatar, getCarteira } = require('../../database/economy');
const { addXpQuantidade } = require('../../database/levels');
const { nomeMoeda } = require('../../database/config');
const { emojiOption, emojiText } = require('../../utils/emojis');
const { botaoLembrete } = require('../../utils/lembretes');
const yunapayStore = require('../yunapay/store');
const store = require('./store');

const DIA_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

const PERIODICOS = {
  semanal: { valor: 700, cooldownMs: 7 * DIA_MS, rotulo: 'semanal', descricao: 'Recompensa semanal' },
  mensal: { valor: 3000, cooldownMs: 30 * DIA_MS, rotulo: 'mensal', descricao: 'Recompensa mensal' },
};

const CRIME = { cooldownMs: 60 * MIN_MS, chanceSucesso: 0.55, ganhoMin: 50, ganhoMax: 300, perdaMin: 50, perdaMax: 150 };
const ROUBAR = {
  cooldownMs: 2 * 60 * MIN_MS,
  chanceSucesso: 0.40,
  percentualMin: 0.05,
  percentualMax: 0.15,
  teto: 500,
  carteiraMinimaVitima: 100,
  multa: 100,
};
const PRISAO_MS = 15 * MIN_MS;
const ROLETA = { apostaMin: 10, apostaMax: 10_000, multiplicadores: { vermelho: 2, preto: 2, verde: 14 } };
// Números vermelhos da roleta europeia (0 = verde, resto = preto).
const NUMEROS_VERMELHOS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const COLETA_COOLDOWN_MS = 30 * MIN_MS;
const CAIXA_COOLDOWN_MS = 6 * 60 * MIN_MS;
const REP_COOLDOWN_MS = DIA_MS;

// Níveis da /caixa: preço, XP e faixas de prêmio com peso (soma
// 100). Valor esperado do prêmio abaixo do preço em todos:
// comum ≈ 240 de 250, rara ≈ 918 de 1.000, lendária ≈ 4.418 de
// 5.000 — chance de lucro por abertura ≈ 26% / 23% / 23%.
const CAIXAS = {
  comum: {
    chave: 'comum',
    rotulo: 'Caixa Comum',
    emoji: 'caixa',
    preco: 250,
    xpMin: 5,
    xpMax: 15,
    premios: [
      { peso: 55, min: 50, max: 150 },
      { peso: 28, min: 151, max: 300 },
      { peso: 10, min: 301, max: 600 },
      { peso: 5, min: 601, max: 1200 },
      { peso: 2, min: 1201, max: 2000 },
    ],
  },
  rara: {
    chave: 'rara',
    rotulo: 'Caixa Rara',
    emoji: 'presente',
    preco: 1000,
    xpMin: 15,
    xpMax: 40,
    premios: [
      { peso: 55, min: 300, max: 600 },
      { peso: 27, min: 601, max: 1100 },
      { peso: 11, min: 1101, max: 2000 },
      { peso: 5, min: 2001, max: 4000 },
      { peso: 2, min: 4001, max: 8000 },
    ],
  },
  lendaria: {
    chave: 'lendaria',
    rotulo: 'Caixa Lendária',
    emoji: 'coroa',
    preco: 5000,
    xpMin: 40,
    xpMax: 100,
    premios: [
      { peso: 55, min: 1500, max: 3000 },
      { peso: 27, min: 3001, max: 5500 },
      { peso: 11, min: 5501, max: 10000 },
      { peso: 5, min: 10001, max: 18000 },
      { peso: 2, min: 18001, max: 30000 },
    ],
  },
};
// Compatibilidade com o formato antigo (só existia a comum).
const CAIXA = CAIXAS.comum;
const PREMIOS_CAIXA = CAIXAS.comum.premios;

// Raridades da coleta (pescar/caçar/minerar): peso e faixa de valor
// de venda. O item é vendido na hora e o valor cai na carteira.
const RARIDADES = [
  { chave: 'comum', rotulo: 'Comum', peso: 60, min: 10, max: 40 },
  { chave: 'incomum', rotulo: 'Incomum', peso: 25, min: 41, max: 120 },
  { chave: 'raro', rotulo: 'Raro', peso: 12, min: 121, max: 499 },
  { chave: 'lendario', rotulo: 'Lendário', peso: 3, min: 500, max: 1500 },
];

const COLETAS = {
  pescar: {
    rotulo: 'Pesca',
    descricao: 'Venda da pesca',
    itens: {
      comum: ['Sardinha', 'Lambari', 'Tilápia', 'Bagre'],
      incomum: ['Tucunaré', 'Dourado', 'Traíra'],
      raro: ['Pirarucu', 'Tambaqui gigante'],
      lendario: ['Peixe dourado lendário'],
    },
  },
  cacar: {
    rotulo: 'Caça',
    descricao: 'Venda da caça',
    itens: {
      comum: ['Coelho', 'Pato', 'Codorna'],
      incomum: ['Javali', 'Veado'],
      raro: ['Javali gigante', 'Veado-rei'],
      lendario: ['Fera lendária da mata'],
    },
  },
  minerar: {
    rotulo: 'Mineração',
    descricao: 'Venda da mineração',
    itens: {
      comum: ['Pedra', 'Carvão', 'Cobre'],
      incomum: ['Ferro', 'Prata', 'Quartzo'],
      raro: ['Ouro', 'Esmeralda'],
      lendario: ['Diamante', 'Rubi perfeito'],
    },
  },
};

// Textos do /crime: tom de jogo, sem glorificar crime real.
const TEXTOS_CRIME_SUCESSO = [
  'O cofre fictício do banco do jogo estava aberto e você saiu com o lote antes do alarme.',
  'A entrega misteriosa chegou ao destino e o pagamento caiu na sua carteira.',
  'O plano saiu como o roteiro: ninguém viu, ninguém ouviu, moedas no bolso.',
  'Você venceu a rodada do submundo do jogo e coletou a recompensa.',
];
const TEXTOS_CRIME_FALHA = [
  'A patrulha do jogo estava esperando na esquina. Multa aplicada e 15 minutos de prisão.',
  'O alarme disparou na hora errada. A guarda cobrou a multa e você foi preso por 15 minutos.',
  'Um informante entregou o plano. Multa paga e 15 minutos atrás das grades do jogo.',
];

// ---------- utilidades ----------

function inteiro(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function escolher(rng, lista) {
  return lista[Math.floor(rng() * lista.length)];
}

// Tempo restante legível para cooldowns longos: "6 dias e 3h",
// "2 dias", "5h 12min", "12min", "45s".
function tempoRestanteLongo(ms) {
  if (ms <= 0) return 'agora';
  const dias = Math.floor(ms / DIA_MS);
  const horas = Math.floor((ms % DIA_MS) / (60 * MIN_MS));
  const minutos = Math.floor((ms % (60 * MIN_MS)) / MIN_MS);
  const segundos = Math.floor((ms % MIN_MS) / 1000);
  if (dias > 0) return horas > 0 ? `${dias} ${dias === 1 ? 'dia' : 'dias'} e ${horas}h` : `${dias} ${dias === 1 ? 'dia' : 'dias'}`;
  if (horas > 0) return minutos > 0 ? `${horas}h ${minutos}min` : `${horas}h`;
  if (minutos > 0) return `${minutos}min`;
  return `${Math.max(segundos, 1)}s`;
}

// Registra a movimentação no extrato do servidor. Sem servidor (DM)
// ou valor zero, não registra — igual ao ajuste do /dono.
function registrarExtrato(guildId, { remetenteId, destinatarioId, valor, descricao, origem, agora }) {
  if (!guildId || !valor || valor <= 0) return null;
  const tx = {
    id: `${origem.toUpperCase()}-${agora.toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    guildId,
    remetenteId,
    destinatarioId,
    valor,
    taxa: 0,
    descricao,
    data: agora,
    status: 'concluida',
    origem,
  };
  yunapayStore.adicionarTransacao(guildId, tx);
  return tx;
}

// Falta de cooldown (ms) ou 0 se pode usar.
function faltaCooldown(tipo, userId, cooldownMs, agora) {
  const ultimo = store.getUltimoUso(tipo, userId);
  if (!ultimo) return 0;
  return Math.max(0, cooldownMs - (agora - ultimo));
}

// Falta de prisão (ms) ou 0 se está livre.
function faltaPrisao(userId, agora) {
  return Math.max(0, store.presoAte(userId) - agora);
}

// ---------- /semanal e /mensal ----------

function resgatarPeriodico(tipo, { userId, guildId = null, sistemaId = null, agora = Date.now() }) {
  const cfg = PERIODICOS[tipo];
  const falta = faltaCooldown(tipo, userId, cfg.cooldownMs, agora);
  if (falta > 0) return { ok: false, motivo: 'cooldown', faltaMs: falta };
  store.setUltimoUso(tipo, userId, agora);
  const antes = getCarteira(userId).moedas;
  const depois = addMoedas(userId, cfg.valor);
  registrarExtrato(guildId, {
    remetenteId: sistemaId, destinatarioId: userId, valor: cfg.valor,
    descricao: cfg.descricao, origem: tipo, agora,
  });
  return { ok: true, valor: cfg.valor, antes, depois, proximoMs: cfg.cooldownMs };
}

// ---------- /crime ----------

function cometerCrime({ userId, guildId = null, sistemaId = null, agora = Date.now(), rng = Math.random }) {
  const preso = faltaPrisao(userId, agora);
  if (preso > 0) return { ok: false, motivo: 'preso', faltaMs: preso };
  const falta = faltaCooldown('crime', userId, CRIME.cooldownMs, agora);
  if (falta > 0) return { ok: false, motivo: 'cooldown', faltaMs: falta };
  store.setUltimoUso('crime', userId, agora);

  const antes = getCarteira(userId).moedas;
  if (rng() < CRIME.chanceSucesso) {
    const ganho = inteiro(rng, CRIME.ganhoMin, CRIME.ganhoMax);
    const depois = addMoedas(userId, ganho);
    registrarExtrato(guildId, {
      remetenteId: sistemaId, destinatarioId: userId, valor: ganho,
      descricao: 'Crime bem-sucedido', origem: 'crime', agora,
    });
    return { ok: true, sucesso: true, texto: escolher(rng, TEXTOS_CRIME_SUCESSO), valor: ganho, antes, depois };
  }
  const sorteada = inteiro(rng, CRIME.perdaMin, CRIME.perdaMax);
  const perda = Math.min(sorteada, antes);
  const depois = perda > 0 ? addMoedas(userId, -perda) : antes;
  const presoAte = agora + PRISAO_MS;
  store.prender(userId, presoAte);
  registrarExtrato(guildId, {
    remetenteId: userId, destinatarioId: sistemaId, valor: perda,
    descricao: 'Multa por crime', origem: 'crime', agora,
  });
  return {
    ok: true, sucesso: false, texto: escolher(rng, TEXTOS_CRIME_FALHA),
    valor: perda, sorteada, clamp: perda < sorteada, antes, depois, presoAte,
  };
}

// ---------- /roubar ----------

function roubar({ userId, vitimaId, guildId = null, agora = Date.now(), rng = Math.random }) {
  if (vitimaId === userId) return { ok: false, motivo: 'si-mesmo' };
  const preso = faltaPrisao(userId, agora);
  if (preso > 0) return { ok: false, motivo: 'preso', faltaMs: preso };
  const falta = faltaCooldown('roubar', userId, ROUBAR.cooldownMs, agora);
  if (falta > 0) return { ok: false, motivo: 'cooldown', faltaMs: falta };

  const carteiraVitima = getCarteira(vitimaId).moedas;
  if (carteiraVitima < ROUBAR.carteiraMinimaVitima) {
    // Sem alvo válido não consome o cooldown: o usuário pode tentar
    // outra vítima na hora.
    return { ok: false, motivo: 'vitima-sem-saldo', carteiraVitima };
  }
  store.setUltimoUso('roubar', userId, agora);

  const antes = getCarteira(userId).moedas;
  if (rng() < ROUBAR.chanceSucesso) {
    const percentual = ROUBAR.percentualMin + rng() * (ROUBAR.percentualMax - ROUBAR.percentualMin);
    const valor = Math.max(1, Math.min(ROUBAR.teto, Math.floor(carteiraVitima * percentual)));
    addMoedas(vitimaId, -valor);
    const depois = addMoedas(userId, valor);
    registrarExtrato(guildId, {
      remetenteId: vitimaId, destinatarioId: userId, valor,
      descricao: 'Roubo', origem: 'roubar', agora,
    });
    return { ok: true, sucesso: true, valor, antes, depois, carteiraVitimaDepois: carteiraVitima - valor };
  }
  const multa = Math.min(ROUBAR.multa, antes);
  if (multa > 0) {
    addMoedas(userId, -multa);
    addMoedas(vitimaId, multa);
  }
  const depois = antes - multa;
  const presoAte = agora + PRISAO_MS;
  store.prender(userId, presoAte);
  registrarExtrato(guildId, {
    remetenteId: userId, destinatarioId: vitimaId, valor: multa,
    descricao: 'Multa por tentativa de roubo', origem: 'roubar', agora,
  });
  return { ok: true, sucesso: false, valor: multa, clamp: multa < ROUBAR.multa, antes, depois, presoAte };
}

// ---------- /roleta ----------

function corDoNumero(numero) {
  if (numero === 0) return 'verde';
  return NUMEROS_VERMELHOS.has(numero) ? 'vermelho' : 'preto';
}

function girarRoleta({ userId, valor, cor, guildId = null, sistemaId = null, agora = Date.now(), rng = Math.random }) {
  if (!Number.isInteger(valor) || valor < ROLETA.apostaMin || valor > ROLETA.apostaMax) {
    return { ok: false, motivo: 'valor-invalido' };
  }
  if (!ROLETA.multiplicadores[cor]) return { ok: false, motivo: 'cor-invalida' };
  const antes = getCarteira(userId).moedas;
  if (antes < valor) return { ok: false, motivo: 'saldo-insuficiente', antes };

  const numero = Math.floor(rng() * 37); // 0–36, sorteio justo
  const corSorteada = corDoNumero(numero);
  const ganhou = corSorteada === cor;
  const pagamento = ganhou ? valor * ROLETA.multiplicadores[cor] : 0;
  const delta = pagamento - valor;
  // Débito e crédito num movimento só: nunca fica pela metade.
  const depois = delta !== 0 ? addMoedas(userId, delta) : antes;
  registrarExtrato(guildId, {
    remetenteId: userId, destinatarioId: sistemaId, valor,
    descricao: `Roleta: aposta no ${cor}`, origem: 'roleta', agora,
  });
  if (ganhou) {
    registrarExtrato(guildId, {
      remetenteId: sistemaId, destinatarioId: userId, valor: pagamento,
      descricao: `Roleta: saiu ${numero} ${corSorteada}`, origem: 'roleta', agora,
    });
  }
  return { ok: true, numero, corSorteada, corApostada: cor, ganhou, aposta: valor, pagamento, delta, antes, depois };
}

// ---------- /pescar, /caçar, /minerar ----------

function sortearRaridade(rng) {
  let sorteio = rng() * 100;
  for (const raridade of RARIDADES) {
    sorteio -= raridade.peso;
    if (sorteio < 0) return raridade;
  }
  return RARIDADES[0];
}

function coletar(tipo, { userId, guildId = null, sistemaId = null, agora = Date.now(), rng = Math.random }) {
  const cfg = COLETAS[tipo];
  const falta = faltaCooldown(tipo, userId, COLETA_COOLDOWN_MS, agora);
  if (falta > 0) return { ok: false, motivo: 'cooldown', faltaMs: falta };
  store.setUltimoUso(tipo, userId, agora);

  const raridade = sortearRaridade(rng);
  const item = escolher(rng, cfg.itens[raridade.chave]);
  const valor = inteiro(rng, raridade.min, raridade.max);
  const antes = getCarteira(userId).moedas;
  const depois = addMoedas(userId, valor);
  registrarExtrato(guildId, {
    remetenteId: sistemaId, destinatarioId: userId, valor,
    descricao: `${cfg.descricao}: ${item}`, origem: tipo, agora,
  });
  return { ok: true, item, raridade: raridade.chave, raridadeRotulo: raridade.rotulo, valor, antes, depois };
}

// ---------- /caixa ----------

// Faixa de prêmio exibível do nível: [mínimo, máximo].
function faixaPremioCaixa(cfg) {
  return [cfg.premios[0].min, cfg.premios[cfg.premios.length - 1].max];
}

function sortearPremioCaixa(cfg, rng) {
  let sorteio = rng() * 100;
  for (const faixa of cfg.premios) {
    sorteio -= faixa.peso;
    if (sorteio < 0) return inteiro(rng, faixa.min, faixa.max);
  }
  const ultima = cfg.premios[cfg.premios.length - 1];
  return inteiro(rng, ultima.min, ultima.max);
}

// Falta do cooldown compartilhado da caixa (ms) ou 0 se pode comprar.
function faltaCaixa(userId, agora = Date.now()) {
  return faltaCooldown('caixa', userId, CAIXA_COOLDOWN_MS, agora);
}

function abrirCaixa({ userId, nivel = 'comum', guildId = null, sistemaId = null, agora = Date.now(), rng = Math.random }) {
  const cfg = CAIXAS[nivel];
  if (!cfg) return { ok: false, motivo: 'nivel-invalido' };
  const falta = faltaCaixa(userId, agora);
  if (falta > 0) return { ok: false, motivo: 'cooldown', faltaMs: falta, nivel: cfg.chave };
  const antes = getCarteira(userId).moedas;
  if (antes < cfg.preco) {
    // Saldo insuficiente não consome o cooldown: juntando as moedas,
    // pode comprar na hora.
    return { ok: false, motivo: 'saldo-insuficiente', antes, preco: cfg.preco, nivel: cfg.chave };
  }
  // Cooldown gravado ANTES de aplicar: clique duplo no menu (ou
  // interação repetida) cai no cooldown e nunca debita duas vezes.
  store.setUltimoUso('caixa', userId, agora);
  const premio = sortearPremioCaixa(cfg, rng);
  const delta = premio - cfg.preco;
  const depois = delta !== 0 ? addMoedas(userId, delta) : antes;
  registrarExtrato(guildId, {
    remetenteId: userId, destinatarioId: sistemaId, valor: cfg.preco,
    descricao: `Compra de caixa (${cfg.rotulo.toLowerCase()})`, origem: 'caixa', agora,
  });
  registrarExtrato(guildId, {
    remetenteId: sistemaId, destinatarioId: userId, valor: premio,
    descricao: `Prêmio da caixa (${cfg.rotulo.toLowerCase()})`, origem: 'caixa', agora,
  });
  // XP do nível, respeitando o toggle por servidor (ganho 0 se off).
  const xpSorteado = inteiro(rng, cfg.xpMin, cfg.xpMax);
  const { perfil, subiu, ganho: xpGanho } = addXpQuantidade(guildId, userId, xpSorteado);
  return {
    ok: true, nivel: cfg.chave, rotulo: cfg.rotulo, preco: cfg.preco, premio, delta,
    antes, depois, xpGanho, subiu, nivelPerfil: perfil.nivel,
    proximoMs: CAIXA_COOLDOWN_MS,
  };
}

// ---------- /rep ----------

function darRep({ doadorId, alvoId, agora = Date.now() }) {
  if (alvoId === doadorId) return { ok: false, motivo: 'si-mesmo' };
  const ultima = store.ultimaDoacaoRep(doadorId);
  const falta = ultima ? Math.max(0, REP_COOLDOWN_MS - (agora - ultima)) : 0;
  if (falta > 0) return { ok: false, motivo: 'cooldown', faltaMs: falta };
  const total = store.registrarRep(doadorId, alvoId, agora);
  return { ok: true, total };
}

// ---------- painéis (container V2 sem accent, padrão da Kurova) ----------

// Painel de resultado: título com emoji, texto principal, linhas de
// detalhe e rodapé em -#. Sem accent, sem cor nenhuma. Com
// `lembrete: { comando, userId }`, ganha o botão "Definir lembrete"
// do /daily no fim (comandos com cooldown: sucesso e cooldown).
function painel({ emoji, titulo, texto, linhas = [], rodape = null, lembrete = null }) {
  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## ${emojiText(emoji)} ${titulo}`),
      new TextDisplayBuilder().setContent(texto),
    );
  if (linhas.length) {
    container.addSeparatorComponents(new SeparatorBuilder());
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  }
  if (rodape) {
    container.addSeparatorComponents(new SeparatorBuilder());
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${rodape}`));
  }
  if (lembrete) {
    container.addActionRowComponents(botaoLembrete(lembrete.comando, lembrete.userId));
  }
  return container;
}

// Linha padrão de saldo antes/depois na carteira.
function linhaSaldo(antes, depois, guildId) {
  const nome = nomeMoeda(guildId);
  return `**Carteira:** ${formatar(antes)} → **${formatar(depois)}** ${nome} ${emojiText('moeda')}`;
}

// ---------- painéis da /caixa ----------

// Preço/faixa em número inteiro (5.000, 30.000): o formatar da
// economia abrevia (5.00K) e aqui o valor exato importa na escolha.
function inteiroFormatado(valor) {
  return valor.toLocaleString('pt-BR');
}

// Select menu dos 3 níveis; o executor viaja no customId e o
// handler confere: só quem usou o /caixa compra na resposta dele.
function menuCaixas(userId, guildId) {
  const nome = nomeMoeda(guildId);
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`menu_caixa:${userId}`)
      .setPlaceholder('Escolha uma caixa para comprar e abrir')
      .addOptions(Object.values(CAIXAS).map((cfg) => {
        const [min, max] = faixaPremioCaixa(cfg);
        return new StringSelectMenuOptionBuilder()
          .setLabel(`${cfg.rotulo} — ${inteiroFormatado(cfg.preco)} ${nome}`)
          .setValue(cfg.chave)
          .setDescription(`Prêmio de ${inteiroFormatado(min)} a ${inteiroFormatado(max)} ${nome} + ${cfg.xpMin}–${cfg.xpMax} XP`)
          .setEmoji(emojiOption(cfg.emoji));
      })),
  );
}

// Painel de escolha: preço e faixa de prêmio de cada nível, saldo
// atual e o menu. Sem prometer resultado: prêmio é sorteio.
function painelCaixaEscolha({ userId, guildId = null }) {
  const nome = nomeMoeda(guildId);
  const saldo = getCarteira(userId).moedas;
  const linhas = Object.values(CAIXAS).map((cfg) => {
    const [min, max] = faixaPremioCaixa(cfg);
    return `${emojiText(cfg.emoji)} **${cfg.rotulo}:** ${inteiroFormatado(cfg.preco)} ${nome} `
      + `-# prêmio de ${inteiroFormatado(min)} a ${inteiroFormatado(max)} ${nome} + ${cfg.xpMin}–${cfg.xpMax} XP`;
  });
  linhas.push(`${emojiText('moeda')} **Carteira:** **${formatar(saldo)}** ${nome}`);
  const container = painel({
    emoji: 'presente',
    titulo: 'Caixa - Kurova',
    texto: 'Escolha uma caixa para comprar e abrir na hora. O prêmio é sorteado e pode vir abaixo do preço.',
    linhas,
    rodape: `Uma caixa a cada ${tempoRestanteLongo(CAIXA_COOLDOWN_MS)}, qualquer nível • O prêmio cai na carteira`,
  });
  container.addActionRowComponents(menuCaixas(userId, guildId));
  return container;
}

// Painel de cooldown (compartilhado entre os níveis), com lembrete.
function painelCaixaCooldown({ userId, faltaMs }) {
  return painel({
    emoji: 'presente',
    titulo: 'Caixa - Kurova',
    texto: `Você já comprou uma caixa! A próxima libera em **${tempoRestanteLongo(faltaMs)}**.`,
    lembrete: { comando: 'caixa', userId },
    rodape: 'O limite vale para qualquer nível de caixa.',
  });
}

// Painel de saldo insuficiente (não consome o cooldown).
function painelCaixaSaldo({ guildId = null, antes, preco, rotulo }) {
  const nome = nomeMoeda(guildId);
  return painel({
    emoji: 'presente',
    titulo: 'Caixa - Kurova',
    texto: `Saldo insuficiente: a ${rotulo.toLowerCase()} custa **${formatar(preco)}** ${nome} e você tem **${formatar(antes)}** na carteira.`,
    rodape: 'Junte moedas com /daily, /trabalhar, /pescar, /caçar e /minerar — ou saque do banco com /sacar. O limite de 6h não foi consumido.',
  });
}

// Painel do resultado da abertura, com botão de lembrete.
function painelCaixaResultado({ userId, guildId = null, r }) {
  const nome = nomeMoeda(guildId);
  const cfg = CAIXAS[r.nivel];
  const [min, max] = faixaPremioCaixa(cfg);
  const linhas = [
    `${emojiText('dinheiro')} **Custo:** -${formatar(r.preco)} ${nome}`,
    `${emojiText('mais')} **Prêmio:** +${formatar(r.premio)} ${emojiText('moeda')} ${nome}`,
  ];
  if (r.xpGanho > 0) {
    linhas.push(`${emojiText('estrela')} **XP:** +${r.xpGanho}${r.subiu ? ` — você subiu para o **nível ${r.nivelPerfil}**!` : ''}`);
  }
  linhas.push(linhaSaldo(r.antes, r.depois, guildId));
  return painel({
    emoji: cfg.emoji,
    titulo: 'Caixa - Kurova',
    texto: `<@${userId}> abriu uma **${r.rotulo.toLowerCase()}** e ganhou **${formatar(r.premio)}** ${nome}!`,
    linhas,
    lembrete: { comando: 'caixa', userId },
    rodape: `A ${r.rotulo.toLowerCase()} custa ${inteiroFormatado(r.preco)} ${nome} e o prêmio vai de ${inteiroFormatado(min)} a ${inteiroFormatado(max)} • Próxima caixa em ${tempoRestanteLongo(CAIXA_COOLDOWN_MS)}`,
  });
}

module.exports = {
  DIA_MS,
  PERIODICOS,
  CRIME,
  ROUBAR,
  PRISAO_MS,
  ROLETA,
  NUMEROS_VERMELHOS,
  COLETA_COOLDOWN_MS,
  COLETAS,
  RARIDADES,
  CAIXAS,
  CAIXA,
  CAIXA_COOLDOWN_MS,
  PREMIOS_CAIXA,
  REP_COOLDOWN_MS,
  TEXTOS_CRIME_SUCESSO,
  TEXTOS_CRIME_FALHA,
  tempoRestanteLongo,
  corDoNumero,
  resgatarPeriodico,
  cometerCrime,
  roubar,
  girarRoleta,
  coletar,
  faixaPremioCaixa,
  faltaCaixa,
  abrirCaixa,
  darRep,
  painel,
  linhaSaldo,
  menuCaixas,
  painelCaixaEscolha,
  painelCaixaCooldown,
  painelCaixaSaldo,
  painelCaixaResultado,
};
