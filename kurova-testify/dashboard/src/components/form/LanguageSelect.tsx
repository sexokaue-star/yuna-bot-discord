import { useTranslation } from "react-i18next";
import { FlagIcon } from "@/components/brand/FlagIcon";
import { SELECT } from "@/components/form/fieldStyles";
import { DEFAULT_LOCALE, isLocale, type Locale, LOCALE_NAMES, LOCALES } from "@/i18n";
import { cn } from "@/lib/cn";

/** `onPick` replaces changing the language in place, for a page whose address names the language it is in. */
export function LanguageSelect({
	className,
	onPick,
}: {
	className?: string;
	onPick?: ((locale: Locale) => void) | undefined;
}): React.JSX.Element {
	const { t, i18n } = useTranslation();
	const active: Locale = isLocale(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LOCALE;
	const pick = onPick ?? ((locale: Locale) => void i18n.changeLanguage(locale));

	return (
		<label className={cn("relative inline-flex items-center", className)}>
			<span className="sr-only">{t("appearance.language")}</span>
			<span className="pointer-events-none absolute left-3 flex items-center">
				<FlagIcon locale={active} />
			</span>
			<select
				value={active}
				onChange={(event) => {
					if (isLocale(event.target.value)) pick(event.target.value);
				}}
				className={cn(SELECT, "min-h-10 w-auto py-0 pl-11")}
			>
				{LOCALES.map((locale) => (
					<option key={locale} value={locale} lang={locale}>
						{LOCALE_NAMES[locale]}
					</option>
				))}
			</select>
		</label>
	);
}
