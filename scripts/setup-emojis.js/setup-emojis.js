// Cria os emojis personalizados da Yuna no servidor (uma vez só).
// Uso: node scripts/setup-emojis.js
// Usa DISCORD_TOKEN e GUILD_ID do .env. Depois de criar, imprime o bloco
// DEFAULTS para colar em src/utils/emojis.js.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');
const { EMOJIS } = require('../src/utils/emojis');

const token = process.env.DISCORD_TOKEN;
const guildId = process.env.GUILD_ID;
if (!token || !guildId) {
  console.error('Faltam DISCORD_TOKEN ou GUILD_ID no .env');
  process.exit(1);
}

(async () => {
  const rest = new REST({ version: '10' }).setToken(token);
  const existentes = await rest.get(Routes.guildEmojis(guildId));
  const porNome = new Map(existentes.map((e) => [e.name, e]));
  const resultado = {};
  for (const [key, def] of Object.entries(EMOJIS)) {
    const nome = def.file.replace('.gif', '');
    if (porNome.has(nome)) {
      const e = porNome.get(nome);
      resultado[key] = `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;
      console.log('já existe:', nome, resultado[key]);
      continue;
    }
    const buf = fs.readFileSync(path.join(__dirname, '..', 'assets', 'emojis', def.file));
    const img = `data:image/gif;base64,${buf.toString('base64')}`;
    try {
      const e = await rest.post(Routes.guildEmojis(guildId), {
        body: { name: nome, image: img },
      });
      resultado[key] = `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;
      console.log('criado:', nome, resultado[key]);
    } catch (err) {
      console.error('ERRO ao criar', nome, '-', err.message, err.rawError?.message ?? '');
    }
  }
  console.log('\nCole em src/utils/emojis.js, dentro de DEFAULTS:');
  console.log(`  '${guildId}': ${JSON.stringify(resultado, null, 2)},`);
})().catch((err) => {
  console.error('Falhou:', err.message);
  process.exit(1);
});
