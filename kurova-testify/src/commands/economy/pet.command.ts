import { defineCommand } from "@core/command";
import { getAccount, updateAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { cooldownText, economyEmbed, PET_SPECIES, inventoryQty } from "@lib/economy";

const FEED_COOLDOWN = 2 * 60 * 60 * 1000;

export default defineCommand({
	name: "pet",
	description: "Cuide do seu pet.",
	category: "economy",
	guildOnly: true,
	subcommands: [
		{
			name: "adotar",
			description: "Adota um pet.",
			options: [
				{
					name: "especie",
					description: "A espécie do pet.",
					type: "string",
					required: true,
					choices: PET_SPECIES.map((species) => ({ name: species, value: species })),
				},
				{ name: "nome", description: "O nome do pet.", type: "string", required: true, maxLength: 24 },
			],
			async run(interaction) {
				const species = interaction.options.getString("especie", true);
				const name = interaction.options.getString("nome", true);
				await updateAccount(interaction.user.id, {
					petSpecies: species,
					petName: name,
					petLevel: 1,
					petXp: 0,
					lastPetAt: null,
				});
				await replyAsBuilt(interaction, {
					embeds: [
						economyEmbed("Pet adotado", `Você adotou **${name}**, um(a) ${species}.`, "-# Alimente com /pet alimentar"),
					],
				});
			},
		},
		{
			name: "alimentar",
			description: "Alimenta seu pet e ganha XP.",
			async run(interaction) {
				const account = await getAccount(interaction.user.id);
				if (!account.petName) {
					await replyAsBuilt(interaction, { content: "-# Você ainda não tem pet. Use `/pet adotar`." });
					return;
				}
				const last = account.lastPetAt?.getTime() ?? 0;
				if (Date.now() - last < FEED_COOLDOWN) {
					await replyAsBuilt(interaction, {
						content: `-# ${account.petName} ainda está cheio. Volte em ${cooldownText(new Date(last + FEED_COOLDOWN))}.`,
					});
					return;
				}
				const hasFood = inventoryQty(account.inventory, "racao") > 0;
				const xp = hasFood ? 50 : 25;
				const totalXp = account.petXp + xp;
				const level = 1 + Math.floor(totalXp / 200);
				await updateAccount(interaction.user.id, { lastPetAt: new Date(), petXp: totalXp, petLevel: level });
				await replyAsBuilt(interaction, {
					embeds: [
						economyEmbed(
							"Pet alimentado",
							`**${account.petName}** comeu e ganhou **${xp} XP**.`,
							`-# Nível ${level} · XP ${totalXp}`,
						),
					],
				});
			},
		},
		{
			name: "ver",
			description: "Mostra seu pet.",
			async run(interaction) {
				const account = await getAccount(interaction.user.id);
				if (!account.petName) {
					await replyAsBuilt(interaction, { content: "-# Você ainda não tem pet. Use `/pet adotar`." });
					return;
				}
				await replyAsBuilt(interaction, {
					embeds: [
						economyEmbed(
							`**${account.petName}**`,
							`Espécie: ${account.petSpecies}\nNível: ${account.petLevel}\nXP: ${account.petXp}`,
							"-# Alimente com /pet alimentar",
						),
					],
				});
			},
		},
	],
});
