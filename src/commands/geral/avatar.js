// /avatar reformulado (Components V2): painel premium para ver o avatar,
// o banner e as informações públicas de um usuário, navegando no mesmo
// painel. Resposta pública, como o /userinfo. A view inicial é o avatar
// e não precisa de fetch — o banner e a cor de destaque só são buscados
// quando o usuário troca de view (src/events/avatarInteractions.js).
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerAvatarPainel } = require('../../systems/avatar/painel');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription('🖼️ Veja o avatar de um usuário')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    // Com opção, o membro é o do alvo (null se não está no servidor);
    // sem opção, é o do executor. Na DM não há membro.
    const temOpcao = interaction.options.getUser('usuario') != null;
    const member = interaction.guild
      ? (temOpcao ? interaction.options.getMember('usuario') : interaction.member ?? null)
      : null;
    try {
      await interaction.reply({
        components: [containerAvatarPainel({ user, member, view: 'avatar', executorId: interaction.user.id })],
        flags: MessageFlags.IsComponentsV2,
      });
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('[avatar] Não consegui responder:', err.message);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: `${emojiText('status_off')} Não consegui mostrar esse avatar, tenta de novo.`, flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    }
  },
};
