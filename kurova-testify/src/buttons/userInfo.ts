import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import {
	eraseProfileHistory,
	readProfileHistory,
	setTrackerOptOut,
	trackerOptedOut,
} from "@database/repositories/profileHistoryRepository";
import { containerPayload } from "@lib/discord";
import { avatarEmbed, bannerEmbed, profileHistoryCard, snapshotProfile, userInfoCard, userScreensRow } from "@lib/info";

export default defineButton({
	id: "userinfo",
	ownerOnly: true,

	async run(interaction, { action, args, client }) {
		if (!interaction.isButton()) return;

		const [targetId, viewerId = interaction.user.id] = args;
		if (targetId === undefined) throw new UserFacingError("Esse botão não é mais válido.");

		const target = await client.users.fetch(targetId).catch(() => null);
		if (!target) throw new UserFacingError("Não consegui encontrar esse usuário.");
		const member = (await interaction.guild?.members.fetch(targetId).catch(() => null)) ?? null;

		if (action.startsWith("tracker-")) {
			if (interaction.user.id !== targetId) throw new UserFacingError("Só a própria pessoa pode mexer nisso.");
			if (action === "tracker-off") await setTrackerOptOut(targetId, true);
			if (action === "tracker-on") await setTrackerOptOut(targetId, false);
			if (action === "tracker-erase") await eraseProfileHistory(targetId);
		}

		if (action === "info") {
			await interaction.update(containerPayload(userInfoCard(target, member, viewerId)));
			return;
		}

		if (action === "history" || action.startsWith("tracker-")) {
			if (action === "history") await snapshotProfile(target, member).catch(() => undefined);
			const [rows, optedOut] = await Promise.all([readProfileHistory(targetId), trackerOptedOut(targetId)]);
			await interaction.update(containerPayload(profileHistoryCard(target, member, rows, viewerId, optedOut)));
			return;
		}

		const screen = action === "banner" ? action : "avatar";
		await interaction.update(
			containerPayload({
				embeds: [screen === "banner" ? await bannerEmbed(target) : avatarEmbed(target)],
				components: [userScreensRow(targetId, screen, viewerId)],
			}),
		);
	},
});
