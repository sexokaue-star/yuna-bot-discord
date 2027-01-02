import { MessageFlags } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { defineCommand } from "@core/command";
import { claimReward, getAccount, updateAccount } from "@database/repositories/economyRepository";
import { awardXp, getLevelSettings } from "@database/repositories/levelRepository";
import { container, divider, replyAsBuilt, sectionWithThumbnail, text } from "@lib/discord";
import type { ContainerPart } from "@lib/discord";
import { dailyThumbAttachment, formatOldCoins, lembreteRow, randomBetween, tempoRestante } from "@lib/economy";
import { applyLevelRewards, normaliseSettings } from "@lib/levelling";

/**
 * The old /daily, exactly: fixed 100 moedas (100.000 at the current scale), +5% bonus
 * every 3rd streak day, 15–25 XP, 48h window to keep the streak, hourglass thumbnail
 * and the reminder button. /diario is the current name; /daily stays as the alias.
 */
const DAILY_VALOR = 100_000;
const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const JANELA_SEQUENCIA_MS = 48 * 60 * 60 * 1000;
const DIAS_PARA_BONUS = 3;
const XP_MIN = 15;
const XP_MAX = 25;

function cabecalhoDaily(): ContainerPart {
	return text(`-# ${KV_EMOJIS.calendario} **Daily**`);
}

export default defineCommand({
	name: "diario",
	aliases: ["daily"],
	description: "Resgate suas moedas e XP do dia",
	category: "economy",
	async run(interaction, client) {
		const userId = interaction.user.id;
		const agora = Date.now();
		const before = await getAccount(userId);
		const ultimo = before.lastDailyAt?.getTime() ?? 0;
		const falta = DAILY_COOLDOWN_MS - (agora - ultimo);

		if (falta > 0) {
			const panel = container({
				parts: [
					cabecalhoDaily(),
					text(`Você já coletou sua recompensa diária! Volte em **${tempoRestante(falta)}**.`),
					text("-# Defina um lembrete para ser avisado quando puder resgatar novamente."),
					lembreteRow({ comando: "daily", ownerId: userId, liberaEmMs: agora + falta }),
				],
			});
			await replyAsBuilt(interaction, {
				components: [panel],
				flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
			});
			return;
		}

		const sequencia =
			ultimo !== 0 && agora - ultimo <= JANELA_SEQUENCIA_MS ? (before.dailyStreak ?? 0) + 1 : 1;
		const bonus = sequencia % DIAS_PARA_BONUS === 0;
		const valor = bonus ? Math.round(DAILY_VALOR * 1.05) : DAILY_VALOR;
		const result = await claimReward(userId, "lastDailyAt", DAILY_COOLDOWN_MS, valor, "/daily");
		if (!result.account) {
			const faltaMs = result.nextAt.getTime() - Date.now();
			const panel = container({
				parts: [
					cabecalhoDaily(),
					text(`Você já coletou sua recompensa diária! Volte em **${tempoRestante(faltaMs)}**.`),
					text("-# Defina um lembrete para ser avisado quando puder resgatar novamente."),
					lembreteRow({ comando: "daily", ownerId: userId, liberaEmMs: result.nextAt.getTime() }),
				],
			});
			await replyAsBuilt(interaction, {
				components: [panel],
				flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
			});
			return;
		}
		await updateAccount(userId, { dailyStreak: sequencia });

		let xpGanho = 0;
		let subiu = false;
		let nivel = 0;
		if (interaction.guild !== null) {
			const settings = normaliseSettings(await getLevelSettings(interaction.guild.id));
			if (settings.enabled) {
				const xpSorteado = randomBetween(XP_MIN, XP_MAX);
				const xp = await awardXp(interaction.guild.id, userId, xpSorteado, 0);
				if (xp !== null) {
					xpGanho = xpSorteado;
					subiu = xp.levelledUp;
					nivel = xp.record.level;
					if (xp.levelledUp) {
						const member = await interaction.guild.members.fetch(userId).catch(() => null);
						if (member !== null) {
							await applyLevelRewards(member, settings, nivel, client.logger);
						}
					}
				}
			}
		}
		const faltamBonus = bonus ? 0 : DIAS_PARA_BONUS - (sequencia % DIAS_PARA_BONUS);

		const recompensas =
			`${KV_EMOJIS.trofeu} **Recompensas:**\n` +
			`• ➕ **+${formatOldCoins(valor)}** 🪙 moedas${bonus ? " *(inclui +5% de bônus de sequência!)*" : ""}` +
			(xpGanho > 0 ? `\n• ${KV_EMOJIS.estrela} **+${String(xpGanho)} XP**` : "");
		const sequenciaTexto =
			`• ${KV_EMOJIS.calendario} **${sequencia === 1 ? "Sequência iniciada!" : `Sequência de ${String(sequencia)} dias!`}** Volte no prazo para não perdê-la.\n` +
			`○ ${KV_EMOJIS.missao} ${bonus ? "**Bônus de +5% aplicado!**" : `Faltam **${String(faltamBonus)} ${faltamBonus === 1 ? "dia" : "dias"}** para o bônus de +5%`} | ${KV_EMOJIS.relogio} Resgate em até 2 dias para manter` +
			(subiu ? `\n\n${KV_EMOJIS.presente} Você subiu para o **nível ${String(nivel)}**!` : "");

		const panel = container({
			parts: [
				cabecalhoDaily(),
				divider({ spacer: true }),
				sectionWithThumbnail(
					"Você coletou sua **recompensa diária** com sucesso!\n" +
						`${recompensas}\n` +
						"Você pode ver seu **saldo** utilizando o comando /saldo.\n" +
						`${KV_EMOJIS.canal} moedas foram para sua **carteira** — use /depositar para guardar no banco!`,
					"attachment://daily.png",
				),
				divider({ spacer: true }),
				text(sequenciaTexto),
				text("-# Guarde moedas comigo: use /depositar"),
				lembreteRow({
					comando: "daily",
					ownerId: userId,
					liberaEmMs: agora + DAILY_COOLDOWN_MS,
				}),
			],
		});
		await replyAsBuilt(interaction, {
			components: [panel],
			files: [dailyThumbAttachment()],
			flags: MessageFlags.IsComponentsV2,
		});
	},
});
