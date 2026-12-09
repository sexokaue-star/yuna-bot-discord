// Armazenamento simples em JSON (data/*.json). Troque por SQLite/Mongo quando crescer.
const fs = require('node:fs');
const path = require('node:path');

const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

function file(name) {
  return path.join(dataDir, name);
}

function read(name, fallback = {}) {
  try {
    return JSON.parse(fs.readFileSync(file(name), 'utf8'));
  } catch {
    return fallback;
  }
}

function write(name, data) {
  fs.writeFileSync(file(name), JSON.stringify(data, null, 2));
  // Marca para backup no GitHub (persistência): só os arquivos da
  // lista em persistencia.js são enviados; os demais (ex.:
  // app-emojis.json, config.json, lembretes.json) têm outro dono.
  try {
    require('../utils/persistencia').marcarSujo(name);
  } catch {}
}

module.exports = { read, write };
