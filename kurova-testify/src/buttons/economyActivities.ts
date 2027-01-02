import { MessageFlags } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { defineButton } from "@core/button";
import { cancelReminder, createReminder, listReminders } from "@database/repositories/reminderRepository";
import {
	abrirCaixa,
	caixaResultPanel,
	ECONOMY_ACTIVITIES_ID,
	LEMBRETE_TEXTOS,
	type LembreteComando,
} from "@lib/economy";

export default defineButton({
	id: ECONOMY_ACTIVITIES_ID,
	ownerOnly: true,

	async run(interaction, context) {
		if (context.action === "lembrete" && interaction.isButton()) {
			const [comando = "", liberaEmSeg = "0"] = context.args;
			const cfg = (LEMBRETE_TEXTOS as Partial<Record<string, (typeof LEMBRETE_TEXTOS)[LembreteComando]>>)[comando];
			if (cfg === undefined) {
				await interaction.reply({
					content: `${KV_EMOJIS.lembrete} Esse lembrete não está mais disponível.`,
					flags: MessageFlags.Ephemeral,
				});
				return;
			}
			const liberaEm = Number(liberaEmSeg) * 1000;
			if (!Number.isFinite(liberaEm) || liberaEm <= Date.now()) {
				await interaction.reply({
					content: `${KV_EMOJIS.lembrete} Seu ${cfg.nome} já está disponível!`,
					flags: MessageFlags.Ephemeral,
				});
				return;
			}
			// One reminder per command, as the old bot: a repeated click updates it.
			const texto = `${cfg.disponivel} ${cfg.acao}`;
			const existentes = (await listReminders(interaction.user.id)).filter((reminder) => reminder.text === texto);
			for (const existente of existentes) {
				await cancelReminder(interaction.user.id, existente.id);
			}
			await createReminder({
				userId: interaction.user.id,
				guildId: interaction.guildId,
				channelId: interaction.channelId,
				text: texto,
				dueAt: new Date(liberaEm),
				deliver: interaction.guildId === null ? "dm" : "channel",
			});
			await interaction.reply({
				content: `${KV_EMOJIS.lembrete} Lembrete ${existentes.length > 0 ? "atualizado" : "definido"}. Você será avisado aqui neste canal quando o ${cfg.nome} estiver disponível.`,
				flags: MessageFlags.Ephemeral,
			});
			return;
		}

		if (context.action !== "caixa" || !interaction.isStringSelectMenu()) return;
		const nivel = interaction.values[0] ?? "";
		const result = await abrirCaixa(interaction.user.id, nivel, interaction.guildId);
		const panel = caixaResultPanel(interaction.user.id, result);
		if (!result.ok) {
			await interaction.reply({
				...panel,
				flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
			});
			return;
		}
		await interaction.update(panel);
	},
});
