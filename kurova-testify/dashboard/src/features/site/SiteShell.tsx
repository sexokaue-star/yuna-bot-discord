import { Palette } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { SkipLink } from "@/app/layout/SkipLink";
import { BotMark } from "@/components/brand/BotMark";
import { LanguageSelect } from "@/components/form/LanguageSelect";
import { Skeleton, Tooltip } from "@/components/primitives";
import { INLINE_TARGET } from "@/components/primitives/targetStyles";
import { useBotLook } from "@/features/auth/useBot";
import { useMe } from "@/features/auth/useMe";
import { useGoToLanguageHome } from "@/features/site/useLanguageHome";
import { useSite } from "@/features/site/useSite";
import { DEFAULT_LOCALE, homePath, isLocale, languageOfAddress } from "@/i18n";
import { cn } from "@/lib/cn";

const NAV_LINK = cn(
	INLINE_TARGET,
	"rounded-chip link-line hover-slide px-1.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 sm:px-2",
	"focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
);

export function SiteShell({ column = false }: { column?: boolean }): React.JSX.Element {
	const { t, i18n } = useTranslation();
	const look = useBotLook();
	const site = useSite();
	// Started beside the site read, not after it, so the account button waits on the slower of the two, not both.
	const me = useMe();
	const name = look.name;
	const { pathname } = useLocation();
	const goToLanguageHome = useGoToLanguageHome();
	const atHome = pathname === "/" || languageOfAddress(pathname) !== null;
	const [scrolled, setScrolled] = useState(false);
	useEffect(() => {
		const onScroll = (): void => {
			setScrolled(window.scrollY > 24);
		};
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => {
			window.removeEventListener("scroll", onScroll);
		};
	}, []);
	useEffect(() => {
		const onVisibility = (): void => {
			document.documentElement.dataset.pageHidden = String(document.hidden);
		};
		onVisibility();
		document.addEventListener("visibilitychange", onVisibility);
		return () => {
			document.removeEventListener("visibilitychange", onVisibility);
			delete document.documentElement.dataset.pageHidden;
		};
	}, []);

	return (
		<div className="relative flex min-h-dvh flex-col">
			<div aria-hidden="true" className="ambient">
				<div className="ambient-grid" />
				<AmbientParticles />
				<div className="ambient-scan" />
			</div>
			<div aria-hidden="true" className="scroll-progress" />
			<SkipLink to="main" />
			<header
				data-scrolled={scrolled}
				className="site-header rise relative z-[60] mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4 sm:px-6"
				style={{ "--rise-distance": "-8px", "--rise-duration": "500ms" } as React.CSSProperties}
			>
				<Link
					to={homePath(isLocale(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LOCALE)}
					aria-label={t("site.home")}
					className={cn(INLINE_TARGET, "font-display mr-auto min-w-0 gap-2 text-lg font-bold tracking-tight")}
				>
					<BotMark src={look.avatarUrl} name={name} size={28} className="rounded-field logo-spin shrink-0" />
					<span className="truncate">{name}</span>
				</Link>

				{/* Under the name and the sign-in until there is room, so neither is pushed off the screen. */}
				<div className="order-last flex w-full items-center gap-2 md:order-none md:w-auto md:gap-6">
					<nav
						aria-label={t("site.nav")}
						className="mr-auto -ml-1.5 flex min-w-0 flex-wrap gap-1 sm:-ml-2 sm:gap-2 md:ml-0"
					>
						<SiteLink to="/docs">{t("site.docs")}</SiteLink>
						<SiteLink to="/status">{t("nav.status")}</SiteLink>
					</nav>
					<div className="flex items-center gap-2">
						{/* A narrow phone has room for one control, and Appearance holds the language too. */}
						<LanguageSelect className="hidden sm:inline-flex" onPick={atHome ? goToLanguageHome : undefined} />
						<AppearanceLink />
					</div>
				</div>

				{site.isPending ? (
					<Skeleton className="h-10 w-32" label={t("common.loading")} />
				) : (
					site.data?.dashboard === true && (
						<AccountLink pending={me.isPending} signedIn={me.data !== null && me.data !== undefined} />
					)
				)}
			</header>

			<main
				key={pathname}
				id="main"
				tabIndex={-1}
				className={cn(
					// A page still loading fills the screen, so the footer is not drawn and then pushed away.
					"page-enter flex-1 outline-none has-[.skeleton-sheen]:min-h-dvh",
					column && "mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-6 sm:px-6",
				)}
			>
				<Outlet />
			</main>

			<SiteFooter version={site.data?.version} />
		</div>
	);
}

/** Silver dust motes rising behind every public page; fixed spots, staggered clocks. */
function AmbientParticles(): React.JSX.Element {
	const motes = [
		{ left: "6%", size: 3, duration: "19s", delay: "-4s", sway: "34px", alpha: 0.4 },
		{ left: "13%", size: 2, duration: "26s", delay: "-15s", sway: "-26px", alpha: 0.3 },
		{ left: "21%", size: 4, duration: "22s", delay: "-9s", sway: "20px", alpha: 0.26 },
		{ left: "30%", size: 2, duration: "17s", delay: "-2s", sway: "-38px", alpha: 0.45 },
		{ left: "38%", size: 3, duration: "29s", delay: "-20s", sway: "28px", alpha: 0.3 },
		{ left: "46%", size: 2, duration: "21s", delay: "-12s", sway: "-18px", alpha: 0.38 },
		{ left: "54%", size: 4, duration: "25s", delay: "-6s", sway: "40px", alpha: 0.22 },
		{ left: "62%", size: 2, duration: "18s", delay: "-16s", sway: "-30px", alpha: 0.42 },
		{ left: "70%", size: 3, duration: "27s", delay: "-11s", sway: "24px", alpha: 0.3 },
		{ left: "78%", size: 2, duration: "20s", delay: "-7s", sway: "-22px", alpha: 0.4 },
		{ left: "85%", size: 3, duration: "24s", delay: "-18s", sway: "32px", alpha: 0.28 },
		{ left: "92%", size: 2, duration: "16s", delay: "-3s", sway: "-28px", alpha: 0.46 },
		{ left: "97%", size: 3, duration: "28s", delay: "-22s", sway: "18px", alpha: 0.3 },
	];
	return (
		<div className="ambient-particles">
			{motes.map((mote) => (
				<span
					key={mote.left}
					style={
						{
							left: mote.left,
							width: mote.size,
							height: mote.size,
							animationDuration: mote.duration,
							animationDelay: mote.delay,
							"--particle-sway": mote.sway,
							"--particle-alpha": mote.alpha,
						} as React.CSSProperties
					}
				/>
			))}
		</div>
	);
}

function SiteLink({ to, children }: { to: string; children: ReactNode }): React.JSX.Element {
	return (
		<NavLink
			to={to}
			className={({ isActive }) =>
				cn(NAV_LINK, isActive ? "text-foreground bg-muted" : "text-muted-foreground hover:text-foreground")
			}
		>
			{children}
		</NavLink>
	);
}

function AppearanceLink(): React.JSX.Element {
	const { t } = useTranslation();

	return (
		<Tooltip label={t("nav.appearanceHint")}>
			<NavLink
				to="/appearance"
				aria-label={t("nav.appearance")}
				className={({ isActive }) =>
					cn(
						"border-border rounded-field inline-flex size-10 shrink-0 items-center justify-center border transition-colors duration-150",
						"focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
						isActive ? "text-foreground bg-muted" : "bg-card text-muted-foreground hover:text-foreground",
					)
				}
			>
				<Palette size={17} aria-hidden="true" />
			</NavLink>
		</Tooltip>
	);
}

function AccountLink({ pending, signedIn }: { pending: boolean; signedIn: boolean }): React.JSX.Element {
	const { t } = useTranslation();

	if (pending) return <Skeleton className="h-10 w-32" label={t("common.loading")} />;

	return (
		<Link
			to={signedIn ? "/guilds" : "/sign-in"}
			className={cn(
				"bg-primary text-primary-foreground hover:bg-primary-hover rounded-card shine-btn inline-flex min-h-10 items-center px-4 text-sm font-medium",
				"focus-visible:outline-ring transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2",
			)}
		>
			{signedIn ? t("site.openDashboard") : t("site.signIn")}
		</Link>
	);
}

function SiteFooter({ version }: { version: string | undefined }): React.JSX.Element {
	const { t } = useTranslation();
	const quiet = cn(INLINE_TARGET, "link-line text-muted-foreground hover:text-foreground text-sm");

	return (
		<footer className="border-border footer-rise mt-16 border-t">
			<div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
				<div className="flex flex-wrap items-center gap-x-6 gap-y-2">
					<Link to="/docs" className={quiet}>
						{t("site.docs")}
					</Link>
					<Link to="/status" className={quiet}>
						{t("nav.status")}
					</Link>
					<Link to="/appearance" className={quiet}>
						{t("nav.appearance")}
					</Link>
					<Link to="/terms" className={quiet}>
						{t("site.terms")}
					</Link>
					<Link to="/privacy" className={quiet}>
						{t("site.privacy")}
					</Link>
				</div>
				{version !== undefined && (
					<span className="text-muted-foreground font-mono text-xs">{t("site.version", { version })}</span>
				)}
			</div>
		</footer>
	);
}
