import { ButtonStyle } from "discord.js";
import { customId } from "@core/button";
import { type StoredVerifyConfig } from "@database/repositories/verificationRepository";
import { roleSelect, row } from "@lib/discord/components.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { formatNumber, truncate } from "@lib/format/format.util";
import { VERIFY_PANEL_ID } from "@lib/settings/settings.constants";
import { type VerifyConfig } from "@lib/settings/settings.types";
import { channelPicker, channelValue, settingsScreen } from "@lib/settings/settingsScreen.util";
import { VERIFY_LIMITS } from "@testify/shared";

/** Setting up verification, as one screen rather than a command with three required options. */

export const DEFAULT_VERIFY_MESSAGE = "Aperte o botão abaixo para se verificar e liberar o resto do servidor.";
const LEGACY_VERIFY_MESSAGE = "Press the button below to verify yourself and unlock the rest of the server.";

type NotAlwaysStored = "message" | "channelId" | "roleId" | "messageId";
export type StoredVerifySettings = Omit<StoredVerifyConfig, NotAlwaysStored> &
	Partial<Pick<StoredVerifyConfig, NotAlwaysStored>>;

export function normaliseVerify(settings: StoredVerifySettings | null): VerifyConfig {
	if (settings === null) {
		return { channelId: null, roleId: null, messageId: null, message: DEFAULT_VERIFY_MESSAGE, verifiedCount: 0 };
	}

	return {
		channelId: settings.channelId ?? null,
		roleId: settings.roleId ?? null,
		messageId: settings.messageId ?? null,
		// `?? ""` would render an empty panel, so a blank stored value falls back too.
		message:
			settings.message === undefined || settings.message === "" || settings.message.trim() === LEGACY_VERIFY_MESSAGE
				? DEFAULT_VERIFY_MESSAGE
				: settings.message,
		verifiedCount: settings.verifiedCount,
	};
}

interface VerifyPanelState {
	config: VerifyConfig;
	/** True when the bot cannot hand out the chosen role, so the panel can say so. */
	roleTooHigh?: boolean;
	note?: string;
}

/** Everything needed before the public panel is worth posting. */
export function isReady(config: VerifyConfig): boolean {
	return config.channelId !== null && config.roleId !== null;
}

function verifyStatus(config: VerifyConfig): string {
	if (!isReady(config)) {
		const missing = [
			config.channelId === null ? "um canal" : null,
			config.roleId === null ? "um cargo para dar" : null,
		].filter((part): part is string => part !== null);

		return (
			`Ainda não configurado — falta ${missing.join(" e ")}.\n` +
			"-# Novos membros apertam um botão, digitam um código curto e ganham o cargo."
		);
	}

	const posted = config.messageId === null ? "Ainda não postado." : "O painel está postado.";

	return (
		`Os membros se verificam em ${channelValue(config.channelId)} e ganham <@&${config.roleId}>.\n` +
		`-# ${posted} **${formatNumber(config.verifiedCount)}** verificados até agora.`
	);
}

export function verifyPanel(state: VerifyPanelState, ownerId: string): ContainerMessage {
	const { config } = state;
	const ready = isReady(config);

	return settingsScreen({
		id: VERIFY_PANEL_ID,
		ownerId,
		category: "settings",
		title: "🛡️ Verificação",
		status: verifyStatus(config),
		...(state.note !== undefined ? { note: state.note } : {}),
		rows: [
			// The setup would look complete while every verification failed at the last step.
			...(state.roleTooHigh === true
				? [
						{
							label: "⚠️ Esse cargo está acima do meu",
							value:
								"Não consigo dá-lo a ninguém. Suba meu cargo em Configurações do servidor → Cargos ou escolha um mais baixo.",
						},
					]
				: []),
			{
				label: "O painel diz",
				value: `>>> ${truncate(config.message, VERIFY_LIMITS.maxMessage)}`,
				action: { action: "edit", label: "Editar" },
			},
		],
		pickers: [
			channelPicker(VERIFY_PANEL_ID, "channel", ownerId, {
				label: "Canal do painel",
				hint: "Onde os membros encontram o botão Verificar.",
				placeholder: "Postar o painel de verificação em…",
				channelId: config.channelId,
			}),
			{
				label: "Cargo de verificado",
				hint: "Dado no momento em que a pessoa passa.",
				control: row(
					roleSelect({
						id: customId(VERIFY_PANEL_ID, "role", ownerId),
						placeholder: "Dar este cargo após a verificação…",
						...(config.roleId !== null ? { defaultRoleIds: [config.roleId] } : {}),
					}),
				),
			},
		],
		actions: [
			{
				action: "post",
				label: config.messageId === null ? "Postar o painel" : "Atualizar o painel",
				style: ButtonStyle.Success,
				disabled: !ready,
			},
			{
				action: "off",
				label: "Desligar",
				style: ButtonStyle.Danger,
				disabled: !ready && config.messageId === null,
			},
		],
	});
}
