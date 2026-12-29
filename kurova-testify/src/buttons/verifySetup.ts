import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import { deleteVerifyConfig, getVerifyConfig, saveVerifyConfig } from "@database/repositories/verificationRepository";
import { modalForm, pickedChannelId, redrawPanel, requireManageServer } from "@lib/discord";
import { escapeMarkdown } from "@lib/format";
import { chooserProblem, offerProblem } from "@lib/roles";
import {
	isReady,
	normaliseVerify,
	publishVerifyPanel,
	roleTooHigh,
	VERIFY_PANEL_ID,
	type VerifyConfig,
	verifyPanel,
	recordsSettings,
} from "@lib/settings";
import { VERIFY_LIMITS } from "@testify/shared";

async function currentConfig(guildId: string): Promise<VerifyConfig> {
	return normaliseVerify(await getVerifyConfig(guildId));
}

export default recordsSettings(
	["verification.update"],
	defineButton({
		id: VERIFY_PANEL_ID,
		ownerOnly: true,

		async run(interaction, context) {
			if (interaction.guild === null) return;

			requireManageServer(interaction, "alterar a verificação");

			const guild = interaction.guild;
			const ownerId = interaction.user.id;
			const config = await currentConfig(guild.id);

			const show = async (next: VerifyConfig, note?: string): Promise<void> => {
				const state = {
					config: next,
					roleTooHigh: roleTooHigh(guild, next.roleId),
					...(note !== undefined ? { note } : {}),
				};
				await redrawPanel(interaction, verifyPanel(state, ownerId));
			};

			switch (context.action) {
				case "channel": {
					const channelId = await pickedChannelId(interaction, guild);
					if (channelId === null) return;

					const messageId = channelId === config.channelId ? config.messageId : null;
					await saveVerifyConfig(guild.id, { channelId, messageId, message: config.message });
					await show({ ...config, channelId, messageId });
					return;
				}

				case "role": {
					if (!interaction.isRoleSelectMenu()) return;

					const [roleId] = interaction.values;
					if (roleId === undefined) return;

					// Whoever verifies is given it, so it asks what the dashboard does: Manage Roles, and a role in reach.
					const member = await guild.members.fetch(ownerId).catch(() => null);
					if (member === null) throw new UserFacingError("Não consegui encontrar você neste servidor.");
					const problem = chooserProblem(member, roleId, guild, offerProblem);
					if (problem !== null) {
						await show(config, escapeMarkdown(problem));
						return;
					}

					await saveVerifyConfig(guild.id, { roleId, message: config.message });
					await show({ ...config, roleId });
					return;
				}

				case "edit": {
					if (!interaction.isMessageComponent()) return;

					await interaction.showModal(
						modalForm({
							id: VERIFY_PANEL_ID,
							action: "save-message",
							args: [ownerId],
							title: "O que o painel diz",
							fields: [
								{
									id: "message",
									label: "Aparece acima do botão Verificar",
									paragraph: true,
									value: config.message,
									maxLength: VERIFY_LIMITS.maxMessage,
								},
							],
						}),
					);
					return;
				}

				case "save-message": {
					if (!interaction.isModalSubmit()) return;

					const message = interaction.fields.getTextInputValue("message").trim();
					if (message.length === 0) throw new UserFacingError("O painel precisa dizer alguma coisa.");

					await saveVerifyConfig(guild.id, { message });
					const next = { ...config, message };

					if (next.messageId !== null && isReady(next)) {
						next.messageId = await publishVerifyPanel(guild, next, readerLanguage(interaction));
						await saveVerifyConfig(guild.id, { messageId: next.messageId });
					}
					await show(next, "Texto atualizado.");
					return;
				}

				case "post": {
					if (!isReady(config)) throw new UserFacingError("Escolha um canal e um cargo primeiro.");

					const messageId = await publishVerifyPanel(guild, config, readerLanguage(interaction));
					await saveVerifyConfig(guild.id, { messageId });
					await show({ ...config, messageId }, "Painel postado. Os membros já podem se verificar.");
					return;
				}

				case "off": {
					await deleteVerifyConfig(guild.id);
					await show(
						await currentConfig(guild.id),
						"A verificação está desativada. O painel postado não funciona mais.",
					);
					return;
				}

				default:
					return;
			}
		},
	}),
);
