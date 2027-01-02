import { randomBytes } from "node:crypto";
import { MessageFlags } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { defineCommand } from "@core/command";
import { container, replyAsBuilt, text } from "@lib/discord";
import {
	buildSolicitacaoMessage,
	formatOldCoins,
	SOLICITAR_MAXIMO,
	SOLICITAR_MINIMO,
	type SolicitacaoState,
} from "@lib/economy";

export default defineCommand({
	name: "solicitar",
	description: "Peça moedas a outro membro",
	category: "economy",
	guildOnly: true,
	options: [
		{ name: "usuario", description: "Para quem pedir", type: "user", required: true },
		{ name: "valor", description: "Quanto pedir", type: "integer", required: true, min: 1 },
		{ name: "motivo", description: "Motivo do pedido (opcional)", type: "string", maxLength: 200 },
	],
	async run(interaction) {
		const destino = interaction.options.getUser("usuario", true);
		const valor = interaction.options.getInteger("valor", true);
		const motivo = interaction.options.getString("motivo") ?? "";
		const recusar = async (texto: string) => {
			await replyAsBuilt(interaction, {
				content: `${KV_EMOJIS.erro} ${texto}`,
				flags: MessageFlags.Ephemeral,
				allowedMentions: { parse: [] },
			});
		};
		if (destino.id === interaction.user.id) {
			await recusar("Você não pode pedir moedas para você mesmo.");
			return;
		}
		if (destino.bot) {
			await recusar("Não é possível pedir moedas para um bot.");
			return;
		}
		const membroDestino =
			interaction.guild?.members.cache.get(destino.id) ??
			(await interaction.guild?.members.fetch(destino.id).catch(() => null));
		if (!membroDestino) {
			await recusar("Essa pessoa não está neste servidor.");
			return;
		}
		if (valor < SOLICITAR_MINIMO) {
			await recusar(
				`O valor mínimo por transferência neste servidor é **${formatOldCoins(SOLICITAR_MINIMO)} moedas**.`,
			);
			return;
		}
		if (valor > SOLICITAR_MAXIMO) {
			await recusar(
				`O valor máximo por transferência neste servidor é **${formatOldCoins(SOLICITAR_MAXIMO)} moedas**.`,
			);
			return;
		}

		const state: SolicitacaoState = {
			nonce: randomBytes(6).toString("hex"),
			solicitanteId: interaction.user.id,
			valor,
			criadaEmSeg: Math.floor(Date.now() / 1000),
			pagadorId: destino.id,
		};
		const payload = buildSolicitacaoMessage(interaction.user, valor, motivo, state);

		let entregue = await destino
			.send({ ...payload, allowedMentions: { parse: [] } })
			.then(() => true)
			.catch(() => false);
		if (!entregue && interaction.channel?.isSendable()) {
			try {
				const mencao = container({ parts: [text(`<@${destino.id}>`)] });
				await interaction.channel.send({
					components: [mencao, ...payload.components],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { users: [destino.id] },
				});
				entregue = true;
			} catch {
				entregue = false;
			}
		}
		if (!entregue) {
			await recusar(
				`Não foi possível entregar a solicitação para <@${destino.id}> (DM fechada e sem permissão no canal).`,
			);
			return;
		}
		await replyAsBuilt(interaction, {
			content: `🪙 Solicitação de **${formatOldCoins(valor)} moedas** enviada para <@${destino.id}>. Você será avisado quando houver resposta.`,
			flags: MessageFlags.Ephemeral,
			allowedMentions: { parse: [] },
		});
	},
});
