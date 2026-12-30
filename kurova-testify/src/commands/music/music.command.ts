import { PermissionFlagsBits } from "discord.js";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { reply } from "@lib/discord";
import {
	applyMusicSettings,
	MUSIC_SYSTEM_SUBCOMMAND,
	musicBinaries,
	musicSystemPanel,
	readMusicSettings,
	readMusicSources,
	sourcesLine,
	statusLines,
} from "@lib/music";
import { recordsSettings } from "@lib/settings";

const SYSTEM_ACTIONS = { enable: "enable", disable: "disable", roles: "roles" } as const;

export default recordsSettings(
	["music.update"],
	defineCommand({
		name: "music",
		description: "Controls the player.",
		category: "music",
		guildOnly: true,

		async autocomplete(interaction) {
			const typed = interaction.options.getFocused().trim().toLowerCase();
			const guildId = interaction.guildId;
			const settings = guildId === null ? null : await readMusicSettings(guildId);

			const state = settings === null ? "" : settings.enabled ? " (está ligado)" : " (está desligado)";
			const chosen = settings === null ? 0 : settings.djRoleIds.length;

			const offered = [
				{ name: `Ligar o sistema de música${state}`, value: SYSTEM_ACTIONS.enable },
				{ name: `Desligar o sistema de música${state}`, value: SYSTEM_ACTIONS.disable },
				{
					name:
						chosen === 0
							? "Escolher quem pode usar (qualquer pessoa pode agora)"
							: `Escolher quem pode usar (${String(chosen)} cargos)`,
					value: SYSTEM_ACTIONS.roles,
				},
			];

			await interaction.respond(offered.filter((choice) => choice.value.startsWith(typed)));
		},

		subcommands: [
			{
				name: MUSIC_SYSTEM_SUBCOMMAND,
				private: true,
				description: "Turns the music system on or off, and picks who may use it.",
				permissions: [PermissionFlagsBits.ManageGuild],
				options: [
					{
						name: "action",
						description: "Leave it out to open the settings panel.",
						type: "string",
						autocomplete: true,
					},
				],
				async run(interaction) {
					const guild = inGuild(interaction);
					const action = interaction.options.getString("action");

					if (action === null || action === SYSTEM_ACTIONS.roles) {
						await reply(interaction, musicSystemPanel(await readMusicSettings(guild.id), interaction.user.id));
						return;
					}

					if (action !== SYSTEM_ACTIONS.enable && action !== SYSTEM_ACTIONS.disable) {
						throw new UserFacingError("Escolha uma das opções oferecidas — `enable`, `disable` ou `roles`.");
					}

					const enabled = action === SYSTEM_ACTIONS.enable;
					const settings = await applyMusicSettings(guild.id, { enabled }, interaction.user.id);

					await reply(
						interaction,
						musicSystemPanel(
							settings,
							interaction.user.id,
							enabled ? "A música está ligada." : "A música está desligada.",
						),
					);
				},
			},
			{
				name: "status",
				private: true,
				description: "Shows where music comes from, and which players the host has installed.",
				async run(interaction, client) {
					const lines = statusLines(await musicBinaries(client), client.isOwner(interaction.user.id));
					await reply(interaction, { content: [...lines, sourcesLine(await readMusicSources())].join("\n") });
				},
			},
		],
	}),
);
