import { strings } from "@config/strings";
import { defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { emptySlot, requireAccount, updatePet } from "@database/repositories/economyRepository";
import { embed, reply, replyAsBuilt, successEmbed } from "@lib/discord";
import { balancesOf, findPet, isPetRarity, PET_RARITIES, petCondition, petIncome, shopScreen } from "@lib/economy";
import { discordTime, escapeMarkdown, formatNumber, progressBar } from "@lib/format";

const MOODS: Record<string, string> = {
	Starving: "Morrendo de fome",
	Miserable: "Muito triste",
	Hungry: "Com fome",
	Bored: "Entediado",
	Happy: "Feliz",
};

const RARITIES: Record<string, string> = {
	common: "Comum",
	uncommon: "Incomum",
	rare: "Raro",
	epic: "Épico",
	legendary: "Lendário",
};

const GONE = "Seu pet acabou de ganhar um novo lar, então nada mudou.";
const NO_PET = "Você ainda não tem um pet. Adota um com `/pet shop`.";

export default defineCommand({
	name: "pet",
	description: "Looks after your pet. Adopt one from the shop.",
	category: "economy",
	guildOnly: true,
	subcommands: [
		{
			name: "shop",
			private: true,
			description: "Browse the pets for sale.",
			options: [
				{
					name: "rarity",
					description: "Which tier to browse.",
					type: "string",
					choices: PET_RARITIES.map((rarity) => ({ name: rarity, value: rarity })),
				},
			],
			async run(interaction) {
				const guild = inGuild(interaction);
				const rarity = interaction.options.getString("rarity") ?? "common";
				const account = await requireAccount(guild.id, interaction.user.id);

				await reply(
					interaction,
					shopScreen(
						{ section: "pets", ...(isPetRarity(rarity) ? { rarity } : {}) },
						balancesOf(account),
						interaction.user.id,
					),
				);
			},
		},
		{
			name: "rename",
			private: true,
			description: "Give your pet a name of your own.",
			options: [{ name: "name", description: "What to call it.", type: "string", required: true, maxLength: 32 }],
			async run(interaction) {
				const guild = inGuild(interaction);
				const account = await requireAccount(guild.id, interaction.user.id);
				const pet = account.pet;
				if (!pet?.petId) throw new UserFacingError(NO_PET);

				const name = interaction.options.getString("name", true).trim();
				if (name.length === 0) throw new UserFacingError("Dá um nome de verdade para ele.");

				if (!(await updatePet(guild.id, interaction.user.id, pet.petId, { name }))) throw new UserFacingError(GONE);
				await replyAsBuilt(interaction, {
					embeds: [successEmbed(`${pet.emoji ?? ""} agora se chama **${escapeMarkdown(name)}**.`)],
				});
			},
		},
		{
			name: "rehome",
			private: true,
			description: "Rehome your pet for half of what you paid.",
			aliases: ["rehome"],
			async run(interaction) {
				const guild = inGuild(interaction);
				const account = await requireAccount(guild.id, interaction.user.id);
				const pet = account.pet;
				if (!pet?.petId) throw new UserFacingError("Você não tem um pet para doar.");

				const species = findPet(pet.petId);
				const refund = Math.floor((species?.price ?? 0) / 2);

				if (!(await emptySlot(guild.id, interaction.user.id, "pet", pet.petId, refund)))
					throw new UserFacingError(GONE);

				await replyAsBuilt(interaction, {
					embeds: [
						successEmbed(
							`${pet.emoji ?? ""} **${escapeMarkdown(pet.name ?? "Seu pet")}** achou um novo lar. Você recebeu **${formatNumber(refund)}**.`,
						),
					],
				});
			},
		},
		{
			name: "view",
			description: "Check on your pet.",
			async run(interaction) {
				const guild = inGuild(interaction);
				const account = await requireAccount(guild.id, interaction.user.id);
				const pet = account.pet;
				if (!pet?.petId) throw new UserFacingError(NO_PET);

				const { happiness, hunger, ...status } = petCondition(pet);
				const species = findPet(pet.petId);
				const bonus = species?.incomeBonus ?? 0;
				const paused = `Pausado até você ${status.needsFood ? "alimentar" : "passear com"} ele`;

				await replyAsBuilt(interaction, {
					embeds: [
						embed({
							category: "economy",
							title: `${pet.emoji ?? ""} ${escapeMarkdown(pet.name ?? "Seu pet")}`,
							description: `${status.emoji} **${MOODS[status.mood] ?? status.mood}**`,
							fields: [
								{ name: "Espécie", value: species?.name ?? pet.type ?? "Desconhecida", inline: true },
								{
									name: "Raridade",
									value: species ? (RARITIES[species.rarity] ?? species.rarity) : "Desconhecida",
									inline: true,
								},
								{
									name: "Renda",
									value:
										bonus === 0
											? "Nenhuma, só companhia"
											: petIncome(pet) > 0
												? `**${formatNumber(bonus)}** por hora`
												: paused,
									inline: true,
								},
								{ name: "Felicidade", value: `${progressBar(happiness, 100, 12)} ${happiness}%` },
								{ name: "Saciedade", value: `${progressBar(hunger, 100, 12)} ${hunger}%` },
								{
									name: "Adotado",
									value: pet.purchasedAt ? discordTime(pet.purchasedAt, "R") : "Não se sabe",
									inline: true,
								},
							],
						}),
					],
				});
			},
		},
		{
			name: "feed",
			private: true,
			description: "Feed your pet.",
			async run(interaction) {
				const guild = inGuild(interaction);
				const account = await requireAccount(guild.id, interaction.user.id);
				const pet = account.pet;
				if (!pet?.petId) throw new UserFacingError(NO_PET);

				const species = findPet(pet.petId);
				const cost = species?.feedCost ?? 50;

				if (account.wallet < cost) {
					throw new UserFacingError(strings.economy.insufficientWallet(cost - account.wallet));
				}

				const fed = { hunger: 100, lastFed: new Date() };
				if (!(await updatePet(guild.id, interaction.user.id, pet.petId, fed, cost))) {
					throw new UserFacingError("Seu pet ou sua carteira mudou enquanto eu fazia isso, então nada foi cobrado.");
				}

				await replyAsBuilt(interaction, {
					embeds: [
						successEmbed(
							`Você alimentou ${pet.emoji ?? ""} **${escapeMarkdown(pet.name ?? "seu pet")}** por **${formatNumber(cost)}**.`,
						),
					],
				});
			},
		},
		{
			name: "walk",
			private: true,
			description: "Take your pet out and cheer it up.",
			async run(interaction) {
				const guild = inGuild(interaction);
				const account = await requireAccount(guild.id, interaction.user.id);
				const pet = account.pet;
				if (!pet?.petId) throw new UserFacingError(NO_PET);

				const species = findPet(pet.petId);
				const happiness = Math.min(100, petCondition(pet).happiness + (species?.happinessBoost ?? 2) * 10);

				if (!(await updatePet(guild.id, interaction.user.id, pet.petId, { happiness, lastWalked: new Date() }))) {
					throw new UserFacingError(GONE);
				}

				await replyAsBuilt(interaction, {
					embeds: [
						successEmbed(
							`Você passeou com ${pet.emoji ?? ""} **${escapeMarkdown(pet.name ?? "seu pet")}**. A felicidade agora está em **${happiness}%**.`,
						),
					],
				});
			},
		},
	],
});
