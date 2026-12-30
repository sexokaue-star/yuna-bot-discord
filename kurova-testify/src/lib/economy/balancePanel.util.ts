import {
	type ActionRowBuilder,
	type AttachmentBuilder,
	ButtonStyle,
	type EmbedBuilder,
	type MessageActionRowComponentBuilder,
	type User,
} from "discord.js";
import { theme } from "@config/theme";
import { customId } from "@core/button";
import { type EconomyAccount } from "@database/models/economy.schema";
import { renderBalanceCard } from "@lib/canvas/economyCard.util";
import { button, row } from "@lib/discord/components.util";
import { readyAt } from "@lib/economy/cooldowns.util";
import { BALANCE_PANEL_ID } from "@lib/economy/economy.constants";
import { balanceFields, economyEmbed } from "@lib/economy/economyEmbed.util";
import { escapeMarkdown } from "@lib/format/format.util";

/** The wallet as a gold embed with its buttons under it, the way Zany shows `/saldo`. */

export interface EconomyEmbedMessage {
	embeds: EmbedBuilder[];
	components: ActionRowBuilder<MessageActionRowComponentBuilder>[];
	files?: AttachmentBuilder[];
	attachments?: [];
}

/** `note` is a banner after an action, rather than a second message. Somebody else's balance has no buttons. */
export function balancePanel(
	account: EconomyAccount,
	whose: Pick<User, "id" | "username" | "displayAvatarURL">,
	ownerId: string,
	note?: string,
): EconomyEmbedMessage {
	const message: EconomyEmbedMessage = {
		embeds: [
			economyEmbed({
				user: whose,
				title: `💰 Saldo de ${escapeMarkdown(whose.username)}`,
				...(note === undefined ? {} : { description: `✅ ${note}`, tone: "success" as const }),
				fields: balanceFields(account),
				subtext: ["Coins na carteira podem ser roubados; no banco, não."],
				thumbnail: whose.displayAvatarURL(),
			}),
		],
		components: [],
	};

	if (whose.id !== ownerId) return message;

	message.components = [
		row(
			button({
				id: customId(BALANCE_PANEL_ID, "dep", ownerId),
				label: "Depositar",
				emoji: theme.emoji.bank,
				disabled: account.wallet <= 0,
			}),
			button({
				id: customId(BALANCE_PANEL_ID, "wit", ownerId),
				label: "Sacar",
				emoji: theme.emoji.wallet,
				disabled: account.bank <= 0,
			}),
			button({
				id: customId(BALANCE_PANEL_ID, "daily", ownerId),
				label: "Daily",
				style: ButtonStyle.Success,
				disabled: Date.now() < readyAt(account, "daily"),
			}),
		),
		row(
			button({
				id: customId(BALANCE_PANEL_ID, "weekly", ownerId),
				label: "Semanal",
				style: ButtonStyle.Success,
				disabled: Date.now() < readyAt(account, "weekly"),
			}),
			button({
				id: customId(BALANCE_PANEL_ID, "monthly", ownerId),
				label: "Mensal",
				style: ButtonStyle.Success,
				disabled: Date.now() < readyAt(account, "monthly"),
			}),
			button({ id: customId(BALANCE_PANEL_ID, "shop", ownerId), label: "Shop", emoji: "🛒" }),
		),
		row(
			button({ id: customId(BALANCE_PANEL_ID, "inv", ownerId), label: "Inventário", emoji: "🎒" }),
			button({ id: customId(BALANCE_PANEL_ID, "refresh", ownerId), label: "Atualizar", emoji: "🔄" }),
		),
	];
	return message;
}

/**
 * The same panel with the black-and-gold card drawn into the embed. A card that cannot be drawn
 * (no canvas on the host, an avatar that never arrives) falls back to the text panel, so `/saldo`
 * always answers.
 */
export async function balanceMessage(
	account: EconomyAccount,
	whose: Pick<User, "id" | "username" | "displayAvatarURL">,
	ownerId: string,
	note?: string,
): Promise<EconomyEmbedMessage> {
	const panel = balancePanel(account, whose, ownerId, note);
	try {
		const card = await renderBalanceCard({
			username: whose.username,
			avatarUrl: whose.displayAvatarURL({ extension: "png", size: 256 }),
			wallet: account.wallet,
			bank: account.bank,
			...(note === undefined ? {} : { note: note.replaceAll("**", "") }),
		});
		panel.embeds[0]?.setImage("attachment://saldo.png");
		panel.files = [card];
	} catch {
		// The fields already say everything the card would.
	}
	return panel;
}
