import {
	ButtonStyle,
	LabelBuilder,
	ModalBuilder,
	TextDisplayBuilder,
	TextInputBuilder,
	TextInputStyle,
} from "discord.js";
import { theme } from "@config/theme";
import { botName } from "@core/brand";
import { customId } from "@core/button";
import { ERASE_CONFIRM_FIELD, ERASE_PANEL_ID } from "@lib/account/account.constants";
import { type AnalyticsErasure } from "@lib/bot/analyticsChoice.util";
import { button, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, text } from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";

/** What deleting removes and keeps, then Cancel and Delete; `notice` sits on top, such as a confirmation that did not match. */
export function erasePanel(userId: string, notice?: string): ContainerMessage {
	const parts: ContainerPart[] = [];
	if (notice !== undefined) parts.push(text(`-# ${theme.emoji.warning} ${notice}`));

	parts.push(
		text(
			`## 🗑️ Apagar meus dados\nIsso apaga tudo que ${botName()} guarda sobre você, em todos os servidores, na hora. **Não tem como desfazer, nem trazer de volta.**`,
		),
		divider(),
		text(
			[
				"### O que sai",
				"- Sua carteira, banco, itens e pets, seus registros do cassino, seus níveis e XP, e seus bilhetes de loteria.",
				"- Seus aniversários, lembretes, recados de ausência e perfil, as ideias que você postou e as postagens delas, seus votos em outras ideias, e os joinhas que você deu nas notificações do bot.",
				`- Os comandos que você usou, quantas mensagens enviou por dia, quando entrou ou saiu, as mensagens que mandou direto para ${botName()}, e todos os logins no painel.`,
			].join("\n"),
		),
		text(
			[
				"### O que fica",
				"- Advertências, casos, softbans e bloqueios contra você, senão qualquer pessoa apagaria o próprio histórico.",
				"- Qualquer coisa que você fez por um servidor, como um caso que abriu ou uma configuração que mudou, sem o seu nome.",
			].join("\n"),
		),
		divider(),
		row(
			button({ id: customId(ERASE_PANEL_ID, "cancel", userId), label: "Cancelar", style: ButtonStyle.Secondary }),
			button({ id: customId(ERASE_PANEL_ID, "confirm", userId), label: "Apagar", style: ButtonStyle.Danger }),
		),
	);

	return containerMessage(container({ accent: theme.colours.error, parts }));
}

export function eraseCancelled(): ContainerMessage {
	return containerMessage(
		container({
			category: "info",
			parts: [
				text("## Nada foi apagado\nSeus dados continuam como estavam. Rode `/delete-my-data` de novo quando quiser."),
			],
		}),
	);
}

/** Never says everything is gone while the usage analytics still hold something about them. */
export function eraseDone(analytics: AnalyticsErasure): ContainerMessage {
	const kept = "Advertências, casos e bloqueios contra você ficam com os servidores que eles protegem.";
	const said =
		analytics === "failed"
			? `## ${theme.emoji.warning} Seus dados foram apagados, menos as estatísticas de uso\nTodo o resto que ${botName()} guardava sobre você sumiu, em todos os servidores, e você foi deslogado do painel em todo lugar. Não deu para alcançar as estatísticas de uso, então o que elas guardam sobre você ainda está lá: rode \`/privacy erase\` depois para apagar. ${kept}`
			: `## ${theme.emoji.success} Seus dados foram apagados\nTudo que ${botName()} guardava sobre você sumiu, em todos os servidores, e você foi deslogado do painel em todo lugar. ${kept}`;

	return containerMessage(
		container({
			accent: analytics === "failed" ? theme.colours.warning : theme.colours.success,
			parts: [text(said)],
		}),
	);
}

/** The last step before anything is deleted: they type their own username, or their Discord ID. */
export function eraseConfirmForm(userId: string, username: string): ModalBuilder {
	return new ModalBuilder()
		.setCustomId(customId(ERASE_PANEL_ID, "erase", userId))
		.setTitle("Apagar meus dados de vez")
		.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				`**Esse é o último passo.** Tudo que ${botName()} guarda sobre você é apagado no momento em que você apertar Enviar, e não tem volta.`,
			),
		)
		.addLabelComponents(
			new LabelBuilder()
				.setLabel("Digite seu nome de usuário para confirmar")
				.setDescription(`Seu nome de usuário é ${username}. Seu ID do Discord também serve.`.slice(0, 100))
				.setTextInputComponent(
					new TextInputBuilder()
						.setCustomId(ERASE_CONFIRM_FIELD)
						.setStyle(TextInputStyle.Short)
						.setRequired(true)
						.setMaxLength(64)
						.setPlaceholder(username),
				),
		);
}
