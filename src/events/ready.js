// Evento: bot pronto e logado — define o status (presence) da Kurova.
const fs = require('node:fs');
const path = require('node:path');
const { Events } = require('discord.js');
const { ensureAppEmojis } = require('../utils/emojis');
const { verificarLembretes } = require('../utils/lembretes');
const { iniciar: iniciarBackup } = require('../utils/persistencia');
const { iniciarPresenca } = require('../systems/presenca');

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    console.log(`✅ Logado como ${client.user.tag} — ${client.guilds.cache.size} servidor(es)`);

    // Os dados (config, lembretes, níveis, economia...) já foram
    // restaurados do GitHub antes do login (em index.js). Aqui só
    // liga o backup automático (envio a cada 60s + ao desligar).
    iniciarBackup();

    // Identifica o dono da aplicação (quem pode abrir o /dono e quem
    // passa pela manutenção). Fica em cache; falha aqui não derruba
    // o bot — o /dono tenta de novo ao abrir.
    const { garantirDono } = require('../systems/dono/owner');
    await garantirDono(client).catch(() => {});

    // Cria os emojis da Kurova (da aplicação) que ainda faltam
    try {
      await ensureAppEmojis(client);
    } catch (err) {
      console.error('❌ Erro ao preparar os emojis da Kurova:', err.message);
    }

    // Status rotativo da Kurova (config em src/systems/presenca/).
    // A rotação é aleatória, sem repetir o anterior, e só existe um
    // intervalo por processo — o módulo guarda isso sozinho.
    iniciarPresenca(client);

    // Banimentos temporários: desbane quem venceu (inclusive durante
    // o desligamento) e confere a cada minuto.
    require('../systems/moderacao/moderacaoStore').iniciarTempbans(client);

    // Troca o avatar da Kurova a cada 1 hora, girando entre as 4 artes.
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
        console.log(`🖼️ Avatar da Kurova trocado: ${path.basename(arquivo)}`);
      } catch (err) {
        console.error('Não consegui trocar o avatar da Kurova:', err.message);
      }
    };
    setInterval(() => { trocarAvatar().catch(() => {}); }, 60 * 60 * 1000);

    // Avisa no canal quem pediu lembrete de cooldown (verifica a cada minuto)
    setInterval(() => { verificarLembretes(client).catch(() => {}); }, 60_000);
  },
};
