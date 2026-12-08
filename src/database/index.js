// Banco de dados da Yuna — tudo em JSON na pasta data/.
// Troque por SQLite/Mongo quando o bot crescer.
const db = require('./db');
const levels = require('./levels');
const economy = require('./economy');
const config = require('./config');

module.exports = { db, levels, economy, config };
