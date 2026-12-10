// Yuna — discord.js v14
// Comandos em src/commands/<categoria>/, eventos em src/events/,
// banco de dados (JSON) em src/database/.
// Rode: npm install && npm run deploy && npm start
require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const { Client, Collection, GatewayIntentBits } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildScheduledEvents,
    GatewayIntentBits.MessageContent,
  ],
});

client.commands = new Collection();

// Carrega todos os comandos, por categoria (src/commands/*/*.js)
function carregarComandos(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) carregarComandos(full);
    else if (entry.name.endsWith('.js')) {
      const command = require(full);
      if (command.data && command.execute) client.commands.set(command.data.name, command);
    }
  }
}
carregarComandos(path.join(__dirname, 'commands'));
console.log(`📦 ${client.commands.size} comandos carregados`);

// Carrega todos os eventos (src/events/*.js)
const eventsPath = path.join(__dirname, 'events');
for (const file of fs.readdirSync(eventsPath).filter((f) => f.endsWith('.js'))) {
  const event = require(path.join(eventsPath, file));
  if (event.once) client.once(event.name, (...args) => event.execute(...args));
  else client.on(event.name, (...args) => event.execute(...args));
}

const { botoesExemplo, menuCargosExemplo } = require('./utils/embeds');
client.botoesExemplo = botoesExemplo;
client.menuCargosExemplo = menuCargosExemplo;

if (!process.env.DISCORD_TOKEN) {
  console.error('❌ Faltou o DISCORD_TOKEN no .env');
  process.exit(1);
}

// Anti-crash: um erro inesperado não derruba o bot.
process.on('unhandledRejection', (err) => console.error('❌ Erro não tratado:', err));
process.on('uncaughtException', (err) => console.error('❌ Exceção não capturada:', err));

// Restaura os dados salvos no GitHub ANTES de logar: nenhuma mensagem
// ou comando pode chegar antes e criar arquivos vazios que impediriam
// a restauração (o disco do Render começa vazio a cada deploy).
const { baixarDoGitHub } = require('./database/config');
const { baixarDoGitHub: baixarLembretesDoGitHub } = require('./utils/lembretes');
const { restaurar: restaurarDados } = require('./utils/persistencia');

(async () => {
  await baixarDoGitHub().catch(() => {});
  await baixarLembretesDoGitHub().catch(() => {});
  await restaurarDados().catch(() => {});
  await client.login(process.env.DISCORD_TOKEN);
})();

// Servidor HTTP mínimo: o Render (Web Service) exige uma porta aberta,
// senão ele derruba o serviço. O bot em si não precisa disso.
const http = require('node:http');
const PORT = process.env.PORT || 3000;
http
  .createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Yuna online 💜');
  })
  .listen(PORT, () => console.log(`🌐 HTTP na porta ${PORT}`));
