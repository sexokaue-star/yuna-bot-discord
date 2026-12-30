import { PermissionFlagsBits } from "discord.js";
import { permissionNamesIn } from "@core/language";
import { defineCommand } from "@core/command";
import { UserFacingError } from "@core/errors";
import { embed, reply } from "@lib/discord";
import { escapeMarkdown } from "@lib/format";

export default defineCommand({
	name: "permissions",
	description: "Lists the permissions a member has in this server.",
	category: "info",
	private: true,
	guildOnly: true,
	options: [{ name: "user", description: "The member to inspect. Defaults to you.", type: "user" }],

	async run(interaction) {
		const target = interaction.options.getUser("user") ?? interaction.user;
		const member = interaction.guild ? await interaction.guild.members.fetch(target.id).catch(() => null) : null;
		if (!member) throw new UserFacingError("Esse membro não está neste servidor.");

		const all = Object.keys(PermissionFlagsBits) as (keyof typeof PermissionFlagsBits)[];
		const list = (heading: string, held: boolean): string => {
			const names = permissionNamesIn(
				"pt",
				all.filter((flag) => member.permissions.has(PermissionFlagsBits[flag]) === held),
			);
			return `### ${heading} (${String(names.length)})\n${names.map((name) => `\`${name}\``).join(", ") || "Nenhuma"}`;
		};

		await reply(interaction, {
			embeds: [
				embed({
					category: "info",
					title: `Permissões de ${escapeMarkdown(member.displayName)}`,
					// Not fields, which are too short to hold every permission there is.
					description: [list("✅ Concedidas", true), list("❌ Negadas", false)].join("\n"),
					thumbnail: target.displayAvatarURL(),
					footer: `${target.username} • ${target.id}`,
				}),
			],
		});
	},
});
