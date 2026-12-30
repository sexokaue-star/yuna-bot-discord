import { PermissionFlagsBits } from "discord.js";
import { LIMITS } from "@config/constants";
import { type CommandInput, defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { getWelcome, saveWelcome } from "@database/repositories/welcomeRepository";
import { MAX_PICTURE_SIDE, safeToDecode } from "@lib/canvas";
import { reply, replyAsBuilt, successEmbed } from "@lib/discord";
import { recordsSettings } from "@lib/settings";
import {
	canGreet,
	checkBackground,
	goodbyePanel,
	greetingFor,
	normaliseWelcome,
	readGoodbye,
	welcomePanel,
} from "@lib/welcome";

async function openPanel(interaction: CommandInput): Promise<void> {
	const guild = inGuild(interaction);
	const config = normaliseWelcome(await getWelcome(guild.id, { picture: false }));

	await reply(interaction, welcomePanel({ config, canSend: canGreet(guild, config) }, interaction.user.id));
}

export default recordsSettings(
	["welcome.update"],
	defineCommand({
		name: "welcome",
		description: "Greets new members when they join, and says goodbye when they leave.",
		category: "settings",
		private: true,
		aliases: ["welcome-system", "greet"],
		guildOnly: true,
		permissions: [PermissionFlagsBits.ManageGuild],
		botPermissions: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles],
		subcommands: [
			{
				name: "setup",
				description: "Open the welcome panel.",
				run: openPanel,
			},
			{
				name: "background",
				description: "Upload a background image for the welcome card.",
				options: [
					{
						name: "image",
						description: "A PNG or JPG, ideally 1024x400.",
						type: "attachment",
						required: true,
					},
				],
				async run(interaction) {
					const guild = inGuild(interaction);
					if ((await getWelcome(guild.id, { picture: false })) === null) {
						throw new UserFacingError("Configure o sistema de boas-vindas primeiro com `/boas-vindas configurar`.");
					}

					const file = interaction.options.getAttachment("image", true);

					// Checked before downloading, so a huge upload never reaches memory.
					const verdict = checkBackground(file);
					if (!verdict.ok) throw new UserFacingError(verdict.reason ?? "Essa imagem não pode ser usada.");

					await interaction.deferReply();

					const failed = new UserFacingError("Não consegui baixar essa imagem. Tente enviar de novo.");
					const response = await fetch(file.url, { signal: AbortSignal.timeout(LIMITS.externalApiTimeoutMs) }).catch(
						() => null,
					);
					if (!response?.ok) throw failed;

					// The timeout runs on while the body arrives, so a download cut off there is refused the same way.
					const image = Buffer.from(
						await response.arrayBuffer().catch(() => {
							throw failed;
						}),
					);

					if (!safeToDecode(image)) {
						throw new UserFacingError(
							`Use um PNG, JPG ou WebP com no máximo ${String(MAX_PICTURE_SIDE)} pixels de largura ou altura.`,
						);
					}

					// Stored as bytes, because Discord's signed attachment URLs expire within hours.
					await saveWelcome(guild.id, {
						background: {
							data: image,
							contentType: file.contentType ?? "image/png",
							name: file.name,
						},
						style: "card",
					});

					await reply(interaction, {
						embeds: [
							successEmbed("Fundo salvo, e a saudação agora é um cartão com imagem. Teste com `/boas-vindas testar`."),
						],
					});
				},
			},
			{
				name: "goodbye",
				description: "Open the goodbye panel, for a message when somebody leaves.",
				aliases: ["goodbye"],
				async run(interaction) {
					const guild = inGuild(interaction);

					await reply(interaction, goodbyePanel(await readGoodbye(guild), interaction.user.id));
				},
			},
			{
				name: "test",
				description: "Send yourself the greeting a new member would get.",
				async run(interaction) {
					const guild = inGuild(interaction);
					const settings = await getWelcome(guild.id);
					const config = normaliseWelcome(settings);
					if (config === null)
						throw new UserFacingError("O sistema de boas-vindas não está configurado. Use `/boas-vindas configurar`.");

					await interaction.deferReply();

					const member = await guild.members.fetch(interaction.user.id).catch(() => null);
					if (member === null) throw new UserFacingError("Não consegui ler o seu perfil de membro.");

					await replyAsBuilt(interaction, await greetingFor(member, config, settings));
				},
			},
		],

		run: openPanel,
	}),
);
