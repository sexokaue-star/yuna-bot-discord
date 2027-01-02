import commandList from "@repo/docs/commands.md?raw";
import commandListPt from "@repo/docs/commands.pt.md?raw";
import { DEFAULT_PREFIX, inviteUrl } from "@testify/shared";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useMemo, useRef } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { Button, Card, CARD_HEADING, DividedList, SectionHeading, Skeleton } from "@/components/primitives";
import { INLINE_TARGET, PRIMARY_LINK } from "@/components/primitives/targetStyles";
import { featureLook } from "@/config/features";
import { useBot } from "@/features/auth/useBot";
import { useMe } from "@/features/auth/useMe";
import { commandTotal, withoutSwitchedOff } from "@/features/docs/commandList.utils";
import { Composer } from "@/features/site/components/Composer";
import { Reveal } from "@/features/site/components/Reveal";
import { LanguageLinks } from "@/features/site/components/LanguageLinks";
import { paletteFrom } from "@/features/site/composer.utils";
import {
	commandName,
	FEATURES,
	QUESTIONS,
	shownFeatures,
	START_EXAMPLES,
	START_EXAMPLES_PT,
} from "@/features/site/landing.content";
import { useFeaturesOff } from "@/features/site/useFeaturesOff";
import { useLanguageHome } from "@/features/site/useLanguageHome";
import { useSite } from "@/features/site/useSite";
import { usePageTitle } from "@/hooks/usePageTitle";
import { type Locale } from "@/i18n";
import { rememberedBotName } from "@/lib/brand";
import { cn } from "@/lib/cn";
import { hardRedirect } from "@/lib/redirect";

const SECONDARY = cn(
	"bg-muted text-foreground hover:bg-muted/70 border-border rounded-card inline-flex min-h-11 items-center",
	"justify-center gap-2 border px-4 py-2 text-sm font-medium transition-colors duration-150",
	"focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
);
const SECTION_TITLE = "font-display text-2xl leading-tight font-bold tracking-tight";
/** The chip the dashboard's Commands screen shows a command in, so a name reads the same on both. */
const COMMAND_CHIP = "bg-muted text-muted-foreground rounded-chip chip-lift px-2 py-0.5 font-mono text-xs";
/** A command named inside a sentence, as the docs set inline code. */
const INLINE_CODE = <code className="bg-muted rounded-chip px-1 py-0.5 font-mono text-[0.85em] whitespace-nowrap" />;
const TEXT_LINK = cn(INLINE_TARGET, "hover:text-accent group gap-2 text-sm font-medium");
const ARROW = "text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5";

