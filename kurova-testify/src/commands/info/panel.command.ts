import { PermissionFlagsBits } from "discord.js";
import { defineCommand } from "@core/command";
import { replyPanelRedirect } from "@lib/bot";

export default defineCommand({
	name: "panel",
	description: "Opens this server's web panel, where everything is configured.",
	category: "settings",
	aliases: ["dashboard", "config", "configuracoes"],
	guildOnly: true,
	permissions: [PermissionFlagsBits.ManageGuild],
	private: true,

	async run(interaction, client) {
		await replyPanelRedirect(interaction, client, "", "Painel do servidor");
	},
});
