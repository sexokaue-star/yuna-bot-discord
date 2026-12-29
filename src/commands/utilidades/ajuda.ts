import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import type { Command } from '../../structures/client.js';
import { getGuildConfig } from '../../database/index.js';
import { emoji } from '../../config/emojis.js';

const ajuda: Command = {
  data: new SlashCommandBuilder().setName('ajuda').setDescription('Mostra os comandos e módulos ativos neste servidor.'),
  execute: async (interaction, client) => {
    const cfg = interaction.guildId ? await getGuildConfig(interaction.guildId) : null;
    const cmds = [...client.commands.values()]
      .filter((c) => !cfg || cfg.commandToggles[c.data.name] !== false)
      .map((c) => `\`/${c.data.name}\` — ${c.data.description}`)
      .join('\n');
    const modulos = cfg
      ? Object.entries(cfg.modules).filter(([, on]) => on).map(([m]) => m).join(', ') || 'nenhum'
      : '—';
    await interaction.reply({
      content: `${emoji('heart')} **Kurova**\n${cmds || 'Nenhum comando ativo aqui.'}\n\nMódulos ativos: ${modulos}\nConfigure tudo no painel: ${(process.env.PUBLIC_URL||'https://kurova-bot.onrender.com').replace(/\/$/,'')}/dashboard`,
      flags: MessageFlags.Ephemeral,
    });
  },
};
export default ajuda;
