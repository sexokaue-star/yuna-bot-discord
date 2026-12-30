import { MessageFlags } from "discord.js";
import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { disableWelcome, getWelcome, saveWelcome } from "@database/repositories/welcomeRepository";
import { modalForm, pickedChannelId, redrawPanel, requireManageServer } from "@lib/discord";
import { readWelcomeConfig, recordsSettings } from "@lib/settings";
import {
	canGreet,
	greetingFor,
	isWelcomeStyle,
	normaliseWelcome,
	WELCOME_LIMITS,
	WELCOME_PANEL_ID,
	type WelcomeConfig,
	welcomePanel,
} from "@lib/welcome";

async function currentConfig(guildId: string): Promise<WelcomeConfig | null> {
	return normaliseWelcome(await getWelcome(guildId, { picture: false }));
}

export default recordsSettings(
	["welcome.update"],
	defineButton({
		id: WELCOME_PANEL_ID,
		ownerOnly: true,

		async run(interaction, context) {
			if (interaction.guild === null) return;

			requireManageServer(interaction, "alterar as mensagens de boas-vindas");

			const guild = interaction.guild;
			const ownerId = interaction.user.id;
			const config = await currentConfig(guild.id);

			const show = async (next: WelcomeConfig | null, note?: string): Promise<void> => {
				await redrawPanel(
					interaction,
					welcomePanel(
						{
							config: next,
							canSend: canGreet(guild, next),
							...(note !== undefined ? { note } : {}),
						},
						ownerId,
					),
				);
			};

			switch (context.action) {
				case "channel": {
					const channelId = await pickedChannelId(interaction, guild);
					if (channelId === null) return;

					const { message, style } = await readWelcomeConfig(guild.id);
					const saved = await saveWelcome(guild.id, { channelId, message, style });

					await show(
						normaliseWelcome(saved),
						config === null ? "Configurado. Toque em Pré-visualizar para ver." : undefined,
					);
					return;
				}

				case "style": {
					if (config === null) return;

					const [style] = context.args;
					if (style === undefined || !isWelcomeStyle(style)) return;

					await saveWelcome(guild.id, { style });
					await show({ ...config, style });
					return;
				}

				case "edit": {
					if (!interaction.isMessageComponent()) return;
					if (config === null) throw new UserFacingError("Escolha um canal primeiro.");

					await interaction.showModal(
						modalForm({
							id: WELCOME_PANEL_ID,
							action: "save-message",
							args: [ownerId],
							title: "A mensagem de boas-vindas",
							fields: [
								{
									id: "message",
									label: "Use {user}, {server} e {count}",
									paragraph: true,
									value: config.message,
									maxLength: WELCOME_LIMITS.maxMessage,
								},
							],
						}),
					);
					return;
				}

				case "save-message": {
					if (!interaction.isModalSubmit()) return;
					if (config === null) return;

					const message = interaction.fields.getTextInputValue("message").trim();
					if (message.length === 0) throw new UserFacingError("A saudação não pode ficar vazia.");

					await saveWelcome(guild.id, { message });
					await show({ ...config, message }, "Mensagem atualizada.");
					return;
				}

				case "preview": {
					if (config === null) return;
					if (interaction.member === null) return;

					const member = await guild.members.fetch(ownerId).catch(() => null);
					if (member === null)
						throw new UserFacingError("Não consegui ler o seu perfil de membro para montar a pré-visualização.");

					const greeting = await greetingFor(member, config, await getWelcome(guild.id));
					await interaction.reply({
						...greeting,
						flags:
							greeting.flags === undefined
								? MessageFlags.Ephemeral
								: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
					});
					return;
				}

				case "clear-bg": {
					if (config === null) return;

					await saveWelcome(guild.id, { background: null });
					await show({ ...config, hasBackground: false }, "Fundo removido. O cartão voltou ao padrão.");
					return;
				}

				case "off": {
					await disableWelcome(guild.id);
					await show(null, "Ninguém será recebido a partir de agora.");
					return;
				}

				default:
					return;
			}
		},
	}),
);
