import { ChannelType, PermissionFlagsBits } from "discord.js";
import { channelOption, defineCommand, inGuild, roleOption, textChannelOption } from "@core/command";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import { disableTickets, getTicketSetup, saveTicketSetup } from "@database/repositories/ticketRepository";
import { embed, reply, requirePostable, successEmbed } from "@lib/discord";
import { normaliseTicketSetup, publishTicketPanel, staffRoleProblem, TICKET_COMMAND } from "@lib/tickets";

export default defineCommand({
	name: TICKET_COMMAND,
	description: "Sets up the ticket panel members use to contact your staff.",
	category: "tickets",
	private: true,
	guildOnly: true,
	permissions: [PermissionFlagsBits.ManageGuild],
	botPermissions: [PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles],

	subcommands: [
		{
			name: "setup",
			description: "Posts the ticket panel and saves where tickets should go.",
			options: [
				{ name: "panel-channel", description: "Where the panel is posted.", type: "channel", required: true },
				{ name: "category", description: "The category new tickets are created in.", type: "channel", required: true },
				{
					name: "transcripts",
					description: "Where closed-ticket transcripts are sent.",
					type: "channel",
					required: true,
				},
				{ name: "staff-role", description: "The role that can see and handle tickets.", type: "role", required: true },
				{ name: "message", description: "The text shown on the panel.", type: "string", maxLength: 1_000 },
				{ name: "button-label", description: "The text on the button.", type: "string", maxLength: 40 },
			],

			async run(interaction) {
				const guild = inGuild(interaction);

				const staffRole = roleOption(interaction, "staff-role");
				const previous = await getTicketSetup(guild.id, { evenIfOff: true });
				if (staffRole.id !== previous?.handlerRoleId) {
					const mentionsEveryRole = interaction.memberPermissions?.has(PermissionFlagsBits.MentionEveryone) === true;
					const problem = staffRoleProblem(guild, staffRole.id, mentionsEveryRole);
					if (problem !== null) throw new UserFacingError(problem);
				}

				const panelChannel = textChannelOption(interaction, "panel-channel");
				if (!panelChannel) throw new UserFacingError("Escolha um canal onde eu possa postar o painel.");
				const language = readerLanguage(interaction);
				requirePostable(panelChannel, language, [PermissionFlagsBits.EmbedLinks]);

				const category = channelOption(interaction, "category");
				if (category?.type !== ChannelType.GuildCategory) {
					throw new UserFacingError("A categoria precisa ser uma categoria de canais de verdade.");
				}

				const transcripts = textChannelOption(interaction, "transcripts");
				if (!transcripts) throw new UserFacingError("Escolha um canal onde eu possa enviar as transcrições.");
				requirePostable(transcripts, language, [PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AttachFiles]);

				// Wording left out is kept, so changing the staff role does not reword the panel.
				const settings = normaliseTicketSetup(previous);
				const description = interaction.options.getString("message") ?? settings.description;
				const buttonLabel = interaction.options.getString("button-label") ?? settings.buttonLabel;

				const messageId = await publishTicketPanel(
					guild,
					{ ...settings, panelChannelId: panelChannel.id, description, buttonLabel },
					previous?.channelId === panelChannel.id ? previous.messageId : null,
				);

				await saveTicketSetup(guild.id, {
					channelId: panelChannel.id,
					categoryId: category.id,
					transcriptChannelId: transcripts.id,
					handlerRoleId: staffRole.id,
					everyoneRoleId: guild.roles.everyone.id,
					description,
					buttonLabel,
					buttonEmoji: "🎫",
					messageId,
					enabled: true,
				});

				await reply(interaction, {
					embeds: [successEmbed(`Painel de tickets postado em ${panelChannel}.`)],
				});
			},
		},
		{
			name: "status",
			description: "Shows how tickets are currently configured.",
			async run(interaction) {
				const guild = inGuild(interaction);
				const setup = await getTicketSetup(guild.id);

				if (!setup)
					throw new UserFacingError("Os tickets ainda não estão configurados. Configure no painel primeiro, com `/painel`.");

				await reply(interaction, {
					embeds: [
						embed({
							category: "tickets",
							title: "Configurações de tickets",
							fields: [
								{ name: "Painel", value: `<#${setup.channelId}>`, inline: true },
								{ name: "Categoria", value: `<#${setup.categoryId}>`, inline: true },
								{ name: "Transcrições", value: `<#${setup.transcriptChannelId}>`, inline: true },
								{ name: "Cargo da equipe", value: `<@&${setup.handlerRoleId}>`, inline: true },
							],
						}),
					],
				});
			},
		},
		{
			name: "disable",
			description: "Turns the ticket system off. Existing ticket channels are left alone.",
			async run(interaction) {
				const guild = inGuild(interaction);

				if (!(await disableTickets(guild.id))) {
					throw new UserFacingError("Os tickets não estavam configurados neste servidor.");
				}

				await reply(interaction, {
					embeds: [successEmbed("Os tickets estão desativados. A mensagem do painel pode ser apagada manualmente.")],
				});
			},
		},
	],
});
