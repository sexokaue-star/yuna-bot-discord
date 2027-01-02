import type { ActionRowBuilder, AttachmentBuilder, Guild, MessageActionRowComponentBuilder } from "discord.js";
import { arrowEmoji } from "@config/emojis";
import { customId } from "@core/button";
import { listWalletAccounts } from "@database/repositories/economyRepository";
import { button, row } from "@lib/discord/components.util";
import { formatOldCoins, renderTopCard, type OldTopRow } from "@lib/economy/oldCanvas.util";

export const ECONOMY_TOP_ID = "economy-top";
const PER_PAGE = 10;

export interface TopMessage {
	files?: AttachmentBuilder[];
	components: ActionRowBuilder<MessageActionRowComponentBuilder>[];
	content?: string;
}

/** The old /top: wallet ranking of this server's members only, ten to a page. */
export async function buildTopMessage(guild: Guild, requestedPage: number): Promise<TopMessage> {
	const accounts = await listWalletAccounts();
	const members = [];
	for (const account of accounts) {
		const member =
			guild.members.cache.get(account.userId) ?? (await guild.members.fetch(account.userId).catch(() => null));
		if (member !== null) members.push({ account, member });
	}

	const total = members.length;
	const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));
	const page = Math.min(Math.max(1, requestedPage), totalPages);
	const start = (page - 1) * PER_PAGE;
	const rows: OldTopRow[] = members.slice(start, start + PER_PAGE).map(({ account, member }, index) => ({
		position: start + index + 1,
		name: member.displayName,
		avatarUrl: member.user.displayAvatarURL({ extension: "png", size: 128 }),
		wallet: account.wallet,
	}));

	let card: AttachmentBuilder;
	try {
		card = await renderTopCard({ guildName: guild.name, rows, page, totalPages, total });
	} catch {
		// The old fallback: if the image fails, a text list carries the ranking.
		const medalhas = ["🥇", "🥈", "🥉"];
		const texto =
			members.length === 0
				? "Ninguém tem moedas ainda. Use `/daily` para começar. 🪙"
				: members
						.slice(0, 10)
						.map(
							({ account }, index) =>
								`${medalhas[index] ?? `${String(index + 1)}.`} <@${account.userId}> — **${formatOldCoins(account.wallet)} moedas**`,
						)
						.join("\n");
		return { content: `🪙 **Top mais ricos — ${guild.name}**\n${texto}`, components: [] };
	}
	const components =
		total > 0
			? [
					row(
						button({
							id: customId(ECONOMY_TOP_ID, "page", page - 1),
							label: "Anterior",
							emoji: arrowEmoji("previous"),
							disabled: page <= 1,
						}),
						button({
							id: customId(ECONOMY_TOP_ID, "refresh", page),
							label: "Atualizar",
							emoji: "🔄",
						}),
						button({
							id: customId(ECONOMY_TOP_ID, "page", page + 1),
							label: "Próximo",
							emoji: arrowEmoji("next"),
							disabled: page >= totalPages,
						}),
					),
				]
			: [];
	return { files: [card], components };
}
