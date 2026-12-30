import { type EconomyCooldownKey } from "@config/constants";
import { defineCommand, inGuild } from "@core/command";
import { requireAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, heldItems, readyAt } from "@lib/economy";
import { discordTime } from "@lib/format";

const TRACKED: {
	key: EconomyCooldownKey;
	label: string;
	emoji: string;
	command: string;
	/** Listed only while this is owned. */
	itemId?: string;
}[] = [
	{ key: "daily", label: "Recompensa diária", emoji: "\u{1f4c5}", command: "/daily" },
	{ key: "weekly", label: "Recompensa semanal", emoji: "\u{1f4c5}", command: "/semanal" },
	{ key: "monthly", label: "Recompensa mensal", emoji: "\u{1f4c5}", command: "/mensal" },
	{ key: "work", label: "Trabalho", emoji: "\u{1f4bc}", command: "/work" },
	{ key: "rob", label: "Roubo", emoji: "\u{1f978}", command: "/roubar" },
	{ key: "heist", label: "Assalto", emoji: "\u{1f3ad}", command: "/assalto" },
	{ key: "beg", label: "Mendigar", emoji: "\u{1f450}", command: "/mendigar" },
	{ key: "vote", label: "Voto", emoji: "\u{1f5f3}\u{fe0f}", command: "/vote" },
	{ key: "fish", label: "Pesca", emoji: "🎣", command: "/inventario", itemId: "fishing_rod" },
	{ key: "hunt", label: "Caça", emoji: "🔫", command: "/inventario", itemId: "hunting_rifle" },
];

export default defineCommand({
	name: "cooldowns",
	description: "Shows your active economy cooldowns.",
	category: "economy",
	private: true,
	guildOnly: true,

	async run(interaction) {
		const guild = inGuild(interaction);
		const account = await requireAccount(guild.id, interaction.user.id);
		const now = Date.now();

		const owned = heldItems(account).map((item) => item.itemId);
		const tracked = TRACKED.filter(({ itemId }) => itemId === undefined || owned.includes(itemId));

		const fields = tracked.map((entry) => {
			const ready = readyAt(account, entry.key);

			return {
				name: `${entry.emoji} ${entry.label}`,
				value: `${now < ready ? `\u23f3 ${discordTime(ready, "R")}` : "\u2705 Pronto"}\n\`${entry.command}\``,
				inline: true,
			};
		});

		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed({
					user: interaction.user,
					title: "⏳ Seus tempos de espera",
					description: "Quando cada comando de economia fica disponível de novo.",
					fields,
					subtext: ["✅ Pronto quer dizer que já pode usar."],
				}),
			],
		});
	},
});