/** `locale` is the language a language home's address names; the English home at `/` leaves it unset. */
export function LandingPage({ locale }: { locale?: Locale }): React.JSX.Element {
	const { t, i18n } = useTranslation();
	useLanguageHome(locale);
	usePageTitle(t("landing.pageTitle"));
	const site = useSite();
	const bot = useBot();
	const featuresOff = useFeaturesOff();
	const commands = useMemo(
		() => withoutSwitchedOff(i18n.resolvedLanguage === "pt" ? commandListPt : commandList, featuresOff),
		[featuresOff, i18n.resolvedLanguage],
	);
	const palette = useMemo(() => paletteFrom(commands), [commands]);
	const features = shownFeatures(FEATURES, featuresOff);
	const total = commandTotal(commands);
	const prefix = site.data?.defaultPrefix ?? DEFAULT_PREFIX;
	const dashboard = site.data?.dashboard === true;
	const name = bot.data?.name ?? rememberedBotName() ?? "";
	const invite = bot.data === undefined ? null : inviteUrl(bot.data.id);
	const state: unknown = useLocation().state;
	const erased = typeof state === "object" && state !== null && "erased" in state && state.erased === true;
	const shardsRef = useRef<HTMLDivElement | null>(null);
	const composerRef = useRef<HTMLDivElement | null>(null);
	const glowRef = useRef<HTMLDivElement | null>(null);
	const analyticsLeft = erased && "analyticsLeft" in state && state.analyticsLeft === true;

	return (
		<div className="mx-auto flex w-full max-w-6xl flex-col px-4 sm:px-6">
			<section
				onPointerMove={(event) => {
					if (event.pointerType !== "mouse") return;
					const box = event.currentTarget.getBoundingClientRect();
					const x = (event.clientX - box.left) / box.width - 0.5;
					const y = (event.clientY - box.top) / box.height - 0.5;
					if (glowRef.current !== null) {
						glowRef.current.style.opacity = "1";
						glowRef.current.style.transform = `translate(${String(event.clientX - box.left)}px, ${String(event.clientY - box.top)}px) translate(-50%, -50%)`;
					}
					if (shardsRef.current !== null)
						shardsRef.current.style.transform = `translate(${String(x * -22)}px, ${String(y * -16)}px)`;
					if (composerRef.current !== null)
						composerRef.current.style.transform = `perspective(1100px) rotateY(${String(x * 5)}deg) rotateX(${String(y * -5)}deg)`;
				}}
				onPointerLeave={() => {
					if (glowRef.current !== null) glowRef.current.style.opacity = "0";
					if (shardsRef.current !== null) shardsRef.current.style.transform = "";
					if (composerRef.current !== null) composerRef.current.style.transform = "";
				}}
				aria-labelledby="landing-title"
				className="relative grid items-center gap-6 py-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:py-20 [&>*]:min-w-0"
			>
				<div ref={shardsRef} aria-hidden="true" className="parallax pointer-events-none absolute inset-0">
					<HeroShards />
				</div>
				<div ref={glowRef} aria-hidden="true" className="hero-glow" />
				<div className="flex flex-col gap-6">
					{erased && (
						<p role="status" className="bg-card border-border rounded-card max-w-none border px-4 py-3 text-sm">
							{t(analyticsLeft ? "account.erasedAnalyticsLeft" : "account.erased")}
						</p>
					)}
					<div className="rise" style={{ "--rise-distance": "8px", "--rise-duration": "500ms" } as React.CSSProperties}>
						<SectionHeading>{t("landing.eyebrow")}</SectionHeading>
					</div>
					<h1
						id="landing-title"
						aria-label={t("landing.title")}
						className="font-display rise text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl"
						style={
							{ "--rise-delay": "70ms", "--rise-distance": "16px", "--rise-duration": "650ms" } as React.CSSProperties
						}
					>
						<span aria-hidden="true">
							{t("landing.title")
								.split(" ")
								.map((word, index) => (
									<span
										key={`${word}-${String(index)}`}
										className="word-rise"
										style={{ animationDelay: `${String(70 + index * 85)}ms` }}
									>
										{word}
										{index < t("landing.title").split(" ").length - 1 ? "\u00a0" : ""}
									</span>
								))}
						</span>
					</h1>
					<p
						className="text-muted-foreground rise max-w-xl text-lg text-pretty"
						style={{ "--rise-delay": "150ms", "--rise-distance": "10px" } as React.CSSProperties}
					>
						{t("landing.lede")}
					</p>

					<div className="rise" style={{ "--rise-delay": "220ms", "--rise-distance": "8px" } as React.CSSProperties}>
						{site.isPending || site.data?.dashboard === true ? (
							<SignedInAware invite={invite} name={name} />
						) : (
							<div className="flex flex-wrap gap-3">
								{invite !== null && (
									<a href={invite} className={PRIMARY_LINK}>
										{t("landing.invite")}
									</a>
								)}
								<Link to="/docs" className={SECONDARY}>
									{t("site.docs")}
								</Link>
							</div>
						)}
					</div>
				</div>

				<div
					ref={composerRef}
					className="rise tilt relative"
					style={
						{ "--rise-delay": "180ms", "--rise-distance": "20px", "--rise-duration": "700ms" } as React.CSSProperties
					}
				>
					<div aria-hidden="true" className="composer-orbit">
						<span />
						<span />
					</div>
					<Composer palette={palette} featuresOff={featuresOff} prefix={prefix} />
				</div>
			</section>

			<CommandMarquee palette={palette} />
			<section aria-labelledby="landing-features" className="flex flex-col gap-6 py-10">
				<Reveal>
					<h2 id="landing-features" className={`${SECTION_TITLE} title-line`}>
						{t("landing.featuresTitle")}
					</h2>
				</Reveal>
				<ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 [&>li]:min-w-0">
					{features.map((feature, index) => {
						const look = featureLook(feature.look);
						const Icon = look.icon;
						return (
							<Reveal as="li" key={feature.look} delayMs={[0, 60, 110, 150][index] ?? 150}>
								<Card className="spotlight flex h-full flex-col gap-3" onPointerMove={spotlight}>
									<span
										className="rounded-field bg-muted hover-pop float-icon flex size-10 items-center justify-center"
										style={{ animationDelay: `${String(index * -1.3)}s` }}
									>
										<Icon size={20} aria-hidden="true" className={look.tint} />
									</span>
									<h3 className={CARD_HEADING}>{t(feature.titleKey)}</h3>
									<p className="text-muted-foreground text-sm">{t(feature.bodyKey)}</p>
									<ul aria-label={t("landing.features.commandsLabel")} className="mt-auto flex flex-wrap gap-2 pt-1">
										{feature.commands.map((command) => (
											<li key={command} className={COMMAND_CHIP}>
												/{commandName(command, i18n.resolvedLanguage)}
											</li>
										))}
									</ul>
								</Card>
							</Reveal>
						);
					})}
				</ul>
				{total !== null && (
					<Link to="/docs/commands" className={cn(TEXT_LINK, "self-start")}>
						{t("landing.allCommands", { count: total })}
						<ArrowRight size={14} aria-hidden="true" className={ARROW} />
					</Link>
				)}
			</section>

			<GettingStarted invite={invite} dashboard={dashboard} prefix={prefix} />

			<Questions dashboard={dashboard} />

			<LanguageLinks />
		</div>
	);
}

