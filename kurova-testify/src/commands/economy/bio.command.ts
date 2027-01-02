import { KV_EMOJIS } from "@config/emojis";
import { defineCommand } from "@core/command";
import { setBioAccount } from "@database/repositories/economyRepository";
import { reply } from "@lib/discord";
import { BIO_MAX, validarBio } from "@lib/economy";

const MOTIVOS = {
	bio_vazia: "Escreva um texto para a sua bio.",
	bio_longa: `A bio tem no máximo ${BIO_MAX} caracteres.`,
	bio_proibida: "A bio não pode ter @everyone, @here nem links.",
};

export default defineCommand({
	name: "bio",
	description: "Defina ou remova a frase do seu perfil",
	category: "economy",
	guildOnly: true,
	subcommands: [
		{
			name: "definir",
			description: "Define a sua bio",
			private: true,
			options: [
				{
					name: "texto",
					description: "A sua frase (até 100 caracteres)",
					type: "string",
					required: true,
					maxLength: BIO_MAX,
				},
			],
			async run(interaction) {
				const resultado = validarBio(interaction.options.getString("texto", true));
				if (!resultado.ok) {
					await reply(interaction, { content: `${KV_EMOJIS.erro} ${MOTIVOS[resultado.motivo]}` });
					return;
				}
				await setBioAccount(interaction.user.id, resultado.bio);
				await reply(interaction, { content: `${KV_EMOJIS.sucesso} Bio definida: “${resultado.bio}”` });
			},
		},
		{
			name: "remover",
			description: "Remove a sua bio (volta a frase padrão)",
			private: true,
			async run(interaction) {
				await setBioAccount(interaction.user.id, null);
				await reply(interaction, {
					content: `${KV_EMOJIS.sucesso} Bio removida! Seu /perfil voltou a mostrar a frase padrão.`,
				});
			},
		},
	],
});
