import { PermissionFlagsBits } from "discord.js";
import { defineCommand, inGuild } from "@core/command";
import {
	BIRTHDAY_COMMAND,
	birthdaySettingsPanel,
	dayMonth,
	readBirthdayOverview,
	readBirthdaySettings,
	removeOwnBirthday,
	setOwnBirthday,
} from "@lib/birthdays";
import { embed, peopleById, reply } from "@lib/discord";
import { MONTHS } from "@testify/shared";

export default defineCommand({
	name: BIRTHDAY_COMMAND,
	description: "Shares your birthday with this server, or sets up birthday posts.",
	category: "community",
	guildOnly: true,
	subcommands: [
		{
			name: "set",
			description: "Shares your birthday with this server: the day and month, never the year.",
			private: true,
			options: [
				// A birthday is personal, so neither the operator's logs nor the analytics ever hold it.
				{
					name: "day",
					description: "The day of the month.",
					type: "integer",
					required: true,
					min: 1,
					max: 31,
					unlogged: true,
				},
				{
					name: "month",
					description: "The month.",
					type: "integer",
					required: true,
					choices: MONTHS.map((name, index) => ({ name, value: index + 1 })),
					unlogged: true,
				},
			],
			async run(interaction) {
				const guild = inGuild(interaction);
				const shared = await setOwnBirthday(
					guild.id,
					interaction.user,
					interaction.options.getInteger("day", true),
					interaction.options.getInteger("month", true),
				);
				const settings = await readBirthdaySettings(guild);

				await reply(interaction, {
					embeds: [
						embed({
							category: "community",
							title: "🎂 Aniversário compartilhado",
							description: [
								`Este servidor vai te desejar feliz aniversário em **${dayMonth(shared.day, shared.month)}**. Só o dia e o mês ficam guardados.`,
								settings.enabled
									? `A mensagem é publicada em <#${settings.channelId ?? ""}>, em UTC.`
									: "Este servidor ainda não ativou as mensagens de aniversário, então nada é publicado até ativar.",
								"Retire quando quiser com `/aniversario remover`.",
							].join("\n"),
						}),
					],
				});
			},
		},
		{
			name: "remove",
			description: "Takes your birthday back from this server.",
			private: true,
			async run(interaction) {
				await removeOwnBirthday(inGuild(interaction).id, interaction.user.id);
				await reply(interaction, {
					embeds: [
						embed({
							category: "community",
							title: "Aniversário removido",
							description: "Este servidor não sabe mais seu aniversário.",
						}),
					],
				});
			},
		},
		{
			name: "list",
			description: "Shows the birthdays coming up in this server.",
			aliases: ["birthdays"],
			private: true,
			async run(interaction) {
				const overview = await readBirthdayOverview(inGuild(interaction));
				const next = overview.upcoming.slice(0, 10);
				const nameOf = await peopleById(
					interaction.client,
					next.map(({ userId }) => userId),
				);
				const lines = next.map((entry) => `**${dayMonth(entry.day, entry.month)}** · ${nameOf(entry.userId)}`);

				await reply(interaction, {
					embeds: [
						embed({
							category: "community",
							title: "🎂 Próximos aniversários",
							description:
								lines.length === 0
									? "Ninguém compartilhou o aniversário com este servidor ainda. Compartilhe o seu com `/aniversario definir`."
									: lines.join("\n"),
						}),
					],
					allowedMentions: { parse: [] },
				});
			},
		},
		{
			name: "settings",
			description: "Turns birthday posts on or off, and chooses where they go.",
			private: true,
			permissions: [PermissionFlagsBits.ManageGuild],
			async run(interaction) {
				const overview = await readBirthdayOverview(inGuild(interaction));
				await reply(interaction, birthdaySettingsPanel(overview, overview.shared, interaction.user.id));
			},
		},
	],
});