function spotlight(event: React.PointerEvent<HTMLDivElement>): void {
	const box = event.currentTarget.getBoundingClientRect();
	event.currentTarget.style.setProperty("--spot-x", `${String(((event.clientX - box.left) / box.width) * 100)}%`);
	event.currentTarget.style.setProperty("--spot-y", `${String(((event.clientY - box.top) / box.height) * 100)}%`);
}

/** Every command name drifting past in two counter-flowing rows, doubled so the loop never shows a seam. */
function CommandMarquee({ palette }: { palette: readonly { name: string }[] }): React.JSX.Element | null {
	if (palette.length === 0) return null;
	const rows = [palette.slice(0, 28), palette.slice(28, 56).length > 0 ? palette.slice(28, 56) : palette.slice(0, 28)];
	return (
		<div aria-hidden="true" className="marquee border-border/60 flex flex-col gap-2 border-y py-3">
			{rows.map((names, row) => (
				<div key={row} className="marquee-track" data-reverse={row === 1 ? "true" : undefined}>
					{[...names, ...names].map((command, index) => (
						<span
							key={`${command.name}-${String(index)}`}
							className="marquee-chip bg-muted text-muted-foreground border-border rounded-chip border px-2.5 py-1 font-mono text-xs whitespace-nowrap"
						>
							/{command.name}
						</span>
					))}
				</div>
			))}
		</div>
	);
}

/** Silver shards behind the hero, drifting at different speeds so they never move as one. */
function HeroShards(): React.JSX.Element {
	const shards = [
		{ left: "4%", top: "6%", size: 54, turn: "-18deg", duration: "9s" },
		{ left: "42%", top: "2%", size: 30, turn: "24deg", duration: "7s" },
		{ left: "88%", top: "12%", size: 72, turn: "12deg", duration: "11s" },
		{ left: "70%", top: "78%", size: 40, turn: "-30deg", duration: "8s" },
		{ left: "12%", top: "84%", size: 26, turn: "40deg", duration: "6.5s" },
		{ left: "96%", top: "62%", size: 24, turn: "-8deg", duration: "7.5s" },
	];
	return (
		<div aria-hidden="true" className="pointer-events-none absolute inset-0">
			{shards.map((shard) => (
				<span
					key={shard.left + shard.top}
					className="tri"
					style={
						{
							left: shard.left,
							top: shard.top,
							width: shard.size,
							height: shard.size,
							"--tri-turn": shard.turn,
							"--tri-duration": shard.duration,
						} as React.CSSProperties
					}
				/>
			))}
		</div>
	);
}

