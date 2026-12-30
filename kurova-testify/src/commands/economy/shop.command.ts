import { ButtonStyle } from "discord.js";
import { customId } from "@core/button";
import { defineCommand, inGuild } from "@core/command";
import { requireAccount } from "@database/repositories/economyRepository";
import { renderShopHeader } from "@lib/canvas";
import { button, replyAsBuilt, row } from "@lib/discord";
import {
	BALANCE_PANEL_ID,
	balanceFields,
	economyEmbed,
	isShopSection,
	SHOP_SECTIONS,
	type ShopSection,
} from "@lib/economy";
import { formatNumber } from "@lib/format";

const SECTION_LABELS: Record<ShopSection, string> = {
	items: "Itens",
	houses: "Casas",
	businesses: "Negócios",
	jobs: "Empregos",
	pets: "Pets",
	roles: "Cargos",
};

export default defineCommand({
	name: "shop",
	description: "Browses and buys from the shop.",
	category: "economy",
	private: true,
	aliases: ["loja", "store", "buy"],
	guildOnly: true,
	options: [
		{
			name: "section",
			description: "Jump straight to a part of the shop.",
			type: "string",
			choices: SHOP_SECTIONS.map((section) => ({ name: section, value: section })),
		},
	],

	async run(interaction) {
		const guild = inGuild(interaction);
		const typed = interaction.options.getString("section") ?? "items";
		const section: ShopSection = isShopSection(typed) ? typed : "items";
		const account = await requireAccount(guild.id, interaction.user.id);

		// Drawing the header can outlast Discord's three-second window.
		await interaction.deferReply();

		// The catalogue itself is a button screen; this gold embed with its header card opens it.
		const message = {
			embeds: [
				economyEmbed({
					user: interaction.user,
					title: "🛒 Shop",
					description:
						`Você tem **${formatNumber(account.wallet)}** coins na carteira.\n` +
						`Abra a seção **${SECTION_LABELS[section]}** para ver o que está à venda.`,
					fields: balanceFields(account),
					subtext: ["Itens, casas, negócios, empregos, pets e cargos — tudo sai da carteira."],
				}),
			],
			components: [
				row(
					button({
						id: customId(BALANCE_PANEL_ID, `shop-${section}`, interaction.user.id),
						label: `Abrir ${SECTION_LABELS[section]}`,
						emoji: "🛒",
						style: ButtonStyle.Success,
					}),
					button({
						id: customId(BALANCE_PANEL_ID, "inv", interaction.user.id),
						label: "Inventário",
						emoji: "🎒",
					}),
				),
			],
			files: [] as Awaited<ReturnType<typeof renderShopHeader>>[],
		};

		try {
			const header = renderShopHeader({ wallet: account.wallet, sectionLabel: SECTION_LABELS[section] });
			message.embeds[0]?.setImage("attachment://shop.png");
			message.files = [header];
		} catch {
			// The embed text already says what the header would.
		}

		await replyAsBuilt(interaction, message);
	},
});
