import { DiscordAPIError, PermissionFlagsBits, RESTJSONErrorCodes } from "discord.js";
import { type CommandInput, defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { fetchPicture } from "@lib/canvas";
import { embed, reply } from "@lib/discord";

const CUSTOM_EMOJI = /^<(a)?:\w+:(\d{15,})>$/;

/** Discord's own limit on a sticker's file, asked before the upload is downloaded so a huge one never reaches memory. */
const STICKER_MAX_BYTES = 512 * 1024;

const NO_ROOM = new Set<number | string>([
	RESTJSONErrorCodes.MaximumNumberOfEmojisReached,
	RESTJSONErrorCodes.MaximumNumberOfAnimatedEmojisReached,
	RESTJSONErrorCodes.MaximumNumberOfStickersReached,
]);

const BAD_FILE = new Set<number | string>([
	RESTJSONErrorCodes.InvalidFormBodyOrContentType,
	RESTJSONErrorCodes.FileUploadedExceedsMaximumSize,
	RESTJSONErrorCodes.InvalidFileUploaded,
	RESTJSONErrorCodes.FailedToResizeAssetBelowTheMaximumSize,
]);

async function added<T>(create: () => Promise<T>, accepts: string): Promise<T> {
	try {
		return await create();
	} catch (error) {
		if (error instanceof DiscordAPIError && NO_ROOM.has(error.code)) {
			throw new UserFacingError("Este servidor não tem espaço para mais um. Remova um primeiro.");
		}
		if (error instanceof DiscordAPIError && BAD_FILE.has(error.code)) {
			throw new UserFacingError(`O Discord não aceitou esse arquivo. ${accepts}`);
		}
		throw error;
	}
}

function nameOption(interaction: CommandInput): string {
	const name = interaction.options.getString("name", true).trim();
	if (name.length < 2) throw new UserFacingError("O nome precisa ter pelo menos dois caracteres.");
	return name;
}

export default defineCommand({
	name: "add",
	description: "Adds an emoji or sticker to the server.",
	category: "moderation",
	private: true,
	guildOnly: true,
	permissions: [PermissionFlagsBits.CreateGuildExpressions],
	botPermissions: [PermissionFlagsBits.CreateGuildExpressions],
	subcommands: [
		{
			name: "emoji",
			description: "Steal an emoji into this server.",
			options: [
				{ name: "emoji", description: "The custom emoji or an image URL.", type: "string", required: true },
				{ name: "name", description: "The name for the new emoji.", type: "string", required: true, maxLength: 32 },
			],
			async run(interaction) {
				const guild = inGuild(interaction);
				const input = interaction.options.getString("emoji", true).trim();
				const name = nameOption(interaction).replace(/\W/g, "_");

				const match = CUSTOM_EMOJI.exec(input);
				const url = match
					? `https://cdn.discordapp.com/emojis/${match[2]}.${match[1] === "a" ? "gif" : "png"}?quality=lossless`
					: input;

				if (!url.startsWith("https://")) {
					throw new UserFacingError(
						"Informe um emoji personalizado ou uma URL de imagem `https://`. Emojis padrão não podem ser adicionados.",
					);
				}

				await interaction.deferReply();
				// Fetched here, within a size and a time, since discord.js reads whatever an address sends into memory.
				const image = await fetchPicture(url);
				if (image === null) {
					throw new UserFacingError("Não consegui baixar um PNG, JPG, WebP ou GIF de tamanho razoável desse endereço.");
				}

				const created = await added(
					() => guild.emojis.create({ attachment: image, name, reason: `Adicionado por ${interaction.user.username}` }),
					"Um emoji pode ter no máximo 256 KB.",
				);

				await reply(interaction, {
					embeds: [
						embed({
							category: "moderation",
							title: "Emoji adicionado",
							description: `${created} foi adicionado como \`:${created.name}:\`.`,
							thumbnail: created.imageURL(),
						}),
					],
				});
			},
		},
		{
			name: "sticker",
			description: "Add a sticker to this server.",
			options: [
				{ name: "sticker", description: "The image to upload.", type: "attachment", required: true },
				{ name: "name", description: "The name for the sticker.", type: "string", required: true, maxLength: 30 },
				{ name: "tags", description: "The related emoji, used as the sticker's tag.", type: "string" },
			],
			async run(interaction) {
				const guild = inGuild(interaction);
				const file = interaction.options.getAttachment("sticker");
				if (file === null) throw new UserFacingError("Anexe uma imagem para usar como adesivo.");
				if (file.size > STICKER_MAX_BYTES) {
					throw new UserFacingError("Um adesivo pode ter no máximo 512 KB. Envie um arquivo menor.");
				}

				const name = nameOption(interaction);

				await interaction.deferReply();
				const created = await added(
					() =>
						guild.stickers.create({
							file: file.url,
							name,
							tags: interaction.options.getString("tags") ?? "⭐",
							reason: `Adicionado por ${interaction.user.username}`,
						}),
					"Um adesivo é um PNG, APNG ou GIF de no máximo 512 KB.",
				);

				await reply(interaction, {
					embeds: [
						embed({
							category: "moderation",
							title: "Adesivo adicionado",
							description: `**${created.name}** foi adicionado ao servidor.`,
						}),
					],
				});
			},
		},
	],
});
