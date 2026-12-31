import { MessageFlags } from "discord.js";
import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import {
	eraseProfileHistory,
	readProfileHistory,
	setTrackerOptOut,
	trackProfile,
	trackerOptedOut,
} from "@database/repositories/profileHistoryRepository";
import {
	declaredNitroBadge,
	findBoostMember,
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
		if (!interaction.isButton() && !interaction.isStringSelectMenu() && !interaction.isUserSelectMenu()) return;
		let [targetId] = args;
		const viewerId = args[1] ?? interaction.user.id;
		let picked = action;
		let declaredTier: string | null = null;
		if (action === "nitro-tier" && interaction.isStringSelectMenu()) {
			// The tier shown on a profile is the person's own to declare; nobody sets it for someone else.
			if (interaction.user.id !== targetId) throw new UserFacingError("Só a própria pessoa pode declarar o tier dela.");
			declaredTier = interaction.values[0] ?? "none";
			if (declaredTier !== "none" && declaredNitroBadge(declaredTier) === null)
				throw new UserFacingError("Esse tier não existe.");
			picked = "nitro";
		} else if (interaction.isStringSelectMenu()) picked = interaction.values[0] ?? "info";
		if (interaction.isUserSelectMenu()) {
			targetId = interaction.values[0];
			picked = "info";
		}
		if (targetId === undefined) throw new UserFacingError("Esse menu não é mais válido.");
		const legacy = interaction.message.flags.has(MessageFlags.IsComponentsV2);
		await interaction.update(userInfoLoading(legacy));
		const fetched = await client.users.fetch(targetId).catch(() => null);
		if (!fetched) throw new UserFacingError("Não consegui encontrar esse usuário.");
		const target = await fetched.fetch(true).catch(() => fetched);
		const member = (await interaction.guild?.members.fetch(targetId).catch(() => null)) ?? null;
		const boostMember = await findBoostMember(client, targetId, member).catch(() => member);
		if (picked.startsWith("tracker-")) {
			if (interaction.user.id !== targetId) throw new UserFacingError("Só a própria pessoa pode mexer nisso.");
			if (picked === "tracker-off") await setTrackerOptOut(targetId, true);
			if (picked === "tracker-on") await setTrackerOptOut(targetId, false);
			if (picked === "tracker-erase") await eraseProfileHistory(targetId);
			picked = "views";
		}
		if (declaredTier !== null) await trackProfile({ userId: targetId, kind: "nitroTier", value: declaredTier });
		await snapshotProfile(target, member).catch(() => undefined);
		const [rows, optedOut] = await Promise.all([
			readProfileHistory(targetId).catch(() => []),
			trackerOptedOut(targetId).catch(() => false),
		]);
		const screen = (SCREENS.has(picked) ? picked : "info") as UserInfoScreen;
		await interaction.editReply(
			userInfoScreenCard(
				{
					user: target,
					member,
					boostMember,
					viewerId,
					viewerName: interaction.user.username,
					rows,
					optedOut,
				},
				screen,
				legacy,
			),
		);
	},
});
