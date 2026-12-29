import { ButtonStyle } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { customId } from "@core/button";
import { button, channelSelect, option, roleSelect, row, select } from "@lib/discord/components.util";
import {
	container,
	containerMessage,
	divider,
	sectionWithButton,
	text,
	withoutPings,
} from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { LEVEL_TABS, LEVEL_PANEL_ID } from "@lib/levelling/levelling.constants";
import { type LevelPanelState, type LevelTab } from "@lib/levelling/levelling.types";
import { LEVEL_LIMITS } from "@lib/levelling/levelling.util";

/** The levelling configuration as four tabs of controls. */

const TAB_LABELS: Record<LevelTab, string> = {
	overview: "Visão geral",
	boosts: "Boosts de XP",
	rewards: "Recompensas de cargo",
	ignores: "Ignorados",
};

export function isLevelTab(value: string): value is LevelTab {
	return (LEVEL_TABS as readonly string[]).includes(value);
}

/** The tab is always the first argument, so every control knows which screen to re-render. */
function control(action: string, state: LevelPanelState, ownerId: string, ...args: (string | number)[]): string {
	return customId(LEVEL_PANEL_ID, action, state.tab, ...args, ownerId);
}

function tabRow(state: LevelPanelState, ownerId: string): ContainerPart {
	return row(
		...LEVEL_TABS.map((tab) =>
			button({
				id: customId(LEVEL_PANEL_ID, "tab", tab, ownerId),
				label: TAB_LABELS[tab],
				style: tab === state.tab ? ButtonStyle.Primary : ButtonStyle.Secondary,
				disabled: tab === state.tab,
			}),
		),
	);
}

function heading(state: LevelPanelState): string {
	const status = state.config.enabled ? `${KV_EMOJIS.sucesso} Ligado` : `${KV_EMOJIS.erro} Desligado`;
	const boosts = `${String(state.config.boosts.length)} ${state.config.boosts.length === 1 ? "cargo" : "cargos"} com boost`;
	const rewards = `${String(state.config.rewards.length)} ${state.config.rewards.length === 1 ? "recompensa" : "recompensas"}`;
	return `## 📈 Níveis — ${TAB_LABELS[state.tab]}\n-# ${status} · ${boosts} · ${rewards}`;
}

function overview(state: LevelPanelState, ownerId: string): ContainerPart[] {
	const { config } = state;
	const where =
		config.levelUpChannelId === null ? "onde a pessoa estava conversando" : `em <#${config.levelUpChannelId}>`;

	return [
		text(
			config.enabled
				? `Os membros ganham XP conversando.\nAs subidas de nível são anunciadas **${config.announce ? where : "em lugar nenhum — os anúncios estão desligados"}**.`
				: "Os níveis estão desligados. Ninguém está ganhando XP.\n-# Ative abaixo; o resto pode ser configurado depois.",
		),
		divider(),
		...(state.canSend
			? []
			: [text("⚠️ **Não consigo postar lá**\nDeixe-me enviar mensagens nesse canal ou escolha outro.")]),
		text("**Canal de anúncios**\n-# Deixe sem definir para responder onde a pessoa estava conversando."),
		row(
			channelSelect({
				id: control("channel", state, ownerId),
				placeholder: "Anunciar subidas de nível em…",
				disabled: !config.enabled || !config.announce,
				...(config.levelUpChannelId !== null ? { defaultChannelIds: [config.levelUpChannelId] } : {}),
			}),
		),
		row(
			button({
				id: control("toggle", state, ownerId),
				label: config.enabled ? "Desligar" : "Ligar",
				style: config.enabled ? ButtonStyle.Danger : ButtonStyle.Success,
			}),
			button({
				id: control("announce", state, ownerId),
				label: config.announce ? "Silenciar subidas de nível" : "Anunciar subidas de nível",
				disabled: !config.enabled,
			}),
			button({
				id: control("here", state, ownerId),
				label: "Anunciar no chat",
				disabled: !config.enabled || !config.announce || config.levelUpChannelId === null,
			}),
			button({
				id: control("reset", state, ownerId),
				label: "Resetar tudo",
				style: ButtonStyle.Danger,
				disabled: !config.enabled && config.boosts.length === 0 && config.rewards.length === 0,
			}),
		),
	];
}

