import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlagIcon } from "@/components/brand/FlagIcon";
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
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const active: Locale = isLocale(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LOCALE;
	const pick = onPick ?? ((locale: Locale) => void i18n.changeLanguage(locale));
	useEffect(() => {
		if (!open) return;
		const close = (event: PointerEvent): void => {
			if (!root.current?.contains(event.target as Node)) setOpen(false);
		};
		const escape = (event: KeyboardEvent): void => {
			if (event.key === "Escape") setOpen(false);
		};
		document.addEventListener("pointerdown", close);
		document.addEventListener("keydown", escape);
		return () => {
			document.removeEventListener("pointerdown", close);
			document.removeEventListener("keydown", escape);
		};
	}, [open]);
	return (
		<div ref={root} className={cn("relative inline-flex", className)}>
			<button
				type="button"
				aria-haspopup="listbox"
				aria-expanded={open}
				aria-label={t("appearance.language")}
				onClick={() => setOpen((v) => !v)}
				className="bg-card border-input hover:border-primary/70 rounded-field flex min-h-10 cursor-pointer items-center gap-2 border px-3 py-2 text-sm transition duration-200 hover:shadow-lg focus-visible:outline-ring focus-visible:outline-2 motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-95"
			>
				<FlagIcon locale={active} />
				<span lang={active}>{LOCALE_NAMES[active]}</span>
				<ChevronDown size={15} aria-hidden="true" className={cn("transition duration-200", open && "rotate-180")} />
			</button>
			{open && (
				<ul
					role="listbox"
					aria-label={t("appearance.language")}
					className="bg-card border-border rounded-card absolute top-full right-0 z-50 mt-2 grid max-h-[calc(100dvh-6rem)] min-w-52 gap-1 overflow-y-auto border p-1.5 shadow-xl"
				>
					{LOCALES.map((locale) => (
						<li key={locale}>
							<button
								type="button"
								role="option"
								aria-selected={active === locale}
								onClick={() => {
									pick(locale);
									setOpen(false);
								}}
								className={cn(
									"rounded-chip flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left text-sm transition duration-200 hover:shadow-md focus-visible:outline-ring focus-visible:outline-2 motion-safe:hover:-translate-y-px motion-safe:active:scale-[0.98]",
									active === locale
										? "bg-primary/10 text-foreground shadow-md"
										: "text-muted-foreground hover:bg-muted hover:text-foreground",
								)}
							>
								<FlagIcon locale={locale} />
								<span lang={locale} className="flex-1">
									{LOCALE_NAMES[locale]}
								</span>
								{active === locale && <Check size={15} aria-hidden="true" />}
							</button>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
