import { MessageFlags } from "discord.js";
import {
	arenaAchievementsPanel,
	arenaChampionshipsPanel,
	arenaHubPanel,
	arenaInvitePanel,
	arenaRankingPanel,
	createArenaChallenge,
	setArenaDuelMessage,
} from "@buttons/economyArena";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { replyAsBuilt } from "@lib/discord";
import { ARENA_CATEGORIES, ARENA_DIFFICULTIES, type ArenaCategoryId, type ArenaDifficultyId } from "@lib/economy";

/**
 * A Arena antiga: duelos de conhecimento, campeonato mata-mata, ranking e medalhas.
 * Só habilidade, sem moedas e sem azar — as recompensas são XP e conquistas.
 */
export default defineCommand({
	name: "apostar",
	description: "Duele na Arena e ganhe XP respondendo perguntas",
	category: "economy",
	guildOnly: true,
	async run(interaction, client) {
		inGuild(interaction);
		const avatar = client.user?.displayAvatarURL({ size: 128 }) ?? "";
		await replyAsBuilt(interaction, {
			...arenaHubPanel(avatar),
			flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
		});
	},
	subcommands: [
		{
			name: "duelo",
			description: "Desafie um membro para um duelo de 5 perguntas",
			options: [
				{ name: "adversario", description: "Quem você quer desafiar", type: "user", required: true },
				{
					name: "categoria",
					description: "Categoria das perguntas",
					type: "string",
					choices: ARENA_CATEGORIES.map((category) => ({ name: category.nome, value: category.id })),
				},
				{
					name: "dificuldade",
					description: "Dificuldade das perguntas",
					type: "string",
					choices: ARENA_DIFFICULTIES.map((difficulty) => ({ name: difficulty.nome, value: difficulty.id })),
				},
			],
			async run(interaction) {
				const guild = inGuild(interaction);
				const adversario = interaction.options.getUser("adversario", true);
				if (adversario.bot) throw new UserFacingError("Não é possível desafiar um bot.");
				const categoria = (interaction.options.getString("categoria") ?? "geral") as ArenaCategoryId;
				const dificuldade = (interaction.options.getString("dificuldade") ?? "medio") as ArenaDifficultyId;
				const channel = interaction.channel;
				if (channel === null) throw new UserFacingError("Não foi possível enviar o desafio neste canal.");
				const result = createArenaChallenge({
					guildId: guild.id,
					canalId: channel.id,
					desafiante: interaction.user.id,
					desafiado: adversario.id,
					categoria,
					dificuldade,
				});
				if (!result.ok && result.erro === "proprio-desafio") {
					throw new UserFacingError("Você não pode desafiar a si mesmo.");
				}
				if (!result.ok) {
					throw new UserFacingError("Vocês já têm um duelo ativo. Conclua o duelo atual antes de desafiar novamente.");
				}
				await replyAsBuilt(interaction, arenaInvitePanel(result.duel, interaction.user.username, adversario.username));
				const sent = await interaction.fetchReply().catch(() => null);
				if (sent !== null) setArenaDuelMessage(result.duel.id, sent.id);
			},
		},
		{
			name: "ranking",
			description: "Veja o ranking da Arena",
			async run(interaction) {
				const guild = inGuild(interaction);
				await interaction.deferReply();
				await replyAsBuilt(interaction, await arenaRankingPanel(guild, 1));
			},
		},
		{
			name: "campeonato",
			description: "Veja os campeonatos da Arena neste servidor",
			private: true,
			async run(interaction) {
				const guild = inGuild(interaction);
				await replyAsBuilt(interaction, await arenaChampionshipsPanel(guild));
			},
		},
		{
			name: "conquistas",
			description: "Veja suas conquistas da Arena",
			private: true,
			options: [{ name: "usuario", description: "De quem ver as conquistas", type: "user" }],
			async run(interaction) {
				const guild = inGuild(interaction);
				const alvo = interaction.options.getUser("usuario") ?? interaction.user;
				await replyAsBuilt(interaction, await arenaAchievementsPanel(guild, alvo.id, alvo.username));
			},
		},
	],
});
