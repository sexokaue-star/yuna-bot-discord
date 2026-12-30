import { useEffect, useRef, useState } from "react";

/** The season runs from the day after Christmas to Epiphany, so the site celebrates without anyone flipping a switch. */
export function isNewYearSeason(now: Date): boolean {
	const month = now.getMonth();
	const day = now.getDate();
	return (month === 11 && day >= 26) || (month === 0 && day <= 6);
}

/** The big celebration only starts at local midnight on 1 January, never during the December countdown. */
export function isNewYearCelebration(now: Date): boolean {
	return now.getMonth() === 0 && now.getDate() >= 1;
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

/** Colourful fireworks bursting behind the page; the page background itself stays untouched. */
const PALETTE = ["#facc15", "#fb7185", "#38bdf8", "#a78bfa", "#4ade80"] as const;

function pickColour(): string {
	return PALETTE[Math.floor(Math.random() * PALETTE.length)] ?? "#facc15";
}

interface Rocket {
	x: number;
	y: number;
	vy: number;
	target: number;
	colour: string;
}

interface Particle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	life: number;
	colour: string;
	size: number;
}

function Fireworks({ celebration }: { celebration: boolean }): React.JSX.Element {
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		const ctx = canvas?.getContext("2d");
		if (!canvas || !ctx) return;

		let width = 0;
		let height = 0;
		let rockets: Rocket[] = [];
		let particles: Particle[] = [];
		let frame = 0;
		let last = 0;
		let elapsed = 0;
		let running = false;

		const reduced = (): boolean => document.documentElement.dataset.motion === "reduced";

		const resize = (): void => {
			const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
			width = canvas.clientWidth;
			height = canvas.clientHeight;
			canvas.width = Math.round(width * dpr);
			canvas.height = Math.round(height * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			if (reduced()) draw(2.4, 0);
		};

		const launch = (): void => {
			rockets.push({
				x: width * (0.08 + Math.random() * 0.84),
				y: height * 0.98,
				vy: -(height * (0.42 + Math.random() * 0.16)),
				target: height * (0.07 + Math.random() * 0.3),
				colour: pickColour(),
			});
		};

		const boom = (rocket: Rocket): void => {
			for (let i = 0; i < (celebration ? 150 : 85); i++) {
				const angle = Math.random() * Math.PI * 2;
				const speed = 24 + Math.random() * (celebration ? 190 : 128);
				particles.push({
					x: rocket.x,
					y: rocket.y,
					vx: Math.cos(angle) * speed,
					vy: Math.sin(angle) * speed,
					life: 1,
					colour: Math.random() < 0.75 ? rocket.colour : pickColour(),
					size: 1 + Math.random() * 2.4,
				});
			}
		};

		const draw = (t: number, dt: number): void => {
			if (width === 0 || height === 0) return;
			ctx.clearRect(0, 0, width, height);

			if (dt > 0 && Math.random() < dt * (celebration ? 3.4 : 1.15)) launch();
			rockets = rockets.filter((rocket) => {
				rocket.y += rocket.vy * dt;
				ctx.fillStyle = rocket.colour;
				ctx.beginPath();
				ctx.arc(rocket.x, rocket.y, 3, 0, Math.PI * 2);
				ctx.fill();
				if (rocket.y <= rocket.target) {
					boom(rocket);
					return false;
				}
				return true;
			});
			particles = particles.filter((particle) => {
				particle.x += particle.vx * dt;
				particle.y += particle.vy * dt;
				particle.vy += 92 * dt;
				particle.vx *= Math.pow(0.42, dt);
				particle.life -= dt * 0.72;
				ctx.globalAlpha = Math.max(particle.life, 0);
				ctx.fillStyle = particle.colour;
				ctx.shadowColor = particle.colour;
				ctx.shadowBlur = 12;
				ctx.beginPath();
				ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
				ctx.fill();
				return particle.life > 0;
			});
			ctx.globalAlpha = 1;
			ctx.shadowBlur = 0;

			if (celebration) {
				const pulse = 1 + Math.sin(t * 2.4) * 0.018;
				const size = Math.min(width * 0.135, height * 0.19) * pulse;
				const gradient = ctx.createLinearGradient(width * 0.12, 0, width * 0.88, 0);
				gradient.addColorStop(0, "#facc15");
				gradient.addColorStop(0.35, "#ffffff");
				gradient.addColorStop(0.65, "#fb7185");
				gradient.addColorStop(1, "#38bdf8");
				ctx.save();
				ctx.textAlign = "center";
				ctx.textBaseline = "middle";
				ctx.font = `900 ${size}px Inter, system-ui, sans-serif`;
				ctx.shadowColor = "rgba(250, 204, 21, 0.95)";
				ctx.shadowBlur = 42;
				ctx.lineWidth = Math.max(2, size * 0.035);
				ctx.strokeStyle = "rgba(2, 6, 23, 0.72)";
				ctx.fillStyle = gradient;
				ctx.strokeText("FELIZ", width / 2, height * 0.25);
				ctx.fillText("FELIZ", width / 2, height * 0.25);
				ctx.strokeText("ANO NOVO", width / 2, height * 0.25 + size * 1.04);
				ctx.fillText("ANO NOVO", width / 2, height * 0.25 + size * 1.04);
				ctx.restore();
			}
		};

		const tick = (now: number): void => {
			if (!running) return;
			const dt = Math.min((now - last) / 1000 || 0.016, 0.05);
			last = now;
			elapsed += dt;
			draw(elapsed, dt);
			frame = requestAnimationFrame(tick);
		};

		const start = (): void => {
			if (running || document.hidden) return;
			if (reduced()) {
				draw(2.4, 0);
				return;
			}
			running = true;
			last = performance.now();
			frame = requestAnimationFrame(tick);
		};

		const stop = (): void => {
			running = false;
			cancelAnimationFrame(frame);
		};

		const onMotion = (): void => {
			stop();
			start();
		};
		const onVisibility = (): void => {
			if (document.hidden) stop();
			else start();
		};

		resize();
		if (celebration && reduced()) {
			for (let i = 0; i < 12; i++) {
				boom({
					x: width * (0.08 + Math.random() * 0.84),
					y: height * (0.08 + Math.random() * 0.34),
					vy: 0,
					target: 0,
					colour: pickColour(),
				});
			}
			draw(2.4, 0);
		}
		const launches = Array.from({ length: celebration ? 18 : 4 }, (_, i) =>
			window.setTimeout(launch, i * (celebration ? 170 : 450)),
		);
		start();
		window.addEventListener("resize", resize);
		document.addEventListener("visibilitychange", onVisibility);
		const observer = new MutationObserver(onMotion);
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });

		return () => {
			launches.forEach((timer) => window.clearTimeout(timer));
			stop();
			window.removeEventListener("resize", resize);
			document.removeEventListener("visibilitychange", onVisibility);
			observer.disconnect();
		};
	}, [celebration]);

	return (
		<div aria-hidden="true" className={`new-year-fireworks${celebration ? " new-year-celebration" : ""}`}>
			<canvas ref={canvasRef} className="new-year-fireworks-canvas" />
		</div>
	);
}

export function NewYearFx(): React.JSX.Element | null {
	const [now, setNow] = useState(() => new Date());

	useEffect(() => {
		const timer = setInterval(() => setNow(new Date()), 1000);
		return () => clearInterval(timer);
	}, []);

	if (!isNewYearSeason(now)) return null;

	const year = nextNewYear(now).getFullYear();

	return (
		<>
			<Fireworks celebration={isNewYearCelebration(now)} />
			<div className="new-year-banner mx-auto mt-2 flex w-full max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2 text-center sm:px-6">
				<span className="ny-shine font-display text-lg font-bold tracking-wide">✦ {year} ✦</span>
				<span className="text-muted-foreground font-mono text-sm tabular-nums">{countdownLabel(now)}</span>
			</div>
		</>
	);
}
