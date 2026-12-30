import { useEffect, useMemo, useState, type CSSProperties } from "react";

/** The season runs from the day after Christmas to Epiphany, so the site celebrates without anyone flipping a switch. */
export function isNewYearSeason(now: Date): boolean {
	const month = now.getMonth();
	const day = now.getDate();
	return (month === 11 && day >= 26) || (month === 0 && day <= 6);
}

export function nextNewYear(now: Date): Date {
	return new Date(now.getFullYear() + (now.getMonth() === 0 ? 0 : 1), 0, 1);
}

function pad(value: number): string {
	return String(value).padStart(2, "0");
}

export function countdownLabel(now: Date): string {
	const target = nextNewYear(now).getTime();
	const left = Math.max(0, target - now.getTime());
	if (left === 0) return String(now.getFullYear());
	const seconds = Math.floor(left / 1000);
	const days = Math.floor(seconds / 86400);
	const hours = Math.floor((seconds % 86400) / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const rest = seconds % 60;
	return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(rest)}`;
}

const BURSTS = [
	{ left: "12%", top: "18%", delay: "0s", hue: "#f5f5f5" },
	{ left: "82%", top: "14%", delay: "1.4s", hue: "#fbbf24" },
	{ left: "55%", top: "10%", delay: "2.8s", hue: "#d4d4d4" },
	{ left: "30%", top: "26%", delay: "4.2s", hue: "#fbbf24" },
	{ left: "70%", top: "30%", delay: "5.6s", hue: "#ffffff" },
] as const;

const SPARKS_PER_BURST = 14;

export function NewYearFx(): React.JSX.Element | null {
	const [now, setNow] = useState(() => new Date());

	useEffect(() => {
		const timer = setInterval(() => setNow(new Date()), 1000);
		return () => clearInterval(timer);
	}, []);

	const sparks = useMemo(
		() =>
			BURSTS.flatMap((burst, burstIndex) =>
				Array.from({ length: SPARKS_PER_BURST }, (_, sparkIndex) => {
					const angle = (sparkIndex / SPARKS_PER_BURST) * Math.PI * 2;
					const distance = 54 + ((burstIndex * 17 + sparkIndex * 29) % 46);
					return {
						key: `${burstIndex}-${sparkIndex}`,
						style: {
							left: burst.left,
							top: burst.top,
							backgroundColor: burst.hue,
							color: burst.hue,
							animationDelay: burst.delay,
							"--ny-x": `${Math.round(Math.cos(angle) * distance)}px`,
							"--ny-y": `${Math.round(Math.sin(angle) * distance)}px`,
						} as CSSProperties,
					};
				}),
			),
		[],
	);

	if (!isNewYearSeason(now)) return null;

	const year = nextNewYear(now).getFullYear();

	return (
		<>
			<div aria-hidden="true" className="new-year-fireworks">
				{sparks.map((spark) => (
					<span key={spark.key} className="ny-spark" style={spark.style} />
				))}
			</div>
			<div className="new-year-banner mx-auto mt-2 flex w-full max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2 text-center sm:px-6">
				<span className="ny-shine font-display text-lg font-bold tracking-wide">✦ {year} ✦</span>
				<span className="text-muted-foreground font-mono text-sm tabular-nums">{countdownLabel(now)}</span>
			</div>
		</>
	);
}
