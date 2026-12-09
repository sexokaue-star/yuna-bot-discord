// Cooldown anti-spam dos slash commands: 3 segundos por comando por
// usuário. O mapa é só memória (reinicia com o bot) e se limpa sozinho.
const COOLDOWN_MS = 3_000;
const ultimos = new Map(); // `${userId}:${comando}` -> timestamp

// Devolve 0 se pode usar, ou os segundos que faltam.
function emCooldown(userId, comando) {
  const chave = `${userId}:${comando}`;
  const ultimo = ultimos.get(chave) ?? 0;
  const falta = COOLDOWN_MS - (Date.now() - ultimo);
  if (falta > 0) return Math.ceil(falta / 1000);
  ultimos.set(chave, Date.now());
  if (ultimos.size > 5000) {
    const agora = Date.now();
    for (const [k, t] of ultimos) {
      if (agora - t > COOLDOWN_MS) ultimos.delete(k);
    }
  }
  return 0;
}

module.exports = { emCooldown, COOLDOWN_MS };
