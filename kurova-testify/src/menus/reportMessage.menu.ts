import { defineContextMenu } from "@core/contextMenu";
import { REPORT_MENU, reportDestination, reportForm } from "@lib/modmail";

export default defineContextMenu({
	name: "Report message",
	description: "Envia uma mensagem, e o que há de errado com ela, para o canal de correio da moderação do servidor.",
	type: "message",
	...REPORT_MENU,

	async run(interaction) {
		await reportDestination(interaction.guild, interaction.user.id, interaction.targetMessage);
		await interaction.showModal(reportForm(interaction.targetMessage, interaction.user.id));
	},
});
