import { defineButton } from "@core/button";
import { readProfileHistory } from "@database/repositories/profileHistoryRepository";
import {
	findBoostMember,
	nivelBoost,
	snapshotProfile,
	userInfoLoading,
	userInfoScreenCard,
	type UserInfoScreen,
} from "@lib/info";

const SCREENS = new Set([
	"info",
	"avatar",
	"boost",
	"nitro",
	"servertag",
	"colors",
	"names",
	"icons",
	"banners",
	"messages",
	"call",
	"servers",
	"views",
	"history",
]);

export default defineButton({
	id: "userinfo",
	ownerOnly: true,
	async run(interaction, { action, args, client }) {
		if (!interaction.isStringSelectMenu() && !interaction.isUserSelectMenu()) return;
		const targetId = action === "member" ? (interaction.values[0] ?? args[0]) : args[0];
		if (targetId === undefined) return;
		const legacy = interaction.message.flags.has("IsComponentsV2");
		await interaction.update(userInfoLoading(legacy));
		const fetched = await client.users.fetch(targetId, { force: true }).catch(() => null);
		if (fetched === null) {
			await interaction.editReply({ content: "Não consegui buscar esse usuário." }).catch(() => undefined);
			return;
		}
		const member = interaction.guild ? await interaction.guild.members.fetch(targetId).catch(() => null) : null;
		const boostMember = await findBoostMember(client, targetId, member).catch(() => member);
		await snapshotProfile(fetched, member).catch(() => undefined);
		const rows = await readProfileHistory(targetId).catch(() => []);
		const picked =
			action === "member" ? "info" : interaction.isStringSelectMenu() ? (interaction.values[0] ?? "info") : "info";
		const screen = (SCREENS.has(picked) ? picked : "info") as UserInfoScreen;
		await interaction.editReply(
			userInfoScreenCard(
				{
					user: fetched,
					member,
					boostMember,
					boost: nivelBoost(boostMember?.premiumSince),
					viewerId: interaction.user.id,
					viewerName: interaction.user.username,
					rows,
				},
				screen,
				legacy,
			),
		);
	},
});
