import { ButtonStyle, ChannelType } from "discord.js";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { VOICESTATS_PANEL_ID } from "@lib/settings/settings.constants";
import { type VoiceStatsPanelState } from "@lib/settings/settings.types";
import { channelPicker, channelValue, settingsScreen } from "@lib/settings/settingsScreen.util";

/** Live member and bot counts in voice channel names, from one screen. */

/** Voice channels only: the count is the channel's name, and text names cannot show it. */
const VOICE_TYPES = [ChannelType.GuildVoice, ChannelType.GuildStageVoice];

export function voiceStatsPanel(state: VoiceStatsPanelState, ownerId: string): ContainerMessage {
	const off = state.memberChannelId === null && state.botChannelId === null;
	const stuck = state.stuck ?? [];

	return settingsScreen({
		id: VOICESTATS_PANEL_ID,
		ownerId,
		category: "settings",
		title: "📊 Contadores de voz",
		status: off
			? "Nenhum contador ainda. Escolha um canal de voz e eu mantenho o nome dele atualizado."
			: "Os nomes dos canais abaixo são reescritos sempre que as contagens mudam.",
		...(state.note !== undefined ? { note: state.note } : {}),
		rows: off
			? []
			: [
					{ label: "Membros", value: channelValue(state.memberChannelId) },
					{ label: "Bots", value: channelValue(state.botChannelId) },
					...(stuck.length === 0
						? []
						: [
								{
									label: "⚠️ Não consigo renomear todos os canais",
									value: `Me deixe ver, conectar e gerenciar ${stuck.map(channelValue).join(" e ")}, ou escolha outro.`,
								},
							]),
				],
		pickers: [
			channelPicker(VOICESTATS_PANEL_ID, "members", ownerId, {
				label: "👥 Contador de membros",
				hint: "Este canal é renomeado para a contagem de membros. Desmarque para parar.",
				placeholder: "Canal de voz para a contagem de membros…",
				channelId: state.memberChannelId,
				channelTypes: VOICE_TYPES,
				optional: true,
			}),
			channelPicker(VOICESTATS_PANEL_ID, "bots", ownerId, {
				label: "🤖 Contador de bots",
				hint: "Este é renomeado para quantos bots há no servidor.",
				placeholder: "Canal de voz para a contagem de bots…",
				channelId: state.botChannelId,
				channelTypes: VOICE_TYPES,
				optional: true,
			}),
		],
		actions: [
			{ action: "refresh", label: "Atualizar agora", disabled: off },
			{ action: "off", label: "Desativar", style: ButtonStyle.Danger, disabled: off },
		],
		footer: "O Discord limita renomeações de canal a duas a cada dez minutos, então as contagens atrasam um pouco.",
	});
}
