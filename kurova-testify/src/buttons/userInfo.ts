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
		if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;
		const picked = interaction.isStringSelectMenu() ? (interaction.values[0] ?? "info") : action;

		const [targetId, viewerId = interaction.user.id] = args;
		if (targetId === undefined) throw new UserFacingError("Esse botão não é mais válido.");

		const target = await client.users.fetch(targetId).catch(() => null);
		if (!target) throw new UserFacingError("Não consegui encontrar esse usuário.");
		const member = (await interaction.guild?.members.fetch(targetId).catch(() => null)) ?? null;

		if (picked.startsWith("tracker-")) {
			if (interaction.user.id !== targetId) throw new UserFacingError("Só a própria pessoa pode mexer nisso.");
			if (picked === "tracker-off") await setTrackerOptOut(targetId, true);
			if (picked === "tracker-on") await setTrackerOptOut(targetId, false);
			if (picked === "tracker-erase") await eraseProfileHistory(targetId);
		}

		if (picked === "info") {
			await interaction.update(containerPayload(userInfoCard(target, member, viewerId)));
			return;
		}

		if (picked === "history" || picked.startsWith("tracker-")) {
			if (picked === "history") await snapshotProfile(target, member).catch(() => undefined);
			const [rows, optedOut] = await Promise.all([readProfileHistory(targetId), trackerOptedOut(targetId)]);
			await interaction.update(containerPayload(profileHistoryCard(target, member, rows, viewerId, optedOut)));
			return;
		}

		const screen = picked === "banner" ? "banner" : "avatar";
		await interaction.update(
			containerPayload({
				embeds: [screen === "banner" ? await bannerEmbed(target) : avatarEmbed(target)],
				components: [userScreensRow(targetId, screen, viewerId)],
			}),
		);
	},
});
