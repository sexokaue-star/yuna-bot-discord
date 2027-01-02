import { ButtonStyle } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { customId } from "@core/button";
import { button, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, sectionWithThumbnail, text } from "@lib/discord/containers.util";
import type { ContainerMessage, ContainerPart } from "@lib/discord/discord.types";
import { fmt } from "@lib/economy/economy.util";

export const ECONOMY_TRANSFER_ID = "economy-transfer";

/** The old BANCO panel from /depositar and /sacar (text fallback of the PNG card). */
export function oldBankPanel(options: {
	operacao: "deposito" | "saque";
	valor: number;
	carteira: number;
	banco: number;
	avatarUrl: string;
}): ContainerMessage {
	const deposito = options.operacao === "deposito";
	const parts: ContainerPart[] = [
		sectionWithThumbnail(
			`# ${KV_EMOJIS.cadeado} BANCO\n${KV_EMOJIS.sucesso} ${deposito ? "Depósito" : "Saque"} concluído`,
			options.avatarUrl,
		),
		divider(),
		text(`## 🪙 ${deposito ? "+" : "-"}${fmt(options.valor)} moedas`),
		text(deposito ? "Depósito realizado com sucesso!" : "Saque realizado com sucesso!"),
		divider(),
		text(
			`${KV_EMOJIS.trabalho} **${fmt(options.carteira)} moedas** Carteira\n${KV_EMOJIS.cadeado} **${fmt(options.banco)} moedas** Banco`,
		),
	];
	return containerMessage(container({ parts }));
}

/** The old /transferir confirmation card, as a container with Confirmar/Cancelar. */
export function oldTransferPanel(options: {
	remetenteId: string;
	destinatarioId: string;
	valor: number;
	descricao: string;
	saldoAntes: number;
	avatarUrl: string;
	expiraEm: number;
}): ContainerMessage {
	const parts: ContainerPart[] = [
		sectionWithThumbnail(
			`# ${KV_EMOJIS.carta} Transferência\nConfirme o envio de moedas`,
			options.avatarUrl,
		),
		divider(),
		text(
			[
				`**De:** <@${options.remetenteId}>`,
				`**Para:** <@${options.destinatarioId}>`,
				`**Valor:** ${fmt(options.valor)} moedas 🪙`,
				...(options.descricao === "" ? [] : [`**Descrição:** ${options.descricao}`]),
				`**Saldo:** ${fmt(options.saldoAntes)} → **${fmt(options.saldoAntes - options.valor)}** moedas`,
			].join("\n"),
		),
		divider(),
		text("-# O cartão expira em 5 minutos."),
		row(
			button({
				id: customId(
					ECONOMY_TRANSFER_ID,
					"confirmar",
					options.remetenteId,
					options.destinatarioId,
					options.valor,
					options.expiraEm,
				),
				label: "Confirmar transferência",
				emoji: KV_EMOJIS.sucesso,
				style: ButtonStyle.Success,
			}),
			button({
				id: customId(ECONOMY_TRANSFER_ID, "cancelar", options.remetenteId),
				label: "Cancelar",
				emoji: KV_EMOJIS.erro,
				style: ButtonStyle.Danger,
			}),
		),
	];
	return containerMessage(container({ parts }));
}
