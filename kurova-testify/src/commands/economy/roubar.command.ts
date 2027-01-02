import { MessageFlags } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { defineCommand } from "@core/command";
import { credit, debitWallet, getAccount, recordRob, updateAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { activityPanel, fmt, inventoryQty, oldWalletLine, tempoRestanteLongo } from "@lib/economy";

const COOLDOWN_MS = 2 * 60 * 60 * 1000;
const JAIL_MS = 15 * 60 * 1000;
const CAP = 500_000;
const VICTIM_MIN = 100_000;
const FINE = 100_000;

export default defineCommand({
	name: "roubar",
	description: "Tente roubar moedas da carteira de alguém",
	category: "economy",
	guildOnly: true,
	options: [{ name: "usuario", description: "Quem você quer roubar", type: "user", required: true }],
	async run(interaction) {
		const vitima = interaction.options.getUser("usuario", true);
		const aviso = async (texto: string, rodape: string, emoji: string = KV_EMOJIS.diamante) => {
			const panel = activityPanel({ emoji, titulo: "Roubar - Kurova", texto, rodape });
			await replyAsBuilt(interaction, { ...panel, flags: panel.flags | MessageFlags.Ephemeral });
		};
		if (vitima.id === interaction.user.id) {
			return aviso(
				"Você não pode roubar a si mesmo.",
				"Escolha outra vítima — ou guarde suas moedas no banco com /depositar.",
			);
		}
		if (vitima.bot) return aviso("Bots não carregam moedas na carteira.", "Escolha um usuário de verdade como vítima.");
		const mine = await getAccount(interaction.user.id);
		const now = Date.now();
		if (mine.jailUntil && mine.jailUntil.getTime() > now) {
			return aviso(
				`Você está preso! Saia da prisão em **${tempoRestanteLongo(mine.jailUntil.getTime() - now)}** para tentar roubar de novo.`,
				"Enquanto isso, o /diario e o /trabalhar continuam rendendo.",
			);
		}
		if (mine.lastRobAt && now - mine.lastRobAt.getTime() < COOLDOWN_MS) {
			return aviso(
				`Você já tentou um roubo há pouco. Tente de novo em **${tempoRestanteLongo(mine.lastRobAt.getTime() + COOLDOWN_MS - now)}**.`,
				"O cooldown do /roubar é de 2h.",
			);
		}
		const theirs = await getAccount(vitima.id);
		if (inventoryQty(theirs.inventory, "cadeado") > 0) {
			return aviso(
				`<@${vitima.id}> tem um **Cadeado** protegendo a carteira — o roubo foi bloqueado.`,
				"Escolha outra vítima — ou guarde suas moedas no banco com /depositar.",
				KV_EMOJIS.cadeado,
			);
		}
		if (theirs.wallet < VICTIM_MIN) {
			return aviso(
				`<@${vitima.id}> tem só **${fmt(theirs.wallet)}** moedas na carteira — o roubo precisa de pelo menos **${fmt(VICTIM_MIN)}**.`,
				"Moedas no banco não podem ser roubadas. Escolha outra vítima.",
			);
		}
		if (Math.random() < 0.4) {
			const percentual = 0.05 + Math.random() * 0.1;
			const valor = Math.max(1, Math.min(CAP, Math.floor(theirs.wallet * percentual)));
			const debited = await debitWallet(vitima.id, valor, "/roubar");
			if (!debited)
				return aviso(
					"A carteira da vítima mudou no meio do caminho. Tente de novo.",
					"Moedas no banco não podem ser roubadas.",
				);
			const credited = await credit(interaction.user.id, valor, "/roubar");
			await recordRob(interaction.user.id, true, valor);
			await replyAsBuilt(
				interaction,
				activityPanel({
					emoji: KV_EMOJIS.diamante,
					titulo: "Roubar - Kurova",
					texto: `<@${interaction.user.id}> roubou **${fmt(valor)}** moedas da carteira de <@${vitima.id}>!`,
					linhas: [oldWalletLine(mine.wallet, credited.wallet)],
					rodape: "Próximo roubo em 2h • Guarde no banco para ninguém roubar de você: use /depositar",
				}),
			);
			return;
		}
		const multa = Math.min(FINE, mine.wallet);
		let wallet = mine.wallet;
		if (multa > 0) {
			const debited = await debitWallet(interaction.user.id, multa, "/roubar multa");
			if (debited) {
				wallet = debited.wallet;
				await credit(vitima.id, multa, "/roubar multa");
			}
		}
		await recordRob(interaction.user.id, false, 0);
		await updateAccount(interaction.user.id, { jailUntil: new Date(now + JAIL_MS) });
		await replyAsBuilt(
			interaction,
			activityPanel({
				emoji: KV_EMOJIS.cadeado,
				titulo: "Roubar - Kurova",
				texto: `<@${interaction.user.id}> foi pego tentando roubar <@${vitima.id}> e pagou **${fmt(multa)}** moedas de multa${multa < FINE ? " (tudo que havia na carteira)" : ""}.`,
				linhas: [oldWalletLine(mine.wallet, wallet)],
				rodape: "Preso por 15 minutos: sem /crime e sem /roubar até sair.",
			}),
		);
	},
});
