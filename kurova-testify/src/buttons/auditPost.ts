import { MessageFlags } from "discord.js";
import { defineButton } from "@core/button";
import { checkContextMenu } from "@core/checks";
import { UserFacingError } from "@core/errors";
import { containerPayload, refusalEmbed, withoutPings } from "@lib/discord";
import { userInfoCard } from "@lib/info";
import {
	assertMenuTarget,
	AUDIT_POST_ID,
	banOn,
	caseListEmbed,
	CASES_MENU,
	DEFAULT_REASON,
	memberIn,
	NOT_BANNED,
	readCases,
	TIMEOUT_MENU,
	timeoutForm,
	UNBAN_MENU,
	unbanAndSay,
	unbanForm,
	WARN_MENU,
	warnForm,
} from "@lib/moderation";

const GATES: Partial<Record<string, Parameters<typeof checkContextMenu>[2]>> = {
	info: { switchedBy: "user-info" },
	cases: CASES_MENU,
	warn: WARN_MENU,
	timeout: TIMEOUT_MENU,
	unban: UNBAN_MENU,
};

/** Anybody who can read the log can press these, for ever, so every press asks what the matching command would. */
export default defineButton({
	id: AUDIT_POST_ID,

	async run(interaction, { client, action, args }) {
		if (!interaction.inCachedGuild()) return;
		const gate = GATES[action];
		const [targetId] = args;
		if (gate === undefined || targetId === undefined) return;

		const refusal = await checkContextMenu(client, interaction, gate);
		if (refusal !== null) {
			await interaction.reply(containerPayload({ embeds: [refusalEmbed(refusal)], flags: MessageFlags.Ephemeral }));
			return;
		}

		const target = await client.users.fetch(targetId).catch(() => null);
		if (target === null) throw new UserFacingError("O Discord não reconhece mais essa conta.");
		const { guild, member: presser } = interaction;

		if (interaction.isModalSubmit()) {
			if (action !== "unban") return;
			const reason = interaction.fields.getTextInputValue("reason").trim() || DEFAULT_REASON;
			await interaction.deferReply({ flags: MessageFlags.Ephemeral });
			await interaction.editReply(
				containerPayload({ embeds: [await unbanAndSay(guild, target.id, interaction.user, reason)] }),
			);
			return;
		}

		const member = await memberIn(guild, target.id);
		switch (action) {
			case "info":
				await interaction.reply(
					containerPayload({
						...userInfoCard(target, member, interaction.user.id),
						flags: MessageFlags.Ephemeral,
					}),
				);
				return;

			case "cases": {
				const page = await readCases(guild.id, { userId: target.id });
				const answer = { embeds: [caseListEmbed(page, target.username)], flags: MessageFlags.Ephemeral } as const;
				await interaction.reply(containerPayload(withoutPings(answer)));
				return;
			}

			case "unban":
				if ((await banOn(guild, target.id)) === null) throw new UserFacingError(NOT_BANNED);
				await interaction.showModal(unbanForm(target));
				return;

			default: {
				const timingOut = action === "timeout";
				assertMenuTarget(presser, target, member, guild.client.user.id, timingOut);
				const form = timingOut ? timeoutForm : warnForm;
				await interaction.showModal(form(target, interaction.user.id));
			}
		}
	},
});
