import { ButtonStyle, type User } from "discord.js";
import { customId } from "@core/button";
import { type EconomyTransactionRecord } from "@database/models/economyExtras.schema";
import { button, row } from "@lib/discord/components.util";
import { type EconomyEmbedMessage } from "@lib/economy/balancePanel.util";
import { economyEmbed } from "@lib/economy/economyEmbed.util";
import { discordTime, formatNumber } from "@lib/format/format.util";

export const TRANSACTIONS_ID = "tx";

const KIND_LABELS: Record<string, string> = {
	daily: "Daily",
	weekly: "Semanal",
	monthly: "Mensal",
	vote: "Vote",
	work: "Work",
	beg: "Mendigar",
	deposit: "Depósito",
	withdraw: "Saque",
	pay: "Pay",
	rob: "Roubo",
	"role-pay": "Coins de cargo",
	redeem: "Resgate",
	give: "Recebido da staff",
	drop: "Drop",
	trip: "Ferramenta",
};

export function transactionLine(row: EconomyTransactionRecord): string {
	const sign = row.amount >= 0 ? "+" : "−";
	const label = KIND_LABELS[row.kind] ?? row.kind;
	const who = row.counterpartyId === null ? "" : ` · <@${row.counterpartyId}>`;
	const note = row.note === null ? "" : ` · ${row.note}`;
	return `${row.amount >= 0 ? "🟢" : "🔴"} **${sign}${formatNumber(Math.abs(row.amount))}** coins — ${label}${who}${note}\n-# ${discordTime(row.createdAt, "R")}`;
}

/** One page of `/transacoes`, with the page carried in the buttons so paging survives a restart. */
export function transactionsPanel(
	user: Pick<User, "id" | "username" | "displayAvatarURL">,
	rows: EconomyTransactionRecord[],
	page: number,
	pages: number,
	total: number,
): EconomyEmbedMessage {
	const clamped = Math.min(Math.max(1, page), pages);
	return {
		embeds: [
			economyEmbed({
				user,
				title: "🧾 Transações",
				description:
					rows.length === 0
						? "Nenhuma transação registrada ainda.\n-# Colete o `/daily`, trabalhe com `/work` ou deposite com `/depositar` e ela aparece aqui."
						: rows.map(transactionLine).join("\n"),
				subtext: [`Página ${clamped} de ${pages} · ${formatNumber(total)} ${total === 1 ? "transação" : "transações"}`],
				footer: `Página ${clamped} de ${pages} • Kurova • Economia`,
			}),
		],
		components:
			pages > 1
				? [
						row(
							button({
								id: customId(TRANSACTIONS_ID, "page", clamped - 1, user.id),
								label: "Anterior",
								emoji: "◀️",
								style: ButtonStyle.Secondary,
								disabled: clamped <= 1,
							}),
							button({
								id: customId(TRANSACTIONS_ID, "page", clamped + 1, user.id),
								label: "Próxima",
								emoji: "▶️",
								style: ButtonStyle.Secondary,
								disabled: clamped >= pages,
							}),
						),
					]
				: [],
	};
}
