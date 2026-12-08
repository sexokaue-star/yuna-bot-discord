// Registra os slash commands no Discord (global ou só no seu servidor).
// Rode: npm run deploy
require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const { REST, Routes } = require('discord.js');

const commands = [];

// Lê os comandos por categoria (src/commands/*/*.js)
function carregarComandos(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) carregarComandos(full);
    else if (entry.name.endsWith('.js')) {
      commands.push(require(full).data.toJSON());
    }
  }
}
carregarComandos(path.join(__dirname, 'commands'));

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log(`Registrando ${commands.length} comandos...`);
    // Com GUILD_ID: aparece na hora, só no seu servidor (recomendado pra testar).
    // Sem GUILD_ID: global, pode levar até 1h pra aparecer em todos os servidores.
    const route = process.env.GUILD_ID
      ? Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID)
      : Routes.applicationCommands(process.env.CLIENT_ID);
    await rest.put(route, { body: commands });
    console.log('✅ Comandos registrados!');
  } catch (err) {
    console.error('❌ Erro ao registrar:', err);
  }
})();
