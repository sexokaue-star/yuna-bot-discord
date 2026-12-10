// Sistema de LOGS — fila de processamento.
// Envia os logs em sequência, com pausa entre envios, para respeitar
// os rate limits do Discord (ex.: exclusão em massa gera 1 log
// agregado, não N envios). Falha de envio não derruba o bot: o erro
// é registrado e a fila segue. Fila por canal (chave = channelId).
const INTERVALO_MS = 1200;

const filas = new Map(); // channelId -> { itens: [], processando: bool }
const falhasRecentes = new Map(); // guildId -> [{ em, motivo }]

function registrarFalha(guildId, motivo) {
  const lista = falhasRecentes.get(guildId) ?? [];
  lista.unshift({ em: Date.now(), motivo: String(motivo).slice(0, 200) });
  falhasRecentes.set(guildId, lista.slice(0, 10));
}

function getFalhas(guildId) {
  return falhasRecentes.get(guildId) ?? [];
}

function enfileirar(channelId, enviar) {
  return new Promise((resolve) => {
    let fila = filas.get(channelId);
    if (!fila) {
      fila = { itens: [], processando: false };
      filas.set(channelId, fila);
    }
    fila.itens.push({ enviar, resolve });
    processarFila(channelId, fila).catch(() => {});
  });
}

async function processarFila(channelId, fila) {
  if (fila.processando) return;
  fila.processando = true;
  try {
    while (fila.itens.length > 0) {
      const item = fila.itens.shift();
      try {
        const resultado = await item.enviar();
        item.resolve({ ok: true, resultado });
      } catch (err) {
        item.resolve({ ok: false, erro: err });
      }
      // Pausa entre envios no mesmo canal (rate limit do Discord).
      if (fila.itens.length > 0) await new Promise((r) => setTimeout(r, INTERVALO_MS));
    }
  } finally {
    fila.processando = false;
    if (fila.itens.length === 0) filas.delete(channelId);
  }
}

function tamanhoFila(channelId) {
  return filas.get(channelId)?.itens.length ?? 0;
}

module.exports = { INTERVALO_MS, enfileirar, registrarFalha, getFalhas, tamanhoFila };
