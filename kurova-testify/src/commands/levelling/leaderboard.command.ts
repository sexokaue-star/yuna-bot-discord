import { type CommandInput, defineCommand, inGuild } from "@core/command";
import { replyAsBuilt } from "@lib/discord";
import { boardMessage } from "@lib/levelling";

async function show(interaction: CommandInput): Promise<void> {
	const guild = inGuild(interaction);

	// Drawing the board and fetching avatars outlasts Discord's three-second window.
	await interaction.deferReply();
	await replyAsBuilt(interaction, await boardMessage(guild, interaction.user.id));
}

export default defineCommand({
	name: "leaderboard",
	description: "Shows the top ten by level.",
	category: "levelling",
	aliases: ["lb", "ranking"],
	guildOnly: true,
	subcommands: [
		{
			name: "levels",
			description: "The ten highest levels in this server.",
			async run(interaction) {
				await show(interaction);
			},
		},
	],

	async run(interaction) {
		await show(interaction);
	},
});
