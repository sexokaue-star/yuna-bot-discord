import { strings } from "@config/strings";
import { defineCommand } from "@core/command";
import { UserFacingError } from "@core/errors";
import { deleteProfile, getProfile } from "@database/repositories/profileRepository";
import { embed, reply, successEmbed } from "@lib/discord";
import { discordTime, escapeMarkdown } from "@lib/format";
import { type ProfileProblem, profileProblem, saveOwnProfile } from "@lib/info";
import { PROFILE_LIMITS, profileBody } from "@testify/shared";

const PROBLEM_TEXT: Record<ProfileProblem, string> = {
	profanity: strings.generic.profanity,
	birthday: "Escreva o aniversário como uma data real, `AAAA-MM-DD`, até hoje no máximo.",
};

export default defineCommand({
	name: "profile",
	description: "Views and edits your public profile.",
	category: "info",
	private: true,
	subcommands: [
		{
			name: "view",
			description: "Look at a profile.",
			options: [{ name: "user", description: "Whose profile. Defaults to you.", type: "user" }],
			async run(interaction) {
				const target = interaction.options.getUser("user") ?? interaction.user;
				const profile = await getProfile(target.id);
				if (!profile) throw new UserFacingError(`${escapeMarkdown(target.username)} ainda não configurou um perfil.`);

				await reply(interaction, {
					embeds: [
						embed({
							category: "info",
							title: `Perfil de ${escapeMarkdown(target.displayName)}`,
							description: profile.about,
							fields: [
								{ name: "Música favorita", value: profile.favouriteSong, inline: true },
								{ name: "Jogo favorito", value: profile.favouriteGame ?? "Não informado", inline: true },
								{ name: "Hobbies", value: profile.hobbies ?? "Não informado", inline: true },
								{
									name: "Aniversário",
									value: profile.birthday !== null ? discordTime(profile.birthday, "D") : "Não informado",
									inline: true,
								},
								{ name: "Perfil criado", value: discordTime(profile.createdAt, "R"), inline: true },
							],
							thumbnail: target.displayAvatarURL({ size: 512 }),
						}),
					],
				});
			},
		},
		{
			name: "set",
			description: "Create or update your profile.",
			options: [
				{
					name: "about",
					description: "A short bio.",
					type: "string",
					required: true,
					maxLength: PROFILE_LIMITS.about,
				},
				{
					name: "favourite-song",
					description: "Your favourite song.",
					type: "string",
					required: true,
					maxLength: PROFILE_LIMITS.favouriteSong,
				},
				{
					name: "favourite-game",
					description: "Your favourite game.",
					type: "string",
					maxLength: PROFILE_LIMITS.favouriteGame,
				},
				{ name: "hobbies", description: "What you do for fun.", type: "string", maxLength: PROFILE_LIMITS.hobbies },
				{ name: "birthday", description: "Your birthday, as YYYY-MM-DD.", type: "string" },
			],
			async run(interaction) {
				const parsed = profileBody.safeParse({
					about: interaction.options.getString("about", true),
					favouriteSong: interaction.options.getString("favourite-song", true),
					favouriteGame: interaction.options.getString("favourite-game"),
					hobbies: interaction.options.getString("hobbies"),
					birthday: interaction.options.getString("birthday"),
				});
				if (!parsed.success)
					throw new UserFacingError(
						"Escreva uma bio e uma música favorita. Cada resposta precisa caber no limite, e nenhuma pode conter HTML.",
					);

				const problem = profileProblem(parsed.data);
				if (problem !== null) throw new UserFacingError(PROBLEM_TEXT[problem]);

				await saveOwnProfile(interaction.user.id, parsed.data);

				await reply(interaction, {
					embeds: [successEmbed("Seu perfil foi salvo.")],
				});
			},
		},
		{
			name: "delete",
			description: "Delete your profile.",
			async run(interaction) {
				const removed = await deleteProfile(interaction.user.id);
				if (!removed) throw new UserFacingError("Você não tem um perfil para apagar.");

				await reply(interaction, {
					embeds: [successEmbed("Seu perfil foi apagado.")],
				});
			},
		},
	],
});
