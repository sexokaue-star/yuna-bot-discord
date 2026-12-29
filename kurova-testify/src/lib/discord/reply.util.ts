import { type InteractionEditReplyOptions, type InteractionReplyOptions, MessageFlags } from "discord.js";
import { noteAnswered } from "@core/answered";
import { type ComponentInteraction } from "@core/button";
import { type CommandInput } from "@core/command";
import { containerPayload, markAsBuilt } from "@lib/discord/containers.util";
import { type ContainerMessage } from "@lib/discord/discord.types";

/**
 * The one door command answers leave by, so it is where an embed (or plain content) becomes a black Components V2
 * container. Already-V2 panels, polls and empty payloads pass through untouched; ephemeral, files, action rows
 * and mention rules are preserved by `containerPayload`.
 */
export async function reply(interaction: CommandInput, options: InteractionReplyOptions): Promise<void> {
	const payload = containerPayload(options);
	if (interaction.deferred || interaction.replied) {
		await interaction.editReply(payload as InteractionEditReplyOptions);
	} else {
		await interaction.reply(payload);
	}
	noteAnswered(interaction);
}

/**
 * Answers exactly as built, for a message whose format the server chose (welcome text/embed/card):
 * converting it to a container would erase the choice the test is meant to show.
 */
export async function replyAsBuilt(interaction: CommandInput, options: InteractionReplyOptions): Promise<void> {
	markAsBuilt(options);
	if (interaction.deferred || interaction.replied) {
		await interaction.editReply(options as InteractionEditReplyOptions);
	} else {
		await interaction.reply(options);
	}
	noteAnswered(interaction);
}

/** Redraws a panel in place, or answers privately when its form was opened from somewhere the panel cannot be edited. */
export async function redrawPanel(interaction: ComponentInteraction, panel: ContainerMessage): Promise<void> {
	if (!interaction.isModalSubmit() || interaction.isFromMessage()) {
		await interaction.update(panel);
	} else {
		await interaction.reply({ ...panel, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
	}
}

/** Whether the message a press or form came from is ephemeral. */
export function pressedPrivately(interaction: ComponentInteraction): boolean {
	if (interaction.isMessageComponent() || interaction.isFromMessage()) {
		return interaction.message.flags.has(MessageFlags.Ephemeral);
	}
	return true;
}
