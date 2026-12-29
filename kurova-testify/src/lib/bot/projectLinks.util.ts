import { type ButtonBuilder } from "discord.js";
import { type Env } from "@config/env";
import { instanceConfig } from "@config/instance";
import { linkButton } from "@lib/discord/components.util";
import { escapeMarkdown } from "@lib/format/format.util";
import { type PartnerPlacement } from "@testify/shared";

/** Support, unless the host has no support server, from the copy's own config. */
export function projectLinkButtons(support = "Servidor de suporte"): ButtonBuilder[] {
	const { supportServer } = instanceConfig();
	return supportServer === null ? [] : [linkButton(support, supportServer)];
}

/** The paid host this copy names, and where its button leads from one of the bot's replies. */
export interface PartnerLink {
	name: string;
	url: string;
}

/**
 * Through the website's counted redirect when it has a public address, so the owner console can say which replies
 * people use; straight to the host otherwise, since a button cannot lead to an address only this machine can open.
 */
export function partnerLink(_env: Env, _placement: PartnerPlacement): PartnerLink | null {
	return null;
}

export function partnerButton(link: PartnerLink): ButtonBuilder {
	return linkButton("Hospede sua própria cópia", link.url);
}

/** Said wherever the button is, as the website says it beside its own link. */
export function partnerNote(link: PartnerLink): string {
	return `-# **Hospede sua própria cópia** é um link de afiliado para ${escapeMarkdown(link.name)}, uma hospedagem paga. Quem mantém este bot recebe uma parte se você comprar por ele.`;
}
