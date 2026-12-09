// Evento: bot pronto e logado — define o status (presence) da Yuna.
const fs = require('node:fs');
const path = require('node:path');
const { ActivityType, Events } = require('discord.js');
const { ensureAppEmojis } = require('../utils/emojis');
const { baixarDoGitHub } = require('../database/config');
const { baixarDoGitHub: baixarLembretesDoGitHub, verificarLembretes } = require('../utils/lembretes');
const { restaurar: restaurarDados, iniciar: iniciarBackup } = require('../utils/persistencia');

// Status que giram de tempos em tempos (letras normais, nada em CAPS)
const STATUS = [
  { name: '🎮 /ajuda', type: ActivityType.Playing },
  { name: '💬 me mencione!', type: ActivityType.Listening },
  { name: '🌟 shard 1 de 1', type: ActivityType.Playing },
  { name: '👥 nos servidores', type: ActivityType.Watching },
];

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    console.log(`✅ Logado como ${client.user.tag} — ${client.guilds.cache.size} servidor(es)`);

    // Restaura as configurações de boas-vindas salvas no GitHub
    // (o disco do Render é apagado a cada deploy)
    await baixarDoGitHub().catch(() => {});

    // Restaura os lembretes do daily salvos no GitHub (mesmo motivo)
    await baixarLembretesDoGitHub().catch(() => {});

    // Restaura níveis, moedas, daily e demais dados salvos no GitHub
    // (mesmo motivo: o disco do Render é apagado a cada deploy) e
    // liga o backup automático (envio a cada 60s + ao desligar).
    await restaurarDados().catch(() => {});
    iniciarBackup();

    // Cria os emojis da Yuna (da aplicação) que ainda faltam
    try {
      await ensureAppEmojis(client);
    } catch (err) {
      console.error('❌ Erro ao preparar os emojis da Yuna:', err.message);
    }

    let i = 0;
    const trocarStatus = () => {
      const s = STATUS[i % STATUS.length];
      i += 1;
      client.user.setPresence({ activities: [{ name: s.name, type: s.type }], status: 'online' });
    };
    trocarStatus();
    // Troca o status a cada 30 segundos
    setInterval(trocarStatus, 30_000);

    // Troca o avatar da Yuna a cada 1 hora, girando entre as 4 artes.
    // A cada minuto é impossível: o Discord só permite 2 trocas de
    // avatar por hora — mais que isso dá 429 e pode marcar o bot.
    const AVATARES = ['yuna1.png', 'yuna2.png', 'yuna3.png', 'yuna4.png']
      .map((f) => path.join(__dirname, '..', '..', 'assets', 'avatars', f))
      .filter((f) => fs.existsSync(f));
    let avatarIdx = 0;
    const trocarAvatar = async () => {
      if (AVATARES.length === 0) return;
      const arquivo = AVATARES[avatarIdx % AVATARES.length];
      avatarIdx += 1;
      try {
        await client.user.setAvatar(fs.readFileSync(arquivo));
        console.log(`🖼️ Avatar da Yuna trocado: ${path.basename(arquivo)}`);
      } catch (err) {
        console.error('Não consegui trocar o avatar da Yuna:', err.message);
      }
    };
    setInterval(() => { trocarAvatar().catch(() => {}); }, 60 * 60 * 1000);
  },
};
