import { MessageFlags } from "discord.js";
import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { requireAccount } from "@database/repositories/economyRepository";
import {
	amountPanel,
	BALANCE_PANEL_ID,
	balancePanel,
	balancesOf,
	claimDaily,
	claimMonthly,
	claimWeekly,
	inventoryScreen,
	isShopSection,
	rolesForSale,
	shopScreen,
} from "@lib/economy";

export default defineButton({
	id: BALANCE_PANEL_ID,
	ownerOnly: true,

	async run(interaction, context) {
		if (interaction.guild === null) return;
		if (!interaction.isButton()) return;

		const guildId = interaction.guild.id;
		const userId = interaction.user.id;
		const account = await requireAccount(guildId, userId);
		// The saldo panel is an embed now and the shop/inventory screens are V2 containers, and a
		// message cannot change between the two — so crossing over answers with a fresh private
		// message instead of editing, and the panel the button sits on stays as it was.
		const onContainer = interaction.message.flags.has(MessageFlags.IsComponentsV2);

		switch (context.action) {
			case "daily": {
				const result = await claimDaily(guildId, userId);
				if (!result.claimed) throw new UserFacingError(result.message);
				const updated = await requireAccount(guildId, userId);

				await interaction.update({
					...balancePanel(updated, interaction.user, userId, result.message),
					attachments: [],
				});
				return;
			}

			case "weekly":
			case "monthly": {
				const result =
					context.action === "weekly" ? await claimWeekly(guildId, userId) : await claimMonthly(guildId, userId);
				if (!result.claimed) throw new UserFacingError(result.message);
				const updated = await requireAccount(guildId, userId);
				await interaction.update({
					...balancePanel(updated, interaction.user, userId, result.message),
					attachments: [],
				});
				return;
			}

			case "shop":
			case "inv": {
				const screen =
					context.action === "inv"
						? inventoryScreen(account, interaction.user.username, userId)
						: shopScreen(
								{ section: "items", from: "balance" },
								balancesOf(
									account,
									await rolesForSale(
										interaction.guild,
										await interaction.guild.members.fetch(userId).catch(() => null),
									),
								),
								userId,
							);
				await interaction.reply({ ...screen, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
				return;
			}

			case "refresh": {
				const panel = balancePanel(account, interaction.user, userId);
				if (onContainer) {
					await interaction.reply({ ...panel, flags: MessageFlags.Ephemeral });
				} else {
					await interaction.update({ ...panel, attachments: [] });
				}
				return;
			}

			case "dep":
			case "wit":
				await interaction.update({
					...amountPanel(context.action, account, userId, "balance", interaction.user),
					attachments: [],
				});
				return;

			default: {
				// `shop-<section>` is the /shop embed's open button, naming the section to land on.
				if (!context.action.startsWith("shop-")) return;
				const section = context.action.slice("shop-".length);
				const screen = shopScreen(
					{ section: isShopSection(section) ? section : "items", from: "balance" },
					balancesOf(
						account,
						await rolesForSale(
							interaction.guild,
							await interaction.guild.members.fetch(userId).catch(() => null),
						).catch(() => []),
					),
					userId,
				);
				await interaction.reply({ ...screen, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
			}
		}
	},
});
