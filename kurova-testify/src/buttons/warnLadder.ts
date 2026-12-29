import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { requireManageServer } from "@lib/discord";
import {
	expiryLabel,
	readWarnLadder,
	stepLabel,
	WARN_LADDER_ID,
	warnLadderPanel,
	writeWarnLadder,
} from "@lib/moderation";
import { expiryOf, stepFromValue, WARN_LIMITS, type WarnStep } from "@testify/shared";

const STALE = "Esse passo mudou desde que este painel foi aberto. Abra de novo com `/advertir punicoes`.";

export default defineButton({
	id: WARN_LADDER_ID,
	ownerOnly: true,

	async run(interaction, { action, args }) {
		const guild = interaction.guild;
		if (guild === null || !interaction.isMessageComponent()) return;

		requireManageServer(interaction, "alterar as punições por advertência");

		const { steps } = await readWarnLadder(guild.id);
		let next: WarnStep[];
		let note: string;

		if (action === "expiry") {
			if (!interaction.isStringSelectMenu()) return;

			const value = interaction.values[0] ?? "";
			const days = value === "never" ? null : expiryOf(Number(value));
			if (value !== "never" && days === null) throw new UserFacingError(STALE);

			const saved = await writeWarnLadder(guild.id, steps, interaction.user.id, days);
			await interaction.update(warnLadderPanel(saved, interaction.user.id, `${expiryLabel(days)}.`));
			return;
		}

		if (action === "set") {
			if (!interaction.isStringSelectMenu()) return;

			const index = Number(args[0]);
			const step = stepFromValue(interaction.values[0] ?? "");
			if (step === null || !Number.isInteger(index) || index < 0 || index >= steps.length) {
				throw new UserFacingError(STALE);
			}

			next = steps.map((current, at) => (at === index ? step : current));
			note = `A advertência ${String(index + 1)} agora significa: ${stepLabel(step)}.`;
		} else if (action === "add") {
			if (steps.length >= WARN_LIMITS.maxSteps) {
				throw new UserFacingError(`Um servidor pode definir até ${String(WARN_LIMITS.maxSteps)} passos.`);
			}

			next = [...steps, { action: "warn" }];
			note = `Advertência ${String(next.length)} adicionada. Escolha o que ela faz no menu dela.`;
		} else if (action === "pop") {
			if (steps.length === 0) throw new UserFacingError(STALE);

			next = steps.slice(0, -1);
			note = `Advertência ${String(steps.length)} removida.`;
		} else {
			return;
		}

		const saved = await writeWarnLadder(guild.id, next, interaction.user.id);
		await interaction.update(warnLadderPanel(saved, interaction.user.id, note));
	},
});
