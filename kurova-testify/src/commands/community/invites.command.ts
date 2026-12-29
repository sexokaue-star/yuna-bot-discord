import { PermissionFlagsBits } from "discord.js";
import { defineCommand, inGuild } from "@core/command";
import { getInviteSettings, latestJoinOf, standingOf, topInviters } from "@database/repositories/inviteRepository";
import { embed, peopleById, reply } from "@lib/discord";
import { escapeMarkdown, formatNumber } from "@lib/format";
import { INVITE_COMMAND, inviteSettingsPanel, readInviteSettings, standingLines } from "@lib/invites";
import { INVITE_LIMITS } from "@testify/shared";

/** Nothing counted and nobody counting look the same without this. */
async function offNote(guildId: string): Promise<string> {
	if ((await getInviteSettings(guildId))?.enabled === true) return "";
	return "\n-# O rastreamento de convites está desligado aqui. Quem tem Gerenciar Servidor pode ativar com `/convites configuracoes`.";
}

export default defineCommand({
	name: INVITE_COMMAND,
	description: "Shows whose invites brought members in, and turns invite tracking on.",
	category: "community",
	guildOnly: true,
	subcommands: [
		{
			name: "view",
			description: "Shows how many members somebody's invites brought in, and whose invite they joined with.",
			options: [{ name: "user", description: "Whose invites to show. Defaults to you.", type: "user" }],
			async run(interaction) {
				const guild = inGuild(interaction);
				const target = interaction.options.getUser("user") ?? interaction.user;
				const [standing, joined, note] = await Promise.all([
					standingOf(guild.id, target.id),
					latestJoinOf(guild.id, target.id),
					offNote(guild.id),
				]);

				const inviterId = joined?.inviterId ?? null;
				const joinedWith =
					joined?.vanity === true
						? "O link do próprio servidor"
						: inviterId === null
							? "Não se sabe"
							: `Convite de ${(await peopleById(interaction.client, [inviterId]))(inviterId)}`;

				await reply(interaction, {
					embeds: [
						embed({
							category: "community",
							title: `📨 Convites de ${escapeMarkdown(target.username)}`,
							description: `Os convites dessa pessoa trouxeram **${formatNumber(standing.joins)}** ${standing.joins === 1 ? "membro" : "membros"}.${note}`,
							fields: [
								{ name: "Ainda aqui", value: formatNumber(standing.joins - standing.left), inline: true },
								{ name: "Saíram depois", value: formatNumber(standing.left), inline: true },
								{ name: "Entrou com", value: joinedWith, inline: true },
							],
						}),
					],
					allowedMentions: { parse: [] },
				});
			},
		},
		{
			name: "top",
			description: "Shows the members whose invites brought in the most people who stayed.",
			async run(interaction) {
				const guild = inGuild(interaction);
				const [top, note] = await Promise.all([topInviters(guild.id, INVITE_LIMITS.top), offNote(guild.id)]);
				const nameOf = await peopleById(
					interaction.client,
					top.map((standing) => standing.inviterId),
				);
				const description = `${standingLines(top, nameOf)}${note}`;

				await reply(interaction, {
					embeds: [embed({ category: "community", title: "📨 Quem mais convidou", description })],
					allowedMentions: { parse: [] },
				});
			},
		},
		{
			name: "settings",
			description: "Turns invite tracking on or off, and picks where joins are announced.",
			private: true,
			permissions: [PermissionFlagsBits.ManageGuild],
			async run(interaction) {
				const guild = inGuild(interaction);
				await reply(interaction, inviteSettingsPanel(await readInviteSettings(guild), interaction.user.id));
			},
		},
	],
});
