import { defineContextMenu } from "@core/contextMenu";
import { assertMenuTarget, TIMEOUT_MENU, timeoutForm } from "@lib/moderation";

export default defineContextMenu({
	name: "Time out",
	description: "Silencia um membro pelo tempo digitado em um formulário, igual ao `/silencio silenciar`.",
	type: "user",
	...TIMEOUT_MENU,

	async run(interaction) {
		const target = interaction.targetUser;
		assertMenuTarget(interaction.member, target, interaction.targetMember, interaction.client.user.id, true);
		await interaction.showModal(timeoutForm(target, interaction.user.id));
	},
});
