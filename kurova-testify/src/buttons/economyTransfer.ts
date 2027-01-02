import { MessageFlags } from "discord.js";
import { defineButton } from "@core/button";
import { credit, debitWallet } from "@database/repositories/economyRepository";
import { container, containerMessage, text } from "@lib/discord/containers.util";
import { ECONOMY_TRANSFER_ID, fmt } from "@lib/economy";

const note = (content: string) => containerMessage(container({ parts: [text(content)] }));

export default defineButton({
	id: ECONOMY_TRANSFER_ID,
	async run(interaction, context) {
		if (!interaction.isButton()) return;
		const [remetenteId, destinatarioId, valorRaw, expiraRaw] = context.args;
		if (interaction.user.id !== remetenteId) {
			await interaction.reply({ content: "Esse cartão é de outra pessoa.", flags: MessageFlags.Ephemeral });
			return;
		}
		if (context.action === "cancelar") {
			await interaction.update(note("Transferência cancelada."));
			return;
		}
		const valor = Number.parseInt(valorRaw ?? "0", 10);
		if (!destinatarioId || !(valor > 0) || Date.now() > Number(expiraRaw ?? 0)) {
			await interaction.update(note("Esse cartão expirou. Tenta de novo com /transferir."));
			return;
		}
		const debited = await debitWallet(remetenteId, valor, "/transferir");
		if (!debited) {
			await interaction.update(note("Você não tem moedas suficientes na carteira."));
			return;
		}
		await credit(destinatarioId, valor, "/transferir");
		await interaction.update(
			note(
				`Transferência concluída: **${fmt(valor)} moedas** para <@${destinatarioId}>. Carteira: **${fmt(debited.wallet)} moedas**.`,
			),
		);
	},
});
