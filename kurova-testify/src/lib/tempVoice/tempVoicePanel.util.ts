import { ButtonStyle, ChannelType } from "discord.js";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { inlineCode } from "@lib/format/format.util";
import {
	channelPicker,
	channelValue,
	settingsScreen,
	statusDot,
	switchAction,
} from "@lib/settings/settingsScreen.util";
import { TEMP_VOICE_SETTINGS_ID } from "@lib/tempVoice/tempVoice.constants";
import { TEMP_VOICE_LOBBY_NAME, type TempVoiceSettings } from "@testify/shared";

export function tempVoiceSettingsPanel(settings: TempVoiceSettings, ownerId: string, note?: string): ContainerMessage {
	const status = settings.enabled
		? `${statusDot(true)} — entrar em <#${settings.lobbyChannelId ?? ""}> cria um canal só seu.`
		: settings.lobbyChannelId === null
			? `${statusDot(false)} — escolha um lobby abaixo, ou crie um, e depois ative.`
			: `${statusDot(false)} — entrar no lobby ainda não faz nada.`;

	return settingsScreen({
		id: TEMP_VOICE_SETTINGS_ID,
		ownerId,
		category: "community",
		title: "🔊 Entrar para criar",
		status,
		...(note !== undefined ? { note } : {}),
		rows: [
			{ label: "Lobby", value: channelValue(settings.lobbyChannelId) },
			{
				label: "Novos canais vão em",
				value: settings.categoryId === null ? "A categoria do próprio lobby" : channelValue(settings.categoryId),
			},
			{
				label: "Nome",
				value: `${inlineCode(settings.nameTemplate)} — \`{user}\` vira o nome da pessoa`,
				action: { action: "name", label: "Alterar" },
			},
			{
				label: "Pessoas por canal",
				value: settings.userLimit === 0 ? "Sem limite" : String(settings.userLimit),
				action: { action: "limit", label: "Alterar" },
			},
			{ label: "Abertos agora", value: String(settings.active) },
			...(settings.canManage
				? []
				: [
						{
							label: "⚠️ Não consigo criar canais",
							value: "Me dê Gerenciar canais e Mover membros, ou nada vai acontecer no lobby.",
						},
					]),
		],
		pickers: [
			channelPicker(TEMP_VOICE_SETTINGS_ID, "lobby", ownerId, {
				label: "Lobby",
				hint: "O canal de voz onde as pessoas entram para ganhar um canal próprio.",
				placeholder: "Canal de voz do lobby…",
				channelId: settings.lobbyChannelId,
				channelTypes: [ChannelType.GuildVoice],
			}),
			channelPicker(TEMP_VOICE_SETTINGS_ID, "category", ownerId, {
				label: "Categoria dos novos canais",
				hint: "Deixe vazio para colocá-los ao lado do lobby.",
				placeholder: "Mesma categoria do lobby",
				channelId: settings.categoryId,
				channelTypes: [ChannelType.GuildCategory],
				optional: true,
			}),
		],
		actions: [
			switchAction(settings.enabled, settings.lobbyChannelId !== null),
			{
				action: "make-lobby",
				label: `Criar um lobby "${TEMP_VOICE_LOBBY_NAME}"`,
				style: ButtonStyle.Secondary,
				disabled: settings.lobbyChannelId !== null || !settings.canManage,
			},
		],
		footer:
			"Cada canal é apagado quando o último membro sai. Quando tenho Gerenciar cargos, o dono pode renomeá-lo ou definir seu limite.",
	});
}
