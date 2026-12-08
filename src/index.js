// Xodó Bot — discord.js v14
// Slash commands + botões + menus + modal + embeds + moderação.
// Rode: npm install && npm run deploy && npm start
require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Client,
  Collection,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  ModalBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.commands = new Collection();

// Carrega todos os comandos de src/commands/*.js
const commandsPath = path.join(__dirname, 'commands');
for (const file of fs.readdirSync(commandsPath).filter((f) => f.endsWith('.js'))) {
  const command = require(path.join(commandsPath, file));
  if (command.data && command.execute) client.commands.set(command.data.name, command);
}

client.once(Events.ClientReady, (c) => {
  console.log(`✅ Logado como ${c.user.tag}`);
});

// ---- XP por mensagem (níveis) ----
client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;
  const { addXp } = require('./utils/xp');
  const res = addXp(message.author.id);
  if (res?.subiu) {
    await message.channel.send(
      `🎉 Parabéns <@${message.author.id}>! Você subiu para o **nível ${res.perfil.nivel}**!`,
    );
  }
});

// ---- Boas-vindas ----
client.on(Events.GuildMemberAdd, async (member) => {
  const { read } = require('./utils/db');
  const config = read('config.json')[member.guild.id] ?? {};
  const canalId = config.welcomeChannelId ?? member.guild.systemChannelId;
  const canal = canalId ? member.guild.channels.cache.get(canalId) : null;
  if (!canal || !canal.isTextBased()) return;
  const embed = new EmbedBuilder()
    .setTitle(`👋 Bem-vindo(a), ${member.user.username}!`)
    .setDescription(`Seja bem-vindo(a) ao **${member.guild.name}**! Você é o membro nº **${member.guild.memberCount}**.`)
    .setThumbnail(member.user.displayAvatarURL())
    .setColor(0x8b5cf6)
    .setTimestamp();
  await canal.send({ content: `<@${member.id}>`, embeds: [embed] });
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    // ---- Slash commands ----
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;
      await command.execute(interaction);
      return;
    }

    // ---- Botão: abrir modal de sugestão ----
    if (interaction.isButton() && interaction.customId === 'abrir_sugestao') {
      const modal = new ModalBuilder()
        .setCustomId('modal_sugestao')
        .setTitle('Enviar sugestão');
      const input = new TextInputBuilder()
        .setCustomId('texto_sugestao')
        .setLabel('Sua sugestão')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(500);
      modal.addComponents(new ActionRowBuilder().addComponents(input));
      await interaction.showModal(modal);
      return;
    }

    // ---- Modal enviado ----
    if (interaction.isModalSubmit() && interaction.customId === 'modal_sugestao') {
      const texto = interaction.fields.getTextInputValue('texto_sugestao');
      const embed = new EmbedBuilder()
        .setTitle('💡 Nova sugestão')
        .setDescription(texto)
        .setColor(0x8b5cf6)
        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      await interaction.reply({ embeds: [embed] });
      return;
    }

    // ---- Menu de cargos (select menu) ----
    if (interaction.isStringSelectMenu() && interaction.customId === 'menu_cargos') {
      const escolhido = interaction.values[0];
      await interaction.reply({
        content: `Você escolheu: **${escolhido}** (ligue isso a um cargo real no seu servidor)`,
        ephemeral: true,
      });
    }
  } catch (err) {
    console.error(err);
    const msg = { content: '❌ Deu erro aqui, tenta de novo.', ephemeral: true };
    if (interaction.replied || interaction.deferred) await interaction.followUp(msg);
    else await interaction.reply(msg);
  }
});

// Exemplo de botão + menu prontos (reutilizáveis em qualquer comando)
function botoesExemplo() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('abrir_sugestao').setLabel('💡 Sugerir').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('site').setLabel('Site').setStyle(ButtonStyle.Link).setURL('https://discord.com'),
  );
}

function menuCargosExemplo() {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('menu_cargos')
      .setPlaceholder('Escolha um cargo')
      .addOptions(
        new StringSelectMenuOptionBuilder().setLabel('Anúncios').setValue('Anúncios').setEmoji('📢'),
        new StringSelectMenuOptionBuilder().setLabel('Eventos').setValue('Eventos').setEmoji('🎉'),
        new StringSelectMenuOptionBuilder().setLabel('Jogos').setValue('Jogos').setEmoji('🎮'),
      ),
  );
}

client.botoesExemplo = botoesExemplo;
client.menuCargosExemplo = menuCargosExemplo;

if (!process.env.DISCORD_TOKEN) {
  console.error('❌ Faltou o DISCORD_TOKEN no .env');
  process.exit(1);
}
client.login(process.env.DISCORD_TOKEN);
