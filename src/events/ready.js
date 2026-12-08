// Evento: bot pronto e logado — define o status (presence) da Yuna.
const { ActivityType, Events } = require('discord.js');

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
  execute(client) {
    console.log(`✅ Logado como ${client.user.tag} — ${client.guilds.cache.size} servidor(es)`);

    let i = 0;
    const trocarStatus = () => {
      const s = STATUS[i % STATUS.length];
      i += 1;
      client.user.setPresence({ activities: [{ name: s.name, type: s.type }], status: 'online' });
    };
    trocarStatus();
    // Troca o status a cada 30 segundos
    setInterval(trocarStatus, 30_000);
  },
};
