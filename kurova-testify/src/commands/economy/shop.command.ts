import { defineCommand, inGuild } from "@core/command";
import { listPaidRoles } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, fmt } from "@lib/economy";

export default defineCommand({
	name: "shop",
	description: "Abre a loja da Kurova.",
	category: "economy",
	guildOnly: true,
	options: [
		{
			name: "categoria",
			description: "A categoria da loja.",
			type: "string",
			choices: [
				{ name: "Temas", value: "temas" },
				{ name: "Cargos", value: "cargos" },
				{ name: "Itens", value: "itens" },
			],
		},
	],
	async run(interaction) {
		const guild = inGuild(interaction);
		const category = interaction.options.getString("categoria");
		if (category === "cargos") {
			const roles = await listPaidRoles(guild.id);
			const lines = roles.map((role) => `<@&${role.roleId}> — **${fmt(role.price)} coins** · ${role.days} dias`);
			await replyAsBuilt(interaction, {
				embeds: [
					economyEmbed(
						"Loja da Kurova · Cargos",
						lines.length > 0 ? lines.join("\n") : "Nenhum cargo pago configurado neste servidor.",
						"-# Compre com /cargopago",
					),
				],
			});
			return;
		}
		if (category === "temas") {
			await replyAsBuilt(interaction, {
				embeds: [
					economyEmbed(
						"Loja da Kurova · Temas",
						"**Tema padrão** — perfil e carteira\nNovos temas chegam em breve.",
						"-# Escolha uma categoria",
					),
				],
			});
			return;
		}
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Loja da Kurova",
					"**Temas** — perfil e carteira\n**Cargos** — cargos pagos\n**Itens** — itens especiais",
					"-# Escolha uma categoria",
				),
			],
		});
	},
});
