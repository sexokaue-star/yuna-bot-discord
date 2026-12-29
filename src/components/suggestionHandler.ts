import { MessageFlags } from "discord.js";
import { guildService, suggestionService } from "../modules/shared.js";
import type { ComponentHandler } from "../structures/types.js";
import { UserError } from "../utils/errors.js";
import { buildSuggestionMessage } from "./suggestionPanel.js";

/** Botões de voto das sugestões, roteados pelo prefixo "sugestao". */
export const suggestionComponentHandler: ComponentHandler = {
  prefix: "sugestao",
  async execute(interaction, parts) {
    if (!interaction.isButton()) return;
    if (!interaction.inGuild() || !interaction.guild) {
      throw new UserError("Vote dentro do servidor.");
    }
    const [action, suggestionId, rawValue] = parts;
    if (action !== "voto" || !suggestionId) return;
    const value = Number(rawValue);
    if (value !== 1 && value !== -1) return;

    const toggles = await guildService().getToggles(interaction.guild.id);
    if (!toggles.suggestions) throw new UserError("O módulo de sugestões está desligado neste servidor.");

    const service = suggestionService();
    const suggestion = await service.getById(suggestionId);
    if (!suggestion || suggestion.guildId !== interaction.guild.id) {
      throw new UserError("Essa sugestão não existe mais.");
    }
    const { counts } = await service.vote(suggestion.id, interaction.user.id, value);
    await interaction.update({
      components: [buildSuggestionMessage(suggestion, counts)],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};
