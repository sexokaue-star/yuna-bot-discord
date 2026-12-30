import { randomInt } from "node:crypto";
import { defineCommand } from "@core/command";
import { embed, reply } from "@lib/discord";

const MOVES = ["rock", "paper", "scissors"] as const;
type Move = (typeof MOVES)[number];

const EMOJI: Record<Move, string> = { rock: "\u{1faa8}", paper: "\u{1f4c4}", scissors: "\u2702\ufe0f" };
const BEATS: Record<Move, Move> = { rock: "scissors", paper: "rock", scissors: "paper" };
const LABEL: Record<Move, string> = { rock: "pedra", paper: "papel", scissors: "tesoura" };

export default defineCommand({
	name: "rps",
	description: "Plays rock, paper, scissors.",
	category: "games",
	options: [
		{
			name: "move",
			description: "Your move.",
			type: "string",
			required: true,
			choices: MOVES.map((move) => ({ name: move, value: move })),
		},
	],

	async run(interaction) {
		const yours = MOVES.find((move) => move === interaction.options.getString("move", true)) ?? "rock";
		const mine = MOVES[randomInt(MOVES.length)] ?? "rock";

		const result = yours === mine ? "Empate." : BEATS[yours] === mine ? "Você ganhou." : "Eu ganhei.";

		await reply(interaction, {
			embeds: [
				embed({
					category: "games",
					title: "Pedra, papel, tesoura",
					description: `Você escolheu ${EMOJI[yours]} **${LABEL[yours]}**.\nEu escolhi ${EMOJI[mine]} **${LABEL[mine]}**.\n\n**${result}**`,
				}),
			],
		});
	},
});
