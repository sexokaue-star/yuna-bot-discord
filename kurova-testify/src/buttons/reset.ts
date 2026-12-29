import { PermissionFlagsBits } from "discord.js";
import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { resetGuildEconomy } from "@database/repositories/economyRepository";
import { resetGuildLevels } from "@database/repositories/levelRepository";
import { containerPayload, successEmbed } from "@lib/discord";
import { formatNumber } from "@lib/format";

const counted = (count: number, one: string, many: string): string =>
	`**${formatNumber(count)}** ${count === 1 ? one : many}`;

export default defineButton({
	id: "reset",
	ownerOnly: true,

	async run(interaction, context) {
		if (!interaction.isButton()) return;

		const guildId = interaction.guildId;
		if (guildId === null) throw new UserFacingError("Isso só funciona dentro de um servidor.");

		if (context.action.endsWith("-no")) {
			await interaction.update(
				containerPayload({ embeds: [successEmbed("Cancelado. Nada foi apagado.")], components: [] }),
			);
			return;
		}

		// Asked again on the press, since the confirmation can sit open while somebody's roles change.
		if (interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) !== true) {
			throw new UserFacingError("Você precisa da permissão Administrador para resetar este servidor.");
		}

		if (context.action === "economy-yes") {
			const removed = await resetGuildEconomy(guildId);
			await interaction.update(
				containerPayload({
					embeds: [successEmbed(`Total apagado: ${counted(removed, "conta de economia", "contas de economia")}.`)],
					components: [],
				}),
			);
			return;
		}

		if (context.action === "levels-yes") {
			const removed = await resetGuildLevels(guildId);
			await interaction.update(
				containerPayload({
					embeds: [successEmbed(`Níveis zerados: ${counted(removed, "nível de membro", "níveis de membros")}.`)],
					components: [],
				}),
			);
		}
	},
});
