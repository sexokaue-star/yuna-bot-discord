import { ButtonStyle } from "discord.js";
import { customId } from "@core/button";
import { button, row } from "@lib/discord/components.util";
import { withoutPings } from "@lib/discord/containers.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { cannotPostRows, channelPicker, settingsScreen } from "@lib/settings/settingsScreen.util";
import { WELCOME_PANEL_ID } from "@lib/welcome/welcome.constants";
import { type WelcomeConfig } from "@lib/welcome/welcome.types";
import { PLACEHOLDER_LINE } from "@lib/welcome/welcome.util";
import { WELCOME_STYLES } from "@testify/shared";

/** Setting up the welcome system from one screen. */

interface WelcomePanelState {
	/** `null` before anything is configured. */
	config: WelcomeConfig | null;
	canSend?: boolean;
	note?: string;
}

const STYLE_LABELS = {
	text: "Mensagem simples",
	embed: "Embed",
	container: "Container",
	card: "Cartão com imagem",
} as const;

const STYLE_AS = {
	text: "uma **mensagem simples**",
	embed: "um **embed**",
	container: "um **container**",
	card: "um **cartão com imagem**",
} as const;

export function welcomePanel(
	state: WelcomePanelState,
	ownerId: string,
): ContainerMessage & { allowedMentions: { parse: [] } } {
	const { config } = state;
	const channel = channelPicker(WELCOME_PANEL_ID, "channel", ownerId, {
		label: "Canal de boas-vindas",
		hint: "Onde as boas-vindas são postadas quando alguém entra.",
		placeholder: config === null ? "Receber novos membros em…" : "Mover as boas-vindas para outro lugar…",
		channelId: config?.channelId ?? null,
	});
	const screen = {
		id: WELCOME_PANEL_ID,
		ownerId,
		category: "settings",
		title: "👋 Mensagens de boas-vindas",
		...(state.note !== undefined ? { note: state.note } : {}),
	} as const;

	if (config === null) {
		return withoutPings(
			settingsScreen({
				...screen,
				status:
					"Ninguém é recebido ainda. Escolha um canal abaixo e eu começo.\n" +
					"-# Você pode mudar o texto e o visual depois.",
				pickers: [channel],
			}),
		);
	}

	return withoutPings(
		settingsScreen({
			...screen,
			status: `Novos membros são recebidos em <#${config.channelId}> como ${STYLE_AS[config.style]}.`,
			rows: [
				...cannotPostRows(
					config.channelId,
					state.canSend !== false,
					"enviar mensagens, inserir links e anexar arquivos",
				),
				{ label: "A mensagem", value: `>>> ${config.message}`, action: { action: "edit", label: "Editar" } },
				...(config.style === "card"
					? [
							{
								label: "Fundo",
								value: config.hasBackground
									? "Sua própria imagem. Envie outra no painel, em **Boas-vindas** (`/painel`)."
									: "O degradê padrão. Envie o seu no painel, em **Boas-vindas** (`/painel`): um PNG ou JPG, de preferência 1024×400.",
								action: { action: "clear-bg", label: "Remover o fundo", disabled: !config.hasBackground },
							},
						]
					: []),
			],
			pickers: [
				channel,
				{
					label: "Enviada como",
					hint: "O cartão com imagem é uma foto com o nome e o avatar da pessoa.",
					control: row(
						...WELCOME_STYLES.map((style) =>
							button({
								id: customId(WELCOME_PANEL_ID, "style", style, ownerId),
								label: STYLE_LABELS[style],
								style: config.style === style ? ButtonStyle.Primary : ButtonStyle.Secondary,
								disabled: config.style === style,
							}),
						),
					),
				},
			],
			actions: [
				{ action: "preview", label: "Prévia" },
				{ action: "off", label: "Desligar", style: ButtonStyle.Danger },
			],
			footer: PLACEHOLDER_LINE,
		}),
	);
}