/** A real sequence, so the steps are numbered: add the bot, set up what a server wants, and members use it. */
function GettingStarted({
	invite,
	dashboard,
	prefix,
}: {
	invite: string | null;
	dashboard: boolean;
	prefix: string;
}): React.JSX.Element {
	const { t, i18n } = useTranslation();
	const examples = i18n.resolvedLanguage === "pt" ? START_EXAMPLES_PT : START_EXAMPLES;
	const steps = [
		{ title: t("landing.start.addTitle"), body: t("landing.start.addBody") },
		{
			title: t("landing.start.setupTitle"),
			body: (
				<Trans
					i18nKey={dashboard ? "landing.start.setupBody" : "landing.start.setupBodyNoDashboard"}
					values={{ example: examples.setup }}
					components={{ code: INLINE_CODE }}
				/>
			),
		},
		{
			title: t("landing.start.useTitle"),
			body: (
				<Trans
					i18nKey="landing.start.useBody"
					values={{ command: examples.member, prefix }}
					components={{ code: INLINE_CODE }}
				/>
			),
		},
	];

	return (
		<section aria-labelledby="landing-start" className="flex flex-col gap-6 py-10">
			<Reveal>
				<h2 id="landing-start" className={`${SECTION_TITLE} title-line`}>
					{t("landing.start.title")}
				</h2>
			</Reveal>
			<ol className="steps-line grid gap-4 md:grid-cols-3 [&>li]:min-w-0">
				{steps.map((step, index) => (
					<Reveal as="li" key={step.title} delayMs={[0, 70, 130][index] ?? 130}>
						<Card className="spotlight flex h-full flex-col gap-2" onPointerMove={spotlight}>
							<span
								aria-hidden="true"
								className="step-num text-muted-foreground font-mono text-xs tabular-nums"
								style={{ animationDelay: `${String(index * 140)}ms` }}
							>
								{index + 1}
							</span>
							<h3 className={CARD_HEADING}>{step.title}</h3>
							<p className="text-muted-foreground text-sm">{step.body}</p>
							{index === 0 && invite !== null && (
								<a href={invite} className={cn(TEXT_LINK, "mt-auto self-start pt-1")}>
									{t("landing.invite")}
									<ArrowRight size={14} aria-hidden="true" className={ARROW} />
								</a>
							)}
						</Card>
					</Reveal>
				))}
			</ol>
		</section>
	);
}

function Questions({ dashboard }: { dashboard: boolean }): React.JSX.Element {
	const { t } = useTranslation();
	const questions = QUESTIONS.filter((question) => dashboard || !("dashboard" in question));

	return (
		<section aria-labelledby="landing-questions" className="flex flex-col gap-6 py-10">
			<Reveal>
				<h2 id="landing-questions" className={`${SECTION_TITLE} title-line`}>
					{t("landing.faq.title")}
				</h2>
			</Reveal>
			<Reveal delayMs={60}>
				<DividedList className="bg-card">
					{questions.map((question) => (
						<li key={question.questionKey}>
							<details className="group">
								<summary
									className={cn(
										"flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 marker:content-none",
										"hover:bg-muted/60 rounded-field font-medium transition-colors duration-150",
										"focus-visible:outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2",
									)}
								>
									{t(question.questionKey)}
									<ChevronDown
										size={16}
										aria-hidden="true"
										className="text-muted-foreground shrink-0 transition-transform duration-200 [transition-timing-function:var(--ease-out-strong)] group-open:rotate-180"
									/>
								</summary>
								<p className="text-muted-foreground max-w-3xl px-4 pb-4 text-sm">
									<Trans
										i18nKey={question.answerKey}
										components={{
											privacy: <Link to="/privacy" className="hover:text-foreground underline" />,
										}}
									/>
								</p>
							</details>
						</li>
					))}
				</DividedList>
			</Reveal>
			<Link to="/docs/faq" className={cn(TEXT_LINK, "self-start")}>
				{t("landing.faq.more")}
				<ArrowRight size={14} aria-hidden="true" className={ARROW} />
			</Link>
		</section>
	);
}

function SignedInAware({ invite, name }: { invite: string | null; name: string }): React.JSX.Element {
	const { t } = useTranslation();
	const me = useMe();
	const signedIn = me.data !== null && me.data !== undefined;

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-wrap gap-3">
				{/* Until the session answers neither button is right, so the place is held rather than guessed. */}
				{me.isPending ? (
					<Skeleton className="h-11 w-48" label={t("common.loading")} />
				) : signedIn ? (
					<Link to="/guilds" className={PRIMARY_LINK}>
						{t("site.openDashboard")}
					</Link>
				) : (
					<Button
						onClick={() => {
							hardRedirect(`/api/auth/login?returnTo=${encodeURIComponent("/guilds")}`);
						}}
					>
						{t("auth.signInWith")}
					</Button>
				)}
				{invite !== null && (
					<a href={invite} className={SECONDARY}>
						{t("landing.invite")}
					</a>
				)}
			</div>
			{!signedIn && (
				<p className={cn("text-muted-foreground text-xs", me.isPending && "invisible")}>
					<Trans
						i18nKey="auth.agree"
						values={{ name }}
						components={{
							terms: <Link to="/terms" className="hover:text-foreground underline" />,
							privacy: <Link to="/privacy" className="hover:text-foreground underline" />,
						}}
					/>
				</p>
			)}
		</div>
	);
}
