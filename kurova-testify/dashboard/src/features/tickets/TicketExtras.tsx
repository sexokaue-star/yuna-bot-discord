import { TICKET_LIMITS, type ChannelSummary, type RoleSummary, type TicketType } from "@testify/shared";
import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ChannelKindPicker, Field, FIELD, SELECT, SettingRows, Toggle } from "@/components/form";
import { Button } from "@/components/primitives";
import { useTicketStats } from "@/features/tickets/useTickets";
import { cn } from "@/lib/cn";

export function TicketTypesEditor({
	types,
	ratingEnabled,
	channels,
	roles,
	onTypes,
	onRating,
}: {
	types: TicketType[];
	ratingEnabled: boolean;
	channels: ChannelSummary[];
	roles: RoleSummary[];
	onTypes: (types: TicketType[]) => void;
	onRating: (enabled: boolean) => void;
}): React.JSX.Element {
	const { t } = useTranslation();

	const patch = (index: number, change: Partial<TicketType>): void => {
		onTypes(types.map((type, at) => (at === index ? { ...type, ...change } : type)));
	};

	return (
		<SettingRows title={t("tickets.typesTitle")} description={t("tickets.typesBody")}>
			{types.map((type, index) => (
				<div key={index} className="border-border space-y-3 rounded-lg border p-3">
					<div className="flex flex-wrap items-end gap-3">
						<Field label={t("tickets.typeEmoji")} htmlFor={`ticket-type-emoji-${String(index)}`}>
							<input
								id={`ticket-type-emoji-${String(index)}`}
								className={cn(FIELD, "w-20")}
								value={type.emoji}
								maxLength={TICKET_LIMITS.maxEmoji}
								placeholder="🎫"
								onChange={(event) => {
									patch(index, { emoji: event.target.value });
								}}
							/>
						</Field>
						<Field label={t("tickets.typeName")} htmlFor={`ticket-type-name-${String(index)}`}>
							<input
								id={`ticket-type-name-${String(index)}`}
								className={cn(FIELD, "max-w-64")}
								value={type.name}
								maxLength={TICKET_LIMITS.maxTypeName}
								placeholder={t("tickets.typeNamePlaceholder")}
								onChange={(event) => {
									patch(index, { name: event.target.value });
								}}
							/>
						</Field>
						<Field label={t("tickets.typeDescription")} htmlFor={`ticket-type-desc-${String(index)}`}>
							<input
								id={`ticket-type-desc-${String(index)}`}
								className={cn(FIELD, "max-w-80")}
								value={type.description}
								maxLength={TICKET_LIMITS.maxTypeDescription}
								onChange={(event) => {
									patch(index, { description: event.target.value });
								}}
							/>
						</Field>
						<Button
							variant="ghost"
							onClick={() => {
								onTypes(types.filter((_, at) => at !== index));
							}}
						>
							<Trash2 size={16} aria-hidden="true" /> {t("tickets.removeType")}
						</Button>
					</div>

					<div className="flex flex-wrap gap-3">
						<ChannelKindPicker
							kind="category"
							label={t("tickets.typeCategory")}
							hint={t("tickets.typeCategoryHint")}
							noneLabel={t("tickets.typeDefault")}
							channels={channels}
							value={type.categoryId}
							onChange={(id) => {
								patch(index, { categoryId: id });
							}}
						/>
						<Field label={t("tickets.typeStaffRole")} htmlFor={`ticket-type-role-${String(index)}`}>
							<select
								id={`ticket-type-role-${String(index)}`}
								className={SELECT}
								value={type.staffRoleId ?? ""}
								onChange={(event) => {
									patch(index, { staffRoleId: event.target.value === "" ? null : event.target.value });
								}}
							>
								<option value="">{t("tickets.typeDefault")}</option>
								{roles.map((role) => (
									<option key={role.id} value={role.id}>
										{role.name}
									</option>
								))}
							</select>
						</Field>
					</div>

					<div className="space-y-2">
						<p className="text-sm font-medium">{t("tickets.questionsTitle")}</p>
						{type.questions.map((question, at) => (
							<div key={at} className="flex flex-wrap items-center gap-3">
								<input
									aria-label={t("tickets.questionLabel")}
									className={cn(FIELD, "max-w-96 flex-1")}
									value={question.label}
									maxLength={TICKET_LIMITS.maxQuestion}
									placeholder={t("tickets.questionPlaceholder")}
									onChange={(event) => {
										patch(index, {
											questions: type.questions.map((entry, q) =>
												q === at ? { ...entry, label: event.target.value } : entry,
											),
										});
									}}
								/>
								<Toggle
									label={t("tickets.questionRequired")}
									checked={question.required}
									onChange={(required) => {
										patch(index, {
											questions: type.questions.map((entry, q) => (q === at ? { ...entry, required } : entry)),
										});
									}}
								/>
								<Toggle
									label={t("tickets.questionLong")}
									checked={question.paragraph}
									onChange={(paragraph) => {
										patch(index, {
											questions: type.questions.map((entry, q) => (q === at ? { ...entry, paragraph } : entry)),
										});
									}}
								/>
								<Button
									variant="ghost"
									onClick={() => {
										patch(index, { questions: type.questions.filter((_, q) => q !== at) });
									}}
								>
									<Trash2 size={16} aria-hidden="true" />
								</Button>
							</div>
						))}
						{type.questions.length < TICKET_LIMITS.maxQuestions && (
							<Button
								variant="secondary"
								onClick={() => {
									patch(index, {
										questions: [...type.questions, { label: "", required: true, paragraph: false }],
									});
								}}
							>
								<Plus size={16} aria-hidden="true" /> {t("tickets.addQuestion")}
							</Button>
						)}
					</div>
				</div>
			))}

			{types.length < TICKET_LIMITS.maxTypes && (
				<Button
					variant="secondary"
					onClick={() => {
						onTypes([
							...types,
							{
								id: "ticket",
								name: "",
								emoji: "",
								description: "",
								categoryId: null,
								staffRoleId: null,
								questions: [],
							},
						]);
					}}
				>
					<Plus size={16} aria-hidden="true" /> {t("tickets.addType")}
				</Button>
			)}

			<Toggle
				label={t("tickets.ratingTitle")}
				hint={t("tickets.ratingBody")}
				checked={ratingEnabled}
				onChange={onRating}
			/>
		</SettingRows>
	);
}

