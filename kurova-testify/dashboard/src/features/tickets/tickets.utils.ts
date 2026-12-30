import { type RoleSummary, type TicketSettings, type TicketType, ticketMissing, ticketTypeSlug } from "@testify/shared";
import { type TFunction } from "i18next";
import { problemText } from "@/lib/problemText";
import { textChanged } from "@/lib/sanitise";

export interface Draft {
	panelChannelId: string | null;
	categoryId: string | null;
	transcriptChannelId: string | null;
	staffRoleId: string | null;
	description: string;
	buttonLabel: string;
	types: TicketType[];
	ratingEnabled: boolean;
}

export function draftOf(settings: TicketSettings): Draft {
	return {
		panelChannelId: settings.panelChannelId,
		categoryId: settings.categoryId,
		transcriptChannelId: settings.transcriptChannelId,
		staffRoleId: settings.staffRoleId,
		description: settings.description,
		buttonLabel: settings.buttonLabel,
		types: settings.types.map((type) => ({ ...type, questions: type.questions.map((q) => ({ ...q })) })),
		ratingEnabled: settings.ratingEnabled,
	};
}

export function isDirty(draft: Draft, settings: TicketSettings): boolean {
	const saved = draftOf(settings);

	return (Object.keys(saved) as (keyof Draft)[]).some((field) =>
		field === "types"
			? JSON.stringify(draft.types) !== JSON.stringify(saved.types)
			: textChanged(String(draft[field]), String(saved[field])),
	);
}

export function draftProblems(draft: Draft, t: TFunction): string[] {
	return [
		...ticketMissing(draft).map((missing) => problemText(missing, t)),
		...(draft.description.trim() === "" ? [t("tickets.needsMessage")] : []),
		...(draft.buttonLabel.trim() === "" ? [t("tickets.needsLabel")] : []),
		...draft.types.flatMap((type) => [
			...(type.name.trim() === "" ? [t("tickets.typeNeedsName")] : []),
			...type.questions.filter((question) => question.label.trim() === "").map(() => t("tickets.questionNeedsLabel")),
		]),
	];
}

export function staffRoleWarning(roles: RoleSummary[], staffRoleId: string | null, t: TFunction): string | null {
	if (staffRoleId === null) return null;

	const role = roles.find((candidate) => candidate.id === staffRoleId);
	if (role === undefined) return t("tickets.roleGone");
	if (role.managed) return t("tickets.roleManaged", { role: role.name });

	return null;
}

export function ticketSummary(
	settings: Pick<TicketSettings, "enabled" | "posted" | "openTickets">,
	panelChannel: string,
	t: TFunction,
): string {
	if (!settings.enabled) return t("tickets.summaryOff");
	if (!settings.posted) return t("tickets.summaryNotPosted");
	return t("tickets.summaryOn", { count: settings.openTickets, channel: panelChannel });
}

/** Ids follow the name, so renaming a type renames its channel prefix too; duplicates get a suffix. */
export function withTypeIds(types: TicketType[]): TicketType[] {
	const seen = new Map<string, number>();
	return types.map((type) => {
		const base = ticketTypeSlug(type.name);
		const count = (seen.get(base) ?? 0) + 1;
		seen.set(base, count);
		return { ...type, id: count === 1 ? base : `${base}-${String(count)}` };
	});
}
