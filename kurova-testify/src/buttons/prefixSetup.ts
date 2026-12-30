import { instanceConfig } from "@config/instance";
import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { getPrefixConfig, setPrefix, setPrefixEnabled } from "@database/repositories/prefixRepository";
import { modalForm, redrawPanel, requireManageServer } from "@lib/discord";
import { inlineCode } from "@lib/format";
import {
	checkPrefix,
	PREFIX_LIMITS,
	PREFIX_PANEL_ID,
	prefixPanel,
	type PrefixPanelState,
	recordsSettings,
} from "@lib/settings";

export async function prefixState(guildId: string): Promise<PrefixPanelState> {
	return getPrefixConfig(guildId);
}

export default recordsSettings(
	["settings.prefix"],
	defineButton({
		id: PREFIX_PANEL_ID,
		ownerOnly: true,

		async run(interaction, context) {
			if (interaction.guild === null) return;

			requireManageServer(interaction, "alterar o prefixo");

			const guildId = interaction.guild.id;
			const ownerId = interaction.user.id;
			const state = await prefixState(guildId);

			const show = async (next: PrefixPanelState, note?: string): Promise<void> => {
				await redrawPanel(interaction, prefixPanel({ ...next, ...(note !== undefined ? { note } : {}) }, ownerId));
			};

			switch (context.action) {
				case "edit": {
					if (!interaction.isMessageComponent()) return;

					await interaction.showModal(
						modalForm({
							id: PREFIX_PANEL_ID,
							action: "save",
							args: [ownerId],
							title: "Prefixo dos comandos de texto",
							fields: [
								{
									id: "prefix",
									label: `Até ${PREFIX_LIMITS.maxLength} caracteres, sem espaços`,
									value: state.prefix,
									maxLength: PREFIX_LIMITS.maxLength,
								},
							],
						}),
					);
					return;
				}

				case "save": {
					if (!interaction.isModalSubmit()) return;

					const parsed = checkPrefix(interaction.fields.getTextInputValue("prefix"));
					if (!parsed.ok) throw new UserFacingError(parsed.reason);

					await setPrefix(guildId, parsed.value);
					await show({ ...state, prefix: parsed.value }, `Os comandos agora começam com ${inlineCode(parsed.value)}.`);
					return;
				}

				case "toggle": {
					const isEnabled = !state.isEnabled;

					await setPrefixEnabled(guildId, isEnabled);
					await show({ ...state, isEnabled }, isEnabled ? undefined : "Agora só funcionam os comandos de barra.");
					return;
				}

				case "reset": {
					await setPrefix(guildId, instanceConfig().defaultPrefix);
					await show(
						{ ...state, prefix: instanceConfig().defaultPrefix },
						`Voltou para ${inlineCode(instanceConfig().defaultPrefix)}.`,
					);
					return;
				}

				default:
					return;
			}
		},
	}),
);
