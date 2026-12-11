// /bio — definir ou remover a frase do seu /perfil. Grátis, uma
// linha só, até 100 caracteres, sem @everyone/@here e sem links
// (a bio aparece no cartão público do /perfil). Sem bio, o /perfil
// mostra a frase padrão "Use /bio definir para alterar esta frase."
const {MessageFlags, SlashCommandBuilder} = require('discord.js');
const { emojiText } = require('../../utils/emojis');
const { BIO_MAX, setBio, removerBio } = require('../../systems/loja/store');

const MOTIVOS = {
  bio_vazia: 'Escreva um texto para a sua bio.',
  bio_longa: `A bio tem no máximo ${BIO_MAX} caracteres.`,
  bio_proibida: 'A bio não pode ter @everyone, @here nem links.',
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('bio')
    .setDescription('✏️ Defina ou remova a frase do seu perfil')
    .addSubcommand((s) => s
      .setName('definir')
      .setDescription('Define a sua bio')
      .addStringOption((o) => o.setName('texto').setDescription('A sua frase (até 100 caracteres)').setRequired(true).setMaxLength(BIO_MAX)))
    .addSubcommand((s) => s
      .setName('remover')
      .setDescription('Remove a sua bio (volta a frase padrão)')),
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    if (sub === 'remover') {
      removerBio(interaction.user.id);
      await interaction.reply({ content: `${emojiText('status_on')} Bio removida! Seu /perfil voltou a mostrar a frase padrão.`, flags: MessageFlags.Ephemeral });
      return;
    }
    const texto = interaction.options.getString('texto');
    const res = setBio(interaction.user.id, texto);
    if (!res.ok) {
      await interaction.reply({ content: `${emojiText('status_off')} ${MOTIVOS[res.motivo] ?? 'Não consegui salvar essa bio.'}`, flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.reply({ content: `${emojiText('status_on')} Bio definida: “${res.bio}”`, flags: MessageFlags.Ephemeral });
  },
};