function boosts(state: LevelPanelState, ownerId: string): ContainerPart[] {
	const { config } = state;
	const parts: ContainerPart[] = [
		text(
			config.boosts.length === 0
				? `Escolha cargos que devem ganhar XP mais rápido. Até ${LEVEL_LIMITS.maxBoosts}.\n-# Um membro com vários cargos de boost fica com o melhor, não com todos multiplicados.`
				: "Pressione um multiplicador para alterá-lo. Desmarque um cargo no menu para parar o boost dele.",
		),
	];

	if (config.boosts.length > 0) {
		parts.push(divider());
		for (const boost of config.boosts) {
			parts.push(
				sectionWithButton(
					`<@&${boost.roleId}> — **×${boost.multiplier}** XP`,
					button({
						id: control("cycle", state, ownerId, boost.roleId),
						label: `×${boost.multiplier}`,
						style: ButtonStyle.Primary,
					}),
				),
			);
		}
	}

	parts.push(
		divider(),
		text("**Cargos com boost**\n-# O que estiver marcado ganha XP extra. Desmarque um cargo para parar o boost dele."),
		row(
			roleSelect({
				id: control("boost-roles", state, ownerId),
				placeholder: "Quais cargos ganham XP bônus…",
				minValues: 0,
				maxValues: LEVEL_LIMITS.maxBoosts,
				defaultRoleIds: config.boosts.map((boost) => boost.roleId),
			}),
		),
	);

	return parts;
}

function rewards(state: LevelPanelState, ownerId: string): ContainerPart[] {
	const { config } = state;
	const parts: ContainerPart[] = [
		text(
			config.rewards.length === 0
				? `Entregue um cargo quando alguém alcançar um nível. Até ${LEVEL_LIMITS.maxRewards}.\n-# Escolha um cargo abaixo e será perguntado qual nível.`
				: config.stackRewards
					? "Os membros mantêm todas as recompensas que ganharam."
					: "Os membros mantêm só a maior recompensa; as menores são retiradas.",
		),
	];

	// One menu rather than a button beside each: ten rewards with a button apiece is more than one message holds.
	if (config.rewards.length > 0) {
		parts.push(
			divider(),
			text(config.rewards.map((reward) => `**Nível ${reward.level}** → <@&${reward.roleId}>`).join("\n")),
			row(
				select({
					id: control("unreward", state, ownerId),
					placeholder: "Remover uma recompensa…",
					options: config.rewards.map((reward) =>
						option({ label: `Remover a recompensa do nível ${reward.level}`, value: String(reward.level) }),
					),
				}),
			),
		);
	}

	parts.push(
		divider(),
		text("**Adicionar uma recompensa**\n-# Escolha um cargo e eu pergunto qual nível o concede."),
		row(
			roleSelect({
				id: control("reward-role", state, ownerId),
				placeholder: "Dar um cargo em certo nível…",
				disabled: config.rewards.length >= LEVEL_LIMITS.maxRewards,
			}),
		),
		row(
			button({
				id: control("stack", state, ownerId),
				label: config.stackRewards ? "Manter só a maior" : "Manter todas as recompensas",
				disabled: config.rewards.length === 0,
			}),
		),
	);

	return parts;
}

function ignores(state: LevelPanelState, ownerId: string): ContainerPart[] {
	const { config } = state;

	return [
		text(
			"Canais e cargos que não dão XP nenhum.\n-# Útil para um canal de spam, um canal de comandos de bots ou um cargo silenciado.",
		),
		divider(),
		text(
			config.ignoredChannelIds.length === 0
				? "**Canais ignorados**\n-# Nenhum — todo canal dá XP."
				: `**Canais ignorados**\n${config.ignoredChannelIds.map((id) => `<#${id}>`).join(" ")}`,
		),
		row(
			channelSelect({
				id: control("ignore-channels", state, ownerId),
				placeholder: "Canais que não dão XP…",
				minValues: 0,
				maxValues: LEVEL_LIMITS.maxIgnoredChannels,
				defaultChannelIds: config.ignoredChannelIds,
			}),
		),
		divider({ spacer: true }),
		text(
			config.ignoredRoleIds.length === 0
				? "**Cargos ignorados**\n-# Nenhum — todo membro ganha XP."
				: `**Cargos ignorados**\n${config.ignoredRoleIds.map((id) => `<@&${id}>`).join(" ")}`,
		),
		row(
			roleSelect({
				id: control("ignore-roles", state, ownerId),
				placeholder: "Cargos que não dão XP…",
				minValues: 0,
				maxValues: LEVEL_LIMITS.maxIgnoredRoles,
				defaultRoleIds: config.ignoredRoleIds,
			}),
		),
	];
}

const TABS: Record<LevelTab, (state: LevelPanelState, ownerId: string) => ContainerPart[]> = {
	overview,
	boosts,
	rewards,
	ignores,
};

export function levelPanel(
	state: LevelPanelState,
	ownerId: string,
): ContainerMessage & { allowedMentions: { parse: [] } } {
	const parts: ContainerPart[] = [text(heading(state))];

	if (state.note !== undefined) parts.push(text(`-# ${state.note}`));
	parts.push(divider(), ...TABS[state.tab](state, ownerId), divider(), tabRow(state, ownerId));

	return withoutPings(containerMessage(container({ category: "levelling", parts })));
}
