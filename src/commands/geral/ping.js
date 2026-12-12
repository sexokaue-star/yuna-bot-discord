const { ContainerBuilder, MessageFlags, SlashCommandBuilder, TextDisplayBuilder } = require('discord.js');
const { emojiText } = require('../../utils/emojis');
const persistencia = require('../../utils/persistencia');

// "há 5s", "há 2min", "há 1h 20min" — a partir de um timestamp real.
function haQuantoTempo(timestamp, agora = Date.now()) {
  const segundos = Math.max(0, Math.floor((agora - timestamp) / 1000));
  if (segundos < 60) return `há ${segundos}s`;
  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `há ${minutos}min`;
  const horas = Math.floor(minutos / 60);
  const restoMin = minutos % 60;
  if (horas < 24) return restoMin ? `há ${horas}h ${restoMin}min` : `há ${horas}h`;
  const dias = Math.floor(horas / 24);
  return `há ${dias}d ${horas % 24}h`;
}

// Uptime legível a partir dos ms reais do client.
function formatarUptime(ms) {
  const totalMin = Math.floor(ms / 60_000);
  const dias = Math.floor(totalMin / 1440);
  const horas = Math.floor((totalMin % 1440) / 60);
  const minutos = totalMin % 60;
  if (dias > 0) return `${dias}d ${horas}h ${minutos}min`;
  if (horas > 0) return `${horas}h ${minutos}min`;
  return `${minutos}min`;
}

function montarPainel(interaction, respostaMs) {
  const client = interaction.client;
  const latencia = client.ws?.ping;
  const db = persistencia.statusDatabase();

  const linhas = [`# ${emojiText('raquete')} Pong!`];
  // ws.ping é -1 até o primeiro heartbeat: não inventa número.
  linhas.push(Number.isFinite(latencia) && latencia >= 0
    ? `• **Latência da API:** \`${Math.round(latencia)} ms\``
    : '• **Latência da API:** `medindo…`');
  linhas.push(`• **Tempo de resposta:** \`${respostaMs} ms\``);
  linhas.push(`• **Database:** \`${db.ativa ? 'ativa' : 'inativa'}\``);
  linhas.push(db.ultimoBackupEm
    ? `◦ Último backup salvo ${haQuantoTempo(db.ultimoBackupEm)}`
    : '◦ Nenhum backup salvo nesta sessão ainda');
  if (db.pendentes > 0) {
    linhas.push(`◦ ${db.pendentes} ${db.pendentes === 1 ? 'arquivo aguardando' : 'arquivos aguardando'} o próximo backup`);
  }

  const extras = [];
  if (Number.isFinite(client.uptime) && client.uptime >= 0) extras.push(`Online há ${formatarUptime(client.uptime)}`);
  const servidores = client.guilds?.cache?.size;
  if (Number.isFinite(servidores)) extras.push(`${servidores} ${servidores === 1 ? 'servidor' : 'servidores'}`);
  const comandos = client.commands?.size;
  if (Number.isFinite(comandos)) extras.push(`${comandos} comandos`);
  if (extras.length) linhas.push(`-# ${extras.join(' • ')}`);

  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(linhas.join('\n')),
    );
}

module.exports = {
  data: new SlashCommandBuilder().setName('ping').setDescription('Veja a latência e o status da Kurova'),
  async execute(interaction) {
    const inicio = Date.now();
    // Efêmero: só quem usou vê. O defer também é a medição honesta
    // do tempo de resposta (ida e volta até o Discord responder).
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const respostaMs = Date.now() - inicio;
    await interaction.editReply({
      components: [montarPainel(interaction, respostaMs)],
      flags: MessageFlags.IsComponentsV2,
    });
  },
  // Exportados para teste.
  haQuantoTempo,
  formatarUptime,
  montarPainel,
};
