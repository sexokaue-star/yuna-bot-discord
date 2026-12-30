import { defineCommand, inGuild, roleOption } from "@core/command";
import { permissionNamesIn } from "@core/language";
import { UserFacingError } from "@core/errors";
import { embed, reply, roleColour } from "@lib/discord";
import { discordTime, escapeMarkdown, formatNumber } from "@lib/format";

export default defineCommand({
	name: "roleinfo",
	description: "Shows information about a role.",
	category: "info",
	private: true,
	aliases: ["role-info", "info-cargo"],
	guildOnly: true,
	options: [{ name: "role", description: "The role to look up.", type: "role", required: true }],

	async run(interaction) {
		const role = roleOption(interaction, "role");
		if (role.name === "@everyone") throw new UserFacingError("O cargo `@everyone` não tem informações úteis.");

		await interaction.deferReply();

		const permissions = permissionNamesIn("pt", role.permissions.toArray());
		// The role's own list holds only the members the bot has met since it started.
		const holders = await inGuild(interaction)
			.roles.fetchMemberCounts()
			.then((counts) => counts.get(role.id) ?? 0)
			.catch(() => role.members.size);

		const colour = roleColour(role);
		const traits = [
			...(role.hoist ? ["exibido separadamente"] : []),
			...(role.mentionable ? ["qualquer pessoa pode mencionar"] : []),
			...(role.managed ? ["gerenciado por um app"] : []),
		];

		await reply(interaction, {
			embeds: [
				embed({
					colour: role.colors.primaryColor === 0 ? undefined : role.hexColor,
					category: "info",
					title: `Cargo: ${escapeMarkdown(role.name)}`,
					description: [
						`${role} · \`${role.id}\``,
						"",
						`**Membros:** ${formatNumber(holders)}`,
						`**Posição:** ${String(role.position)}`,
						...(colour === null ? [] : [`**Cor:** ${colour}`]),
						`**Criado em:** ${discordTime(role.createdAt, "D")} (${discordTime(role.createdAt, "R")})`,
						...(traits.length === 0 ? [] : [`**Configurações:** ${traits.join(", ")}`]),
					].join("\n"),
					fields: [
						{
							name: `Permissões (${permissions.length})`,
							value: permissions.join(", ") || "Nenhuma",
						},
					],
				}),
			],
		});
	},
});
