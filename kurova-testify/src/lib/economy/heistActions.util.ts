import { randomInt } from "node:crypto";
import {
	type ActionRowBuilder,
	ButtonStyle,
	type EmbedBuilder,
	type MessageActionRowComponentBuilder,
} from "discord.js";
import { ECONOMY } from "@config/constants";
import { customId } from "@core/button";
import { creditEach, debitWallet } from "@database/repositories/economyRepository";
import { button, row } from "@lib/discord/components.util";
import { embed } from "@lib/discord/embeds.util";
import { HEIST_ID } from "@lib/economy/economy.constants";
import { type HeistState } from "@lib/economy/economy.types";
import { activeHeists } from "@lib/economy/heistState.util";
import { discordTime, formatNumber } from "@lib/format/format.util";

interface HeistPost {
	embeds: EmbedBuilder[];
	components?: ActionRowBuilder<MessageActionRowComponentBuilder>[];
}

/** The heist's own message while the crew forms: who is in, the stake, when it starts, and the buttons. */
export function heistForming(state: HeistState): HeistPost {
	const closesAt = state.startedAt + ECONOMY.heistJoinWindowMs;

	return {
		embeds: [
			embed({
				category: "economy",
				title: "🎭 Um assalto está se formando",
				description: `<@${state.leaderId}> está montando uma equipe. Começa ${discordTime(closesAt, "R")}, ou quando apertar **Começar agora**.`,
				fields: [
					{ name: "Aposta", value: `**${formatNumber(state.stake)}** de cada um`, inline: true },
					{
						name: "Equipe",
						value: `${String(state.participants.size)} de ${String(ECONOMY.heistMaxPlayers)}`,
						inline: true,
					},
					{ name: "Precisa de", value: `Pelo menos ${String(ECONOMY.heistMinPlayers)}`, inline: true },
					{ name: "Na equipe", value: [...state.participants].map((id) => `<@${id}>`).join(", ") },
				],
			}),
		],
		components: [
			row(
				button({
					id: customId(HEIST_ID, "join", state.guildId),
					label: "Entrar na equipe",
					style: ButtonStyle.Success,
				}),
				button({
					id: customId(HEIST_ID, "start", state.guildId, state.leaderId),
					label: "Começar agora",
					style: ButtonStyle.Primary,
				}),
			),
		],
	};
}

/** Takes the server's heist out of the waiting list and plays it; nothing happens if it already started. */
export async function finishHeist(guildId: string, post: (message: HeistPost) => Promise<unknown>): Promise<void> {
	const heists = activeHeists();
	const state = heists.get(guildId);
	if (state === undefined) return;
	heists.delete(guildId);

	if (state.participants.size < ECONOMY.heistMinPlayers) {
		await post(
			calledOff(
				`Não entrou gente suficiente. Um assalto precisa de pelo menos ${String(ECONOMY.heistMinPlayers)} pessoas.`,
			),
		);
		return;
	}

	const paid: string[] = [];
	for (const userId of state.participants) {
		if (await debitWallet(state.guildId, userId, state.stake)) paid.push(userId);
	}

	if (paid.length < ECONOMY.heistMinPlayers) {
		await creditEach(
			state.guildId,
			paid.map((userId) => ({ userId, gains: { wallet: state.stake } })),
		);
		await post(calledOff("Muita gente da equipe não conseguiu cobrir a aposta, então todo mundo foi reembolsado."));
		return;
	}

	// More people means better odds, capped so a full crew is not a guaranteed win.
	const chance = Math.min(0.75, 0.3 + paid.length * 0.08);
	const succeeded = Math.random() < chance;
	const pot = state.stake * paid.length;

	const multiplier = 1.5 + randomInt(0, 100) / 100;
	const payout = Math.floor((pot * multiplier) / paid.length);
	const gains = succeeded ? { heistSuccess: 1, wallet: payout } : { heistFailed: 1 };
	await creditEach(
		state.guildId,
		paid.map((userId) => ({ userId, gains })),
		{ lastHeist: new Date() },
	);

	const crew = { name: "Equipe", value: paid.map((id) => `<@${id}>`).join(", ") };

	if (!succeeded) {
		await post({
			embeds: [
				embed({
					category: "economy",
					title: "🚨 O assalto deu errado",
					description: `A segurança pegou a equipe, e o bolo de **${formatNumber(pot)}** já era.`,
					fields: [{ name: "Cada um perdeu", value: formatNumber(state.stake), inline: true }, crew],
				}),
			],
		});
		return;
	}

	await post({
		embeds: [
			embed({
				category: "economy",
				title: "💰 O assalto deu certo",
				description: `A equipe fugiu com **${formatNumber(payout * paid.length)}**.`,
				fields: [
					{ name: "Cada um recebe", value: `**${formatNumber(payout)}**`, inline: true },
					{ name: "Lucro de cada um", value: `+${formatNumber(payout - state.stake)}`, inline: true },
					crew,
				],
			}),
		],
	});
}

function calledOff(reason: string): HeistPost {
	return { embeds: [embed({ category: "economy", title: "🎭 Assalto cancelado", description: reason })] };
}
