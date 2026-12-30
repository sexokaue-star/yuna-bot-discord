import { ButtonStyle, type User } from "discord.js";
import { theme } from "@config/theme";
import { customId } from "@core/button";
import { button, quickAmountRow, row } from "@lib/discord/components.util";
import { type EconomyEmbedMessage } from "@lib/economy/balancePanel.util";
import { BALANCE_PANEL_ID, MONEY_PANEL_ID } from "@lib/economy/economy.constants";
import { type MoneyAction, type MoneyOrigin } from "@lib/economy/economy.types";
import { balanceFields, economyEmbed } from "@lib/economy/economyEmbed.util";
import { formatNumber } from "@lib/format/format.util";

/** Choosing how much to move between wallet and bank, as an embed so it can replace the balance panel in place. */

const LABELS: Record<MoneyAction, { title: string; done: string; source: string; emoji: string }> = {
	dep: { title: "Depositar", done: "Depositado", source: "carteira", emoji: theme.emoji.bank },
	wit: { title: "Sacar", done: "Sacado", source: "banco", emoji: theme.emoji.wallet },
};

const FROM_BALANCE = "bal";

interface MoneyStep {
	action: MoneyAction;
	origin: MoneyOrigin;
	/** An amount button, the button that opens the form, or the form being sent. */
	step: "amount" | "custom" | "save";
}

/** The action a chooser's buttons carry, so the answer knows where it was opened from. */
export function moneyAction(action: MoneyAction, origin: MoneyOrigin): string {
	return origin === "balance" ? `${action}-${FROM_BALANCE}` : action;
}

export function parseMoneyAction(raw: string): MoneyStep | null {
	const parts = raw.split("-");
	const [action] = parts;
	if (action !== "dep" && action !== "wit") return null;

	const last = parts.at(-1);
	return {
		action,
		origin: parts.includes(FROM_BALANCE) ? "balance" : "command",
		step: last === "custom" || last === "save" ? last : "amount",
	};
}

export function moneyTitle(action: MoneyAction): string {
	return LABELS[action].title;
}

type Who = Pick<User, "username" | "displayAvatarURL">;

/** The chooser shown when no amount was given. */
export function amountPanel(
	action: MoneyAction,
	balances: { wallet: number; bank: number },
	ownerId: string,
	origin: MoneyOrigin = "command",
	user?: Who,
): EconomyEmbedMessage {
	const label = LABELS[action];
	const available = action === "dep" ? balances.wallet : balances.bank;

	const components = [quickAmountRow(MONEY_PANEL_ID, moneyAction(action, origin), available, ownerId, formatNumber)];
	if (origin === "balance") {
		components.push(
			row(
				button({
					id: customId(BALANCE_PANEL_ID, "refresh", ownerId),
					label: "Voltar",
					emoji: "⬅️",
					style: ButtonStyle.Secondary,
				}),
			),
		);
	}

	return {
		embeds: [
			economyEmbed({
				...(user === undefined ? {} : { user }),
				title: `${label.emoji} ${label.title}`,
				description:
					available > 0
						? `Quanto você quer tirar da sua ${label.source === "carteira" ? "carteira" : "conta no banco"}?`
						: `Você não tem nada ${label.source === "carteira" ? "na carteira" : "no banco"} para mover.`,
				fields: balanceFields(balances),
				subtext: ["Escolha um valor rápido ou digite o seu."],
			}),
		],
		components,
	};
}

/** What a move from `/depositar` or `/sacar` ends on; one from the balance panel goes back to it instead. */
export function movedPanel(
	action: MoneyAction,
	amount: number,
	balances: { wallet: number; bank: number },
	user?: Who,
): EconomyEmbedMessage {
	return {
		embeds: [
			economyEmbed({
				...(user === undefined ? {} : { user }),
				tone: "success",
				title: `✅ ${LABELS[action].done} ${formatNumber(amount)}`,
				description: `Você ${action === "dep" ? "depositou" : "sacou"} **${formatNumber(amount)}** coins.`,
				fields: balanceFields(balances),
				subtext: ["Use `/saldo` para ver tudo de novo."],
			}),
		],
		components: [],
	};
}

export function movedNote(action: MoneyAction, amount: number): string {
	return `${LABELS[action].done} **${formatNumber(amount)}**.`;
}
