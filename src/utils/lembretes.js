// Lembretes do daily: o usuário aperta "Definir lembrete" e a Yuna
// avisa por DM quando o daily dele estiver disponível de novo.
// Fica em src/data/lembretes.json: { userId: { remindAt } }.
const { read, write } = require('../database/db');

function getLembretes() {
  return read('lembretes.json');
}

function temLembrete(userId) {
  return !!getLembretes()[userId];
}

function setLembrete(userId, remindAt) {
  const all = getLembretes();
  all[userId] = { remindAt };
  write('lembretes.json', all);
}

function removerLembrete(userId) {
  const all = getLembretes();
  delete all[userId];
  write('lembretes.json', all);
}

// Verifica os lembretes vencidos e avisa por DM (chamado a cada minuto).
async function verificarLembretes(client) {
  const agora = Date.now();
  for (const [userId, l] of Object.entries(getLembretes())) {
    if (agora < l.remindAt) continue;
    removerLembrete(userId);
    try {
      const user = await client.users.fetch(userId);
      await user.send('⏰ Seu **daily** já está disponível! Use /daily para coletar sua recompensa. 💜');
    } catch {
      // DM fechada — ignora e segue
    }
  }
}

module.exports = { getLembretes, temLembrete, setLembrete, removerLembrete, verificarLembretes };
