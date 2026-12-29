import { ECONOMY } from "@config/constants";
import { defineButton } from "@core/button";
import { checkOpenControl, refusalText } from "@core/checks";
import { UserFacingError } from "@core/errors";
import { findAccount } from "@database/repositories/economyRepository";
import { containerPayload } from "@lib/discord";
import { activeHeists, finishHeist, HEIST_ID, heistForming, readyAt } from "@lib/economy";
import { discordTime, formatNumber } from "@lib/format";

export default defineButton({
	id: HEIST_ID,

	async run(interaction, context) {
		if (!interaction.isButton()) return;

		// The server is the one pressed in; the one in the custom ID only has to agree with it.
		const guildId = interaction.guildId;
		const state = guildId === null || context.args[0] !== guildId ? undefined : activeHeists().get(guildId);
		if (guildId === null || state === undefined) throw new UserFacingError("Esse assalto já terminou.");

		const refused = await checkOpenControl(context.client, { userId: interaction.user.id, guildId }, "heist");
		if (refused !== null) throw new UserFacingError(refusalText(refused));

		if (context.action === "start") {
			const [, leaderId] = context.args;
			if (leaderId !== interaction.user.id) {
				throw new UserFacingError("Só quem começou o assalto pode iniciá-lo antes da hora.");
			}

			await interaction.update(containerPayload({ content: "## 🎭 O assalto começou…" }));
			context.client.timers.stop(`heist:${guildId}`);
			await finishHeist(guildId, (message) =>
				interaction.followUp(containerPayload({ ...message, allowedMentions: { parse: [] } })),
			);
			return;
		}

		if (context.action !== "join") return;

		if (state.participants.has(interaction.user.id)) throw new UserFacingError("Você já faz parte dessa equipe.");
		if (state.participants.size >= ECONOMY.heistMaxPlayers) throw new UserFacingError("Essa equipe já está cheia.");

		const account = await findAccount(guildId, interaction.user.id);
		if (!account || account.wallet < state.stake) {
			throw new UserFacingError(`Você precisa de **${formatNumber(state.stake)}** na carteira para entrar.`);
		}

		const ready = readyAt(account, "heist");
		if (Date.now() < ready) {
			throw new UserFacingError(`A poeira ainda não baixou para você. Tente de novo ${discordTime(ready, "R")}.`);
		}

		// Asked again after the wallet was read, since the heist can play, or the crew fill, meanwhile.
		if (activeHeists().get(guildId) !== state) throw new UserFacingError("Esse assalto já terminou.");
		if (state.participants.size >= ECONOMY.heistMaxPlayers) throw new UserFacingError("Essa equipe já está cheia.");

		state.participants.add(interaction.user.id);
		await interaction.update(containerPayload({ ...heistForming(state), allowedMentions: { parse: [] } }));
	},
});
