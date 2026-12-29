import { type ComponentInteraction, defineButton } from "@core/button";
import { musicGate, refusalText } from "@core/checks";
import { UserFacingError } from "@core/errors";
import { requireManageServer } from "@lib/discord";
import {
	applyMusicSettings,
	clampVolume,
	type LoopMode,
	loopPlayer,
	MUSIC_ID,
	MUSIC_LIMITS,
	musicSystemPanel,
	pausePlayer,
	readMusicSettings,
	requireSession,
	resumePlayer,
	sameChannelAs,
	setPlayerVolume,
	shufflePlayer,
	skipTrack,
	stopPlayer,
} from "@lib/music";
import { recordsSettings } from "@lib/settings";

const NEXT_LOOP: Record<LoopMode, LoopMode> = { off: "track", track: "queue", queue: "off" };

const SYSTEM_ACTIONS = new Set(["system-on", "system-off", "djroles"]);

async function runSystemAction(interaction: ComponentInteraction, action: string): Promise<void> {
	if (!interaction.inCachedGuild() || !interaction.isMessageComponent()) return;
	const guild = interaction.guild;

	requireManageServer(interaction, "alterar o sistema de música");

	let note: string;

	if (action === "djroles") {
		if (!interaction.isRoleSelectMenu()) return;

		const djRoleIds = interaction.values.slice(0, MUSIC_LIMITS.maxDjRoles);
		await applyMusicSettings(guild.id, { djRoleIds }, interaction.user.id);
		note = djRoleIds.length === 0 ? "O player foi liberado para todo mundo." : "Os cargos de DJ foram atualizados.";
	} else {
		const enabled = action === "system-on";
		await applyMusicSettings(guild.id, { enabled }, interaction.user.id);
		note = enabled ? "A música está ativada." : "A música está desativada.";
	}

	await interaction.update(musicSystemPanel(await readMusicSettings(guild.id), interaction.user.id, note));
}

export default recordsSettings(
	["music.update"],
	defineButton({
		id: MUSIC_ID,
		ownerOnly: true,

		async run(interaction, context) {
			const guild = interaction.guild;
			if (guild === null) return;

			// The system settings work with nothing playing.
			if (SYSTEM_ACTIONS.has(context.action)) {
				await runSystemAction(interaction, context.action);
				return;
			}

			if (!interaction.isButton() || !interaction.inCachedGuild()) return;

			// Asked again on every press, because a panel outlives the DJ role it was opened with.
			const refused = await musicGate(guild.id, interaction.member);
			if (refused !== null) throw new UserFacingError(refusalText(refused));

			const session = requireSession(guild);
			sameChannelAs(session, interaction.member);

			let note: string | undefined;
			let page = 0;

			switch (context.action) {
				case "pause":
					note = pausePlayer(session);
					break;
				case "resume":
					note = resumePlayer(session);
					break;
				case "previous": {
					if (session.queue.tracks.length === 0) throw new UserFacingError("Nada foi tocado ainda.");
					note = session.queue.index <= 0 ? "Esta começou de novo." : "Voltou uma faixa.";
					session.previous();
					break;
				}
				case "skip":
					note = skipTrack(session);
					break;
				case "stop":
					note = stopPlayer(session);
					break;
				case "loop":
					note = loopPlayer(session, NEXT_LOOP[session.queue.loop]);
					break;
				case "shuffle":
					note = shufflePlayer(session);
					break;
				case "volume":
					note = setPlayerVolume(session, clampVolume(Number(context.args.at(0))));
					break;
				case "refresh": {
					break;
				}
				case "page": {
					page = Number(context.args.at(0) ?? 0);
					break;
				}
				default:
					return;
			}

			const shown = Number.isFinite(page) ? page : 0;
			// Deferred, because a track that has just changed may still be drawing its card when the three seconds run out.
			await interaction.deferUpdate();
			const { payload, cardFor } = await session.panelMessage(interaction.user.id, note, shown);
			session.rememberCard(cardFor, await interaction.editReply(payload));
			// The live panel follows whichever page was last looked at, so a tick cannot snap it back.
			session.watchPanel({
				userId: interaction.user.id,
				page: shown,
				edit: async (payload) => interaction.message.edit(payload),
			});
		},
	}),
);
