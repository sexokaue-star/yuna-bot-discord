import { setTimeout as wait } from "node:timers/promises";
import { MessageFlags } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { defineCommand, inGuild } from "@core/command";
import { claimReward, getAccount } from "@database/repositories/economyRepository";
import { awardXp, getLevelSettings, getUserLevel } from "@database/repositories/levelRepository";
import { replyAsBuilt } from "@lib/discord";
import {
	formatOldCoins,
	pickWorkGif,
	professionById,
	randomBetween,
	randomCenario,
	lembreteRow,
	tempoRestante,
	WORK_COOLDOWN_MS,
	WORK_SHIFT_MS,
	WORK_XP,
	workingPanel,
	workResultPanel,
} from "@lib/economy";
import { applyLevelRewards, normaliseSettings } from "@lib/levelling";

export default defineCommand({
	name: "trabalhar",
	description: "Trabalhe na sua profissão e ganhe moedas",
	category: "economy",
	guildOnly: true,
	async run(interaction, client) {
		const guild = inGuild(interaction);
		const userId = interaction.user.id;
		const account = await getAccount(userId);
		const profession = professionById(account.profession);
		const level = (await getUserLevel(guild.id, userId))?.level ?? 0;

		if (level < profession.nivelMin) {
			await replyAsBuilt(interaction, {
				content: `${KV_EMOJIS.cadeado} Sua profissão **${profession.nome}** exige nível **${profession.nivelMin}** e você está no nível **${level}**. Escolha outra profissão em /trabalhos.`,
				flags: MessageFlags.Ephemeral,
			});
			return;
		}

		const cooldown = (faltaMs: number): string =>
			`${KV_EMOJIS.trabalho} Você já trabalhou! Descanse **${tempoRestante(faltaMs)}** ${KV_EMOJIS.relogio} e volte depois.`;

		const faltaMs = (account.lastWorkAt?.getTime() ?? 0) + WORK_COOLDOWN_MS - Date.now();
		if (faltaMs > 0) {
			await replyAsBuilt(interaction, {
				content: cooldown(faltaMs),
				components: [lembreteRow({ comando: "trabalhar", ownerId: userId, liberaEmMs: Date.now() + faltaMs })],
				flags: MessageFlags.Ephemeral,
			});
			return;
		}

		await interaction.deferReply();
		const recompensa = randomBetween(profession.recompensaMin, profession.recompensaMax);
		const claim = await claimReward(userId, "lastWorkAt", WORK_COOLDOWN_MS, recompensa, "/trabalhar");
		if (!claim.account) {
			await interaction.deleteReply?.().catch(() => null);
			await interaction.followUp({
				content: cooldown(claim.nextAt.getTime() - Date.now()),
				components: [
					lembreteRow({
						comando: "trabalhar",
						ownerId: userId,
						liberaEmMs: claim.nextAt.getTime(),
					}),
				],
				flags: MessageFlags.Ephemeral,
			});
			return;
		}

		const cenario = randomCenario(profession);
		const gifUrl = pickWorkGif(profession.id, userId);
		const avatarUrl = interaction.user.displayAvatarURL({ size: 128 });
		const saldoDepois = claim.account.wallet;
		const saldoAntes = saldoDepois - recompensa;

		try {
			await replyAsBuilt(interaction, workingPanel({ profession, userId, avatarUrl, gifUrl }));
		} catch {
			await replyAsBuilt(interaction, workingPanel({ profession, userId, avatarUrl, gifUrl: null }));
		}

		await wait(WORK_SHIFT_MS);

		let xpGanho = 0;
		let subiuNivel = false;
		let nivel = level;
		const settings = normaliseSettings(await getLevelSettings(guild.id));
		if (settings.enabled) {
			const xp = await awardXp(guild.id, userId, WORK_XP, 0);
			if (xp !== null) {
				xpGanho = WORK_XP;
				subiuNivel = xp.levelledUp;
				nivel = xp.record.level;
				if (xp.levelledUp) {
					const member = await guild.members.fetch(userId).catch(() => null);
					if (member !== null) await applyLevelRewards(member, settings, nivel, client.logger);
				}
			}
		}

		const result = {
			profession,
			userId,
			avatarUrl,
			cenario,
			recompensa,
			saldoAntes,
			saldoDepois,
			xpGanho,
			subiuNivel,
			nivel,
		};
		try {
			await replyAsBuilt(interaction, workResultPanel({ ...result, gifUrl }));
		} catch {
			const editouSemGif = await replyAsBuilt(interaction, workResultPanel({ ...result, gifUrl: null }))
				.then(() => true)
				.catch(() => false);
			if (editouSemGif) return;
			await interaction
				.followUp({
					content: `${profession.icone} Você ${cenario} e ganhou **${formatOldCoins(recompensa)} moedas** 🪙! Saldo atual: **${formatOldCoins(saldoDepois)} moedas**.`,
					components: [
						lembreteRow({
							comando: "trabalhar",
							ownerId: userId,
							liberaEmMs: Date.now() + WORK_COOLDOWN_MS,
						}),
					],
				})
				.catch(() => null);
		}
	},
});
