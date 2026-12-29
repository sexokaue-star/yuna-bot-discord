import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { deleteLevelSettings, getLevelSettings, saveLevelSettings } from "@database/repositories/levelRepository";
import { modalForm, pickedChannelId, redrawPanel, requireManageServer } from "@lib/discord";
import { escapeMarkdown } from "@lib/format";
import {
	canAnnounce,
	isLevelTab,
	LEVEL_LIMITS,
	LEVEL_PANEL_ID,
	type LevelConfig,
	levelPanel,
	type LevelPanelState,
	type LevelTab,
	nextMultiplier,
	normaliseSettings,
	withBoost,
	withReward,
} from "@lib/levelling";
import { chooserProblem } from "@lib/roles";
import { parseWholeNumber, recordsSettings } from "@lib/settings";

async function currentConfig(guildId: string): Promise<LevelConfig> {
	return normaliseSettings(await getLevelSettings(guildId));
}

/** Only the fields the panel owns, so a write cannot clear something it never showed. */
async function persist(guildId: string, config: LevelConfig): Promise<void> {
	await saveLevelSettings(guildId, {
		isDisabled: !config.enabled,
		boosts: config.boosts,
		rewards: config.rewards,
		stackRewards: config.stackRewards,
		levelUpChannelId: config.levelUpChannelId,
		announce: config.announce,
		ignoredChannelIds: config.ignoredChannelIds,
		ignoredRoleIds: config.ignoredRoleIds,
	});
}

export default recordsSettings(
	["levelling.update"],
	defineButton({
		id: LEVEL_PANEL_ID,
		ownerOnly: true,

		async run(interaction, context) {
			const { guild } = interaction;
			if (guild === null) return;

			requireManageServer(interaction, "alterar as configurações de níveis");

			const guildId = guild.id;
			const ownerId = interaction.user.id;
			const [first] = context.args;
			const tab: LevelTab = first !== undefined && isLevelTab(first) ? first : "overview";
			const config = await currentConfig(guildId);

			// A reward is handed to whoever reaches the level, so whoever chooses it passes the dashboard's checks.
			const refuseReward = async (roleId: string): Promise<void> => {
				const member = await guild.members.fetch(ownerId).catch(() => null);
				if (member === null) throw new UserFacingError("Não consegui encontrar você neste servidor.");
				const problem = chooserProblem(member, roleId, guild);
				if (problem !== null) throw new UserFacingError(escapeMarkdown(problem));
			};

			const show = async (next: LevelConfig, note?: string): Promise<void> => {
				const state: LevelPanelState = {
					tab,
					config: next,
					canSend: canAnnounce(guild, next),
					...(note !== undefined ? { note } : {}),
				};
				await redrawPanel(interaction, levelPanel(state, ownerId));
			};

			const save = async (next: LevelConfig, note?: string): Promise<void> => {
				await persist(guildId, next);
				await show(next, note);
			};

			switch (context.action) {
				case "tab":
					await show(config);
					return;

				case "toggle":
					await save(
						{ ...config, enabled: !config.enabled },
						config.enabled ? "Os níveis estão desativados. O XP já ganho é mantido." : "Os níveis estão ativados.",
					);
					return;

				case "announce":
					await save(
						{ ...config, announce: !config.announce },
						config.announce ? "As subidas de nível são silenciosas." : undefined,
					);
					return;

				case "here":
					await save(
						{ ...config, levelUpChannelId: null },
						"As subidas de nível são anunciadas onde o membro estava conversando.",
					);
					return;

				case "reset": {
					await deleteLevelSettings(guildId);
					await show(await currentConfig(guildId), "Configuração limpa. O XP ganho não foi alterado.");
					return;
				}

				case "channel": {
					const channelId = await pickedChannelId(interaction, guild);
					if (channelId === null) return;

					await save({ ...config, levelUpChannelId: channelId });
					return;
				}

				case "boost-roles": {
					if (!interaction.isRoleSelectMenu()) return;

					// New boost roles start at ×2, since ×1 would do nothing.
					const chosen = interaction.values;
					const boosts = chosen.map(
						(roleId) => config.boosts.find((boost) => boost.roleId === roleId) ?? { roleId, multiplier: 2 },
					);

					await save({ ...config, boosts: boosts.slice(0, LEVEL_LIMITS.maxBoosts) });
					return;
				}

				case "cycle": {
					const [, roleId] = context.args;
					if (roleId === undefined) return;

					const boost = config.boosts.find((entry) => entry.roleId === roleId);
					if (boost === undefined) throw new UserFacingError("Esse cargo não dá mais bônus. Abra o painel de novo.");

					await save({ ...config, boosts: withBoost(config.boosts, roleId, nextMultiplier(boost.multiplier)) });
					return;
				}

				case "reward-role": {
					if (!interaction.isRoleSelectMenu()) return;

					const [roleId] = interaction.values;
					if (roleId === undefined) return;
					await refuseReward(roleId);

					await interaction.showModal(
						modalForm({
							id: LEVEL_PANEL_ID,
							action: "reward-level",
							args: [tab, roleId, ownerId],
							title: "Dar este cargo em qual nível?",
							fields: [
								{
									id: "level",
									label: `Nível (1 a ${LEVEL_LIMITS.maxRewardLevel})`,
									placeholder: "10",
									maxLength: 3,
								},
							],
						}),
					);
					return;
				}

				case "reward-level": {
					if (!interaction.isModalSubmit()) return;

					const [, roleId] = context.args;
					if (roleId === undefined) return;
					await refuseReward(roleId);

					const parsed = parseWholeNumber(interaction.fields.getTextInputValue("level"), "Nível", {
						min: 1,
						max: LEVEL_LIMITS.maxRewardLevel,
					});
					if (!parsed.ok) throw new UserFacingError(parsed.reason);

					const rewards = withReward(config.rewards, parsed.value, roleId);
					if (rewards === config.rewards) {
						throw new UserFacingError(`Você já tem ${LEVEL_LIMITS.maxRewards} recompensas. Remova uma primeiro.`);
					}

					await save({ ...config, rewards }, `<@&${roleId}> agora é dado no nível ${parsed.value}.`);
					return;
				}

				case "unreward": {
					const level = interaction.isStringSelectMenu() ? interaction.values[0] : context.args[1];
					const target = Number.parseInt(level ?? "", 10);
					if (Number.isNaN(target)) return;

					await save({ ...config, rewards: config.rewards.filter((reward) => reward.level !== target) });
					return;
				}

				case "stack":
					await save(
						{ ...config, stackRewards: !config.stackRewards },
						config.stackRewards
							? "A partir de agora, os membros manterão só a maior recompensa."
							: "Os membros manterão todas as recompensas que ganharem.",
					);
					return;

				case "ignore-channels": {
					if (!interaction.isChannelSelectMenu()) return;

					await save({ ...config, ignoredChannelIds: interaction.values.slice(0, LEVEL_LIMITS.maxIgnoredChannels) });
					return;
				}

				case "ignore-roles": {
					if (!interaction.isRoleSelectMenu()) return;

					await save({ ...config, ignoredRoleIds: interaction.values.slice(0, LEVEL_LIMITS.maxIgnoredRoles) });
					return;
				}

				default:
					return;
			}
		},
	}),
);
