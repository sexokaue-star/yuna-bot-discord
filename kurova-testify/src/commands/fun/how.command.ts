import { randomInt } from "node:crypto";
import { defineCommand, type CommandInput, type Subcommand } from "@core/command";
import { embed, reply } from "@lib/discord";
import { escapeMarkdown, progressBar } from "@lib/format";

interface Meter {
	name: string;
	/** What follows the percentage, and the question unless `asked` words it. */
	label: string;
	asked?: string;
	emoji: string;
	description: string;
}

const METERS: Meter[] = [
	{ name: "gay", label: "gay", emoji: "🌈", description: "Shows how gay someone is." },
	{ name: "sus", label: "suspeito", emoji: "🤨", description: "Shows how sus someone is." },
	{ name: "stupid", label: "burro", emoji: "🤓", description: "Shows how stupid someone is." },
	{
		name: "simp",
		label: "gado",
		asked: "gado",
		emoji: "🥺",
		description: "Shows how much of a simp someone is.",
	},
	{ name: "drunk", label: "bêbado", emoji: "🍺", description: "Shows how drunk someone is." },
	{ name: "high", label: "doido", emoji: "🍁", description: "Shows how high someone is." },
];

async function renderMeter(interaction: CommandInput, meter: Meter): Promise<void> {
	const target = interaction.options.getUser("user") ?? interaction.user;
	const percentage = randomInt(0, 101);

	await reply(interaction, {
		embeds: [
			embed({
				category: "fun",
				title: `${meter.emoji} Quanto ${meter.asked ?? meter.label} é ${escapeMarkdown(target.username)}?`,
				description: `${target.toString()} é **${String(percentage)}%** ${meter.label}.\n${progressBar(percentage, 100)}`,
			}),
		],
	});
}

const subcommands: Subcommand[] = METERS.map((meter) => ({
	name: meter.name,
	description: meter.description,
	options: [{ name: "user", description: "Who to measure. Defaults to you.", type: "user" }],
	run: (interaction) => renderMeter(interaction, meter),
}));

export default defineCommand({
	name: "how",
	description: "Calculates how much of something you are. Results are definitely accurate.",
	category: "fun",
	subcommands,
	cooldown: 3_000,
});
