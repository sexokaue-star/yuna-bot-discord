// Cria os emojis da APLICAÇÃO da Yuna (uma vez só, manual).
// Uso: node scripts/setup-emojis.js
// Usa DISCORD_TOKEN e CLIENT_ID do .env. Os emojis da aplicação pertencem
// à própria Yuna e funcionam em qualquer servidor, sem criar nada por servidor.
// (O bot também faz isso sozinho quando liga, em src/utils/emojis.js.)
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');
const { EMOJIS } = require('../src/utils/emojis');

const token = process.env.DISCORD_TOKEN;
const appId = process.env.CLIENT_ID;
if (!token || !appId) {
  console.error('Faltam DISCORD_TOKEN ou CLIENT_ID no .env');
  process.exit(1);
}

(async () => {
  const rest = new REST({ version: '10' }).setToken(token);
  const res = await rest.get(Routes.applicationEmojis(appId));
  const existentes = res.items ?? [];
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
      const e = await rest.post(Routes.applicationEmojis(appId), {
        body: { name: nome, image: img },
      });
      resultado[key] = `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;
      console.log('criado:', nome, resultado[key]);
    } catch (err) {
      console.error('ERRO ao criar', nome, '-', err.message, err.rawError?.message ?? '');
    }
  }
  console.log('\nMapa de emojis da aplicação:');
  console.log(JSON.stringify(resultado, null, 2));
})().catch((err) => {
  console.error('Falhou:', err.message);
  process.exit(1);
});
