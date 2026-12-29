import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder,
  SeparatorBuilder, TextDisplayBuilder,
} from "discord.js";
import type { SuggestionRecord, VoteCounts } from "../database/repositories/suggestionRepository.js";

/** Mensagem de sugestão em Components V2: preto, limpo, sem accent. */
export function buildSuggestionMessage(suggestion: SuggestionRecord, counts: VoteCounts): ContainerBuilder {
  const total = counts.up + counts.down;
  const pct = total ? Math.round((counts.up / total) * 100) : 0;
  return new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `## Sugestão\n${suggestion.content}\n-# Por <@${suggestion.authorId}>`,
    ))
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `A favor: **${counts.up}** · Contra: **${counts.down}**${total ? ` · ${pct}% a favor` : ""}\n-# Um voto por pessoa. Votar de novo no mesmo lado remove o voto.`,
    ))
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(`sugestao:voto:${suggestion.id}:1`)
        .setLabel(`A favor (${counts.up})`).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`sugestao:voto:${suggestion.id}:-1`)
        .setLabel(`Contra (${counts.down})`).setStyle(ButtonStyle.Secondary),
    ));
}
