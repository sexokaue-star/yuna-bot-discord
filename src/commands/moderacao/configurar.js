const fs = require('fs');
const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { containerConfigBoasVindas } = require('../../utils/boasVindasComponents');
const { EMOJIS, emojiFilePath, setEmojiMap } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('configurar')
    .setDescription('Configurações do servidor (só admin)')
    .addSubcommand((s) =>
      s.setName('boas-vindas').setDescription('Abrir o painel de boas-vindas (só você vê)'),
    )
    .addSubcommand((s) =>
      s
        .setName('emojis')
        .setDescription('Criar os emojis animados da Yuna neste servidor'),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    if (interaction.options.getSubcommand() === 'boas-vindas') {
      await interaction.reply({
        components: [containerConfigBoasVindas(interaction.guild)],
        flags: MessageFlags.IsComponentsV2,
        ephemeral: true,
      });
      return;
    }

    if (interaction.options.getSubcommand() === 'emojis') {
      await interaction.deferReply({ ephemeral: true });
      const existentes = await interaction.guild.emojis.fetch();
      const porNome = new Map(existentes.map((e) => [e.name, e]));
      const mapa = {};
      const criados = [];
      const erros = [];
      for (const [key, def] of Object.entries(EMOJIS)) {
        const nome = def.file.replace('.gif', '');
        try {
          if (porNome.has(nome)) {
            const e = porNome.get(nome);
            mapa[key] = `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;
            continue;
          }
          const e = await interaction.guild.emojis.create({
            name: nome,
            attachment: fs.readFileSync(emojiFilePath(key)),
          });
          mapa[key] = `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;
          criados.push(nome);
        } catch (err) {
          erros.push(`${nome}: ${err.message}`);
        }
      }
      setEmojiMap(interaction.guildId, mapa);
      const linhas = [`${Object.keys(mapa).length} emojis da Yuna prontos neste servidor!`];
      if (criados.length) linhas.push(`Criados agora: ${criados.join(', ')}`);
      if (erros.length) linhas.push(`Não deu pra criar: ${erros.join(' | ')}`);
      linhas.push('Eles já aparecem no painel de boas-vindas (/configurar boas-vindas).');
      await interaction.editReply({ content: linhas.join('\n') });
    }
  },
};
