import { ContainerBuilder, MessageFlags, SeparatorBuilder, TextDisplayBuilder, type ChatInputCommandInteraction } from "discord.js";
export const fmt = (n: number) => n.toLocaleString("pt-BR");
export function panel(title: string, body: string): ContainerBuilder {
  return new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}`))
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(body.slice(0, 3500)));
}
export async function replyPanel(interaction: ChatInputCommandInteraction, title: string, body: string, ephemeral = false) {
  await interaction.reply({ components: [panel(title, body)], flags: MessageFlags.IsComponentsV2 | (ephemeral ? MessageFlags.Ephemeral : 0), allowedMentions: { parse: [] } });
}
