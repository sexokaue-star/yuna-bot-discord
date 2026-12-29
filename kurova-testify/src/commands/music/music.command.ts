import { PermissionFlagsBits } from "discord.js";
import { asMember, type CommandInput, defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { reply, successEmbed } from "@lib/discord";
import { escapeMarkdown } from "@lib/format";
import {
	applyMusicSettings,
	clearUpcoming,
	currentTrack,
	LOOP_MODES,
	loopPlayer,
	MAX_VOLUME,
	MIN_VOLUME,
	MUSIC_SYSTEM_SUBCOMMAND,
	musicBinaries,
	type MusicSession,
	musicSystemPanel,
	pausePlayer,
	readMusicSettings,
	readMusicSources,
	removeAt,
	requireSession,
	resumePlayer,
	sameChannelAs,
	setPlayerVolume,
	showPanel,
	shufflePlayer,
	skipTrack,
	sourcesLine,
	stopPlayer,
	statusLines,
	upcomingPage,
} from "@lib/music";
import { recordsSettings } from "@lib/settings";

const SYSTEM_ACTIONS = { enable: "enable", disable: "disable", roles: "roles" } as const;

function sessionOf(interaction: CommandInput): MusicSession {
	const guild = inGuild(interaction);
	const session = requireSession(guild);
	sameChannelAs(session, asMember(interaction));

	return session;
}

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
				name: "queue",
				description: "Shows what is playing and what is next.",
				aliases: ["q"],
				options: [{ name: "page", description: "Which page of the queue.", type: "integer", min: 1 }],
				async run(interaction) {
					const session = sessionOf(interaction);
					const page = (interaction.options.getInteger("page") ?? 1) - 1;

					await showPanel(interaction, session, undefined, page);
				},
			},
			{
				name: "nowplaying",
				description: "Shows the track that is playing.",
				aliases: ["np"],
				async run(interaction) {
					const session = sessionOf(interaction);
					const track = currentTrack(session.queue);
					if (track === null) throw new UserFacingError("Nada está tocando.");

					await showPanel(interaction, session);
				},
			},
			{
				name: "skip",
				description: "Skips the current track.",
				aliases: ["s"],
				async run(interaction) {
					const session = sessionOf(interaction);
					await showPanel(interaction, session, skipTrack(session));
				},
			},
			{
				name: "pause",
				description: "Pauses playback.",
				async run(interaction) {
					const session = sessionOf(interaction);
					await showPanel(interaction, session, pausePlayer(session));
				},
			},
			{
				name: "resume",
				description: "Resumes playback.",
				async run(interaction) {
					const session = sessionOf(interaction);
					await showPanel(interaction, session, resumePlayer(session));
				},
			},
			{
				name: "stop",
				description: "Stops playing and clears the queue.",
				async run(interaction) {
					const session = sessionOf(interaction);
					await showPanel(interaction, session, stopPlayer(session));
				},
			},
			{
				name: "loop",
				description: "Repeats the track, the queue, or nothing.",
				options: [
					{
						name: "mode",
						description: "What to repeat.",
						type: "string",
						required: true,
						choices: LOOP_MODES.map((mode) => ({ name: mode, value: mode })),
					},
				],
				async run(interaction) {
					const session = sessionOf(interaction);
					const mode = LOOP_MODES.find((one) => one === interaction.options.getString("mode", true)) ?? "off";

					await showPanel(interaction, session, loopPlayer(session, mode));
				},
			},
			{
				name: "shuffle",
				description: "Shuffles what has not played yet.",
				async run(interaction) {
					const session = sessionOf(interaction);
					await showPanel(interaction, session, shufflePlayer(session));
				},
			},
			{
				name: "remove",
				description: "Removes one track from the queue.",
				options: [
					{ name: "position", description: "Its number in the queue.", type: "integer", required: true, min: 1 },
				],
				async run(interaction) {
					const session = sessionOf(interaction);
					const offset = interaction.options.getInteger("position", true);
					const at = session.queue.index + offset;
					const track = session.queue.tracks[at];

					if (track === undefined) throw new UserFacingError("Não há nenhuma faixa nessa posição.");

					session.queue = removeAt(session.queue, at);
					await showPanel(interaction, session, `Removi **${escapeMarkdown(track.title)}**.`);
				},
			},
			{
				name: "clear",
				description: "Clears everything after the current track.",
				async run(interaction) {
					const session = sessionOf(interaction);
					const removed = upcomingPage(session.queue, 0, Number.MAX_SAFE_INTEGER).entries.length;

					session.queue = clearUpcoming(session.queue);
					await showPanel(interaction, session, `Limpei **${String(removed)}** faixas da fila.`);
				},
			},
			{
				name: "volume",
				description: "Sets how loud the player is.",
				aliases: ["vol"],
				options: [
					{
						name: "percent",
						description: "0 to 200. 100 is the track's own level; the player starts at 50.",
						type: "integer",
						min: MIN_VOLUME,
						max: MAX_VOLUME,
					},
				],
				async run(interaction) {
					const session = sessionOf(interaction);
					const wanted = interaction.options.getInteger("percent");

					if (wanted === null) {
						await showPanel(interaction, session, `O volume está em **${String(session.volume)}%**.`);
						return;
					}

					await showPanel(interaction, session, setPlayerVolume(session, wanted));
				},
			},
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
				name: "leave",
				description: "Stops and leaves the voice channel.",
				aliases: ["disconnect", "dc"],
				async run(interaction) {
					const session = sessionOf(interaction);
					session.destroy();

					await reply(interaction, { embeds: [successEmbed("Saí do canal de voz e limpei a fila.")] });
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
