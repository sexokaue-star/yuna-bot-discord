import {
	type AttachmentBuilder,
	type EmbedBuilder,
	type ActionRowBuilder,
	type MessageActionRowComponentBuilder,
	type ContainerBuilder,
	type MessageFlags,
	type TextDisplayBuilder,
	type SectionBuilder,
	type SeparatorBuilder,
	type MediaGalleryBuilder,
} from "discord.js";

/**
 * What a paginated list returns: one embed set and its controls, converted into a black container by
 * `containerPayload` at the send boundary. New panels return `ContainerMessage` directly.
 */
export interface RenderedScreen {
	embeds: EmbedBuilder[];
	components: ActionRowBuilder<MessageActionRowComponentBuilder>[];
}

export interface ContainerMessage {
	components: ContainerBuilder[];
	flags: MessageFlags.IsComponentsV2;
}

/** A container message that uploads a file its components refer to, or drops the one it had with an empty list. */
export interface ContainerMessageWithFiles extends ContainerMessage {
	files?: AttachmentBuilder[];
	attachments?: [];
}

export type ContainerPart =
	| TextDisplayBuilder
	| SectionBuilder
	| SeparatorBuilder
	| MediaGalleryBuilder
	| ActionRowBuilder<MessageActionRowComponentBuilder>;
