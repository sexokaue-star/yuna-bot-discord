import { MINUTE_MS } from "@config/constants";
import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { modalForm, requireManageServer } from "@lib/discord";
import {
	applyTreasure,
	readTreasure,
	resetTreasure,
	TREASURE_PANEL_ID,
	treasurePanel,
	treasureResetPanel,
} from "@lib/economy";
import { parseRange, parseWholeNumber, recordsSettings } from "@lib/settings";
import { TREASURE_LIMITS, type TreasurePatch, type TreasureSettings } from "@testify/shared";

interface Form {
	title: string;
	fields: (current: TreasureSettings) => { id: string; label: string; value: string }[];
	read: (typed: (id: string) => string) => TreasurePatch;
}

function rangeForm(options: {
	title: string;
	labels: Parameters<typeof parseRange>[1];
	limits: { min: number; max: number };
	held: (current: TreasureSettings) => { min: number; max: number };
	patch: (min: number, max: number) => TreasurePatch;
}): Form {
	const { labels, limits } = options;

	return {
		title: options.title,
		fields: (current) => [
			{ id: "min", label: labels.min, value: String(options.held(current).min) },
			{ id: "max", label: labels.max, value: String(options.held(current).max) },
		],
		read: (typed) => {
			const range = parseRange({ min: typed("min"), max: typed("max") }, labels, limits);
			if (!range.ok) throw new UserFacingError(range.problems.join("\n"));
			return options.patch(range.min, range.max);
		},
	};
}

const FORMS: Record<string, Form | undefined> = {
	messages: rangeForm({
		title: "Mensagens entre quedas",
		labels: {
			min: "Mínimo de mensagens",
			max: "Máximo de mensagens",
			order: "O mínimo não pode ser maior que o máximo.",
		},
		limits: { min: TREASURE_LIMITS.minMessages, max: TREASURE_LIMITS.maxMessages },
		held: (current) => ({ min: current.minMessages, max: current.maxMessages }),
		patch: (minMessages, maxMessages) => ({ minMessages, maxMessages }),
	}),
	amount: rangeForm({
		title: "Tamanho da queda",
		labels: { min: "Menor queda", max: "Maior queda", order: "O menor não pode ser maior que o maior." },
		limits: { min: TREASURE_LIMITS.minAmount, max: TREASURE_LIMITS.maxAmount },
		held: (current) => ({ min: current.minAmount, max: current.maxAmount }),
		patch: (minAmount, maxAmount) => ({ minAmount, maxAmount }),
	}),
	cooldown: {
		title: "Tempo de espera",
		fields: (current) => [
			{ id: "minutes", label: "Minutos entre quedas", value: String(Math.round(current.cooldownMs / MINUTE_MS)) },
		],
		read: (typed) => {
			const limits = { min: TREASURE_LIMITS.minCooldownMinutes, max: TREASURE_LIMITS.maxCooldownMinutes };
			const minutes = parseWholeNumber(typed("minutes"), "Minutos", limits);
			if (!minutes.ok) throw new UserFacingError(minutes.reason);
			return { cooldownMs: minutes.value * MINUTE_MS };
		},
	},
};

export default recordsSettings(
	["treasure.update"],
	defineButton({
		id: TREASURE_PANEL_ID,
		ownerOnly: true,

		async run(interaction, context) {
			if (interaction.guild === null) return;
			const guildId = interaction.guild.id;
			const userId = interaction.user.id;

			requireManageServer(interaction, "alterar as quedas de tesouro");

			const save = async (patch: TreasurePatch): Promise<TreasureSettings> => {
				const result = await applyTreasure(guildId, patch, userId);
				if ("problem" in result) throw new UserFacingError(result.problem);
				return result.settings;
			};
			const [verb = "", name = ""] = context.action.split("-");
			const form = FORMS[name];

			if (interaction.isModalSubmit()) {
				if (verb !== "save" || form === undefined || !interaction.isFromMessage()) return;
				const settings = await save(form.read((id) => interaction.fields.getTextInputValue(id)));
				await interaction.update(treasurePanel(settings, userId));
				return;
			}
			if (!interaction.isButton()) return;

			if (verb === "edit" && form !== undefined) {
				await interaction.showModal(
					modalForm({
						id: TREASURE_PANEL_ID,
						action: `save-${name}`,
						args: [userId],
						title: form.title,
						fields: form.fields(await readTreasure(guildId)),
					}),
				);
				return;
			}

			switch (context.action) {
				case "toggle": {
					const { enabled } = await readTreasure(guildId);
					await interaction.update(treasurePanel(await save({ enabled: !enabled }), userId));
					return;
				}
				case "reset":
					await interaction.update(treasureResetPanel(userId));
					return;
				case "reset-yes":
					await interaction.update(treasurePanel(await resetTreasure(guildId, userId), userId));
					return;
				case "reset-no":
					await interaction.update(treasurePanel(await readTreasure(guildId), userId));
					return;
				default:
					return;
			}
		},
	}),
);
