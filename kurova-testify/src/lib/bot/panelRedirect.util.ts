import { KV_EMOJIS } from "@config/emojis";
import { type CommandInput } from "@core/command";
import { type TestifyClient } from "@core/client";
import { dashboardLink } from "@lib/bot/dashboard.util";
import { linkButton, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, text } from "@lib/discord/containers.util";
import { type ContainerPart } from "@lib/discord/discord.types";
import { reply } from "@lib/discord/reply.util";

/** The one answer every configuration shortcut gives: the screen where that setting now lives. */
export async function replyPanelRedirect(
	interaction: CommandInput,
	client: TestifyClient,
	screen: string,
	heading = "Isso se configura no site",
): Promise<void> {
	const guildId = interaction.guildId;
	const url = guildId === null ? null : dashboardLink(client.env, `/guilds/${guildId}${screen}`);
	const parts: ContainerPart[] = [
		text("-# Kurova • painel"),
		text(`## ${heading}`),
		text("A configuração saiu dos comandos e ficou toda no painel, onde dá pra ver e mudar tudo de uma vez."),
		divider(),
		...(url === null
			? [text("-# O painel não está disponível neste servidor agora.")]
			: [row(linkButton("Abrir no painel", url, KV_EMOJIS.engrenagem))]),
	];
	await reply(interaction, containerMessage(container({ parts })));
}

export function panelRedirect(screen: string) {
	return async (interaction: CommandInput, client: TestifyClient): Promise<void> => {
		await replyPanelRedirect(interaction, client, screen);
	};
}
