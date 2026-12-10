// /trabalhos: lista visual das profissões (desbloqueadas e bloqueadas)
// e menu para escolher/trocar de profissão. A escolha é salva por
// servidor (jobs.json) e vale para o /trabalhar. Profissão bloqueada
// não pode ser escolhida — o menu avisa quantos níveis faltam.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerTrabalhos, menuTrabalhos } = require('../../systems/jobs/painel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('trabalhos')
    .setDescription('💼 Veja as profissões e escolha a sua'),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: 'As profissões só funcionam dentro de um servidor.', flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.reply({
      components: [
        containerTrabalhos(interaction.client, interaction.guild.id, interaction.user),
        menuTrabalhos(interaction.guild.id, interaction.user.id),
      ],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