export function TicketStatsCard({ guildId }: { guildId: string }): React.JSX.Element | null {
	const { t } = useTranslation();
	const stats = useTicketStats(guildId);
	if (stats.data === undefined) return null;
	const data = stats.data;

	const figure = (label: string, value: string): React.JSX.Element => (
		<div key={label} className="min-w-28">
			<p className="text-2xl font-semibold">{value}</p>
			<p className="text-muted-foreground text-xs">{label}</p>
		</div>
	);

	return (
		<SettingRows title={t("tickets.statsTitle")} description={t("tickets.statsBody")}>
			<div className="flex flex-wrap gap-6">
				{figure(t("tickets.statsOpen"), String(data.open))}
				{figure(t("tickets.statsClosed"), String(data.closedTotal))}
				{figure(t("tickets.statsClosed7d"), String(data.closed7d))}
				{figure(t("tickets.statsClosed30d"), String(data.closed30d))}
				{figure(
					t("tickets.statsRating"),
					data.ratingAverage === null ? "—" : `${data.ratingAverage.toFixed(2)} (${String(data.ratingCount)})`,
				)}
				{figure(
					t("tickets.statsResolution"),
					data.averageResolutionMinutes === null
						? "—"
						: t("tickets.statsMinutes", { count: Math.round(data.averageResolutionMinutes) }),
				)}
			</div>

			{data.ratingCount > 0 && (
				<p className="text-sm">
					{data.ratingDistribution.map((count, index) => `${String(index + 1)}★ ${String(count)}`).join(" · ")}
				</p>
			)}

			{data.byType.length > 0 && (
				<div>
					<p className="mb-1 text-sm font-medium">{t("tickets.statsByType")}</p>
					<ul className="text-sm">
						{data.byType.map((row) => (
							<li key={row.typeId || row.typeName}>
								{row.typeName}: {row.closed}
								{row.ratingAverage === null ? "" : ` · ${row.ratingAverage.toFixed(2)}★`}
							</li>
						))}
					</ul>
				</div>
			)}

			{data.byStaff.length > 0 && (
				<div>
					<p className="mb-1 text-sm font-medium">{t("tickets.statsByStaff")}</p>
					<ul className="text-sm">
						{data.byStaff.map((row) => (
							<li key={row.userId}>
								{row.name}: {t("tickets.statsStaffLine", { claimed: row.claimed, closed: row.closed })}
								{row.ratingAverage === null ? "" : ` · ${row.ratingAverage.toFixed(2)}★`}
							</li>
						))}
					</ul>
				</div>
			)}
		</SettingRows>
	);
}
