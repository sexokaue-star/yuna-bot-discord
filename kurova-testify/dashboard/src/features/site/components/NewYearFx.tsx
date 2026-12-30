import { useEffect, useRef, useState } from "react";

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

/** Recife à meia-noite: skyline on the shore, beach, moving sea and colourful fireworks behind the page. */
const PALETTE = ["#facc15", "#fb7185", "#38bdf8", "#a78bfa", "#4ade80"] as const;

function pickColour(): string {
	return PALETTE[Math.floor(Math.random() * PALETTE.length)] ?? "#facc15";
}

interface Building {
	x: number;
	w: number;
	h: number;
	seed: number;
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

function RecifeMidnight(): React.JSX.Element {
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		const ctx = canvas?.getContext("2d");
		if (!canvas || !ctx) return;

		let width = 0;
		let height = 0;
		let buildings: Building[] = [];
		let rockets: Rocket[] = [];
		let particles: Particle[] = [];
		let frame = 0;
		let last = 0;
		let elapsed = 0;
		let running = false;

		const reduced = (): boolean => document.documentElement.dataset.motion === "reduced";

		const buildCity = (): void => {
			buildings = [];
			let seed = 12345;
			const rand = (): number => {
				seed = (seed * 1103515245 + 12345) % 2147483648;
				return seed / 2147483648;
			};
			const scale = Math.min(1.2, Math.max(0.65, width / 1100));
			let x = -12;
			while (x < width + 12) {
				const w = (46 + rand() * 72) * scale;
				buildings.push({ x, w, h: height * (0.15 + rand() * 0.27), seed: rand() * 1000 });
				x += w + 4 * scale;
			}
		};

		const resize = (): void => {
			const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
			width = canvas.clientWidth;
			height = canvas.clientHeight;
			canvas.width = Math.round(width * dpr);
			canvas.height = Math.round(height * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			buildCity();
			if (reduced()) draw(2.4, 0);
		};

		const launch = (): void => {
			rockets.push({
				x: width * (0.08 + Math.random() * 0.84),
				y: height * 0.68,
				vy: -(height * (0.42 + Math.random() * 0.16)),
				target: height * (0.07 + Math.random() * 0.3),
				colour: pickColour(),
			});
		};

		const boom = (rocket: Rocket): void => {
			for (let i = 0; i < 85; i++) {
				const angle = Math.random() * Math.PI * 2;
				const speed = 24 + Math.random() * 128;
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
			const sky = ctx.createLinearGradient(0, 0, 0, height);
			sky.addColorStop(0, "#020617");
			sky.addColorStop(0.55, "#172554");
			sky.addColorStop(1, "#0f766e");
			ctx.fillStyle = sky;
			ctx.fillRect(0, 0, width, height);

			ctx.fillStyle = "#ffffff";
			for (let i = 0; i < 110; i++) {
				ctx.globalAlpha = 0.22 + 0.55 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
				ctx.fillRect((i * 97 + 31) % width, (i * 53) % (height * 0.52), 2, 2);
			}
			ctx.globalAlpha = 1;

			const moonX = width - Math.max(56, width * 0.08);
			const moonY = Math.max(64, height * 0.11);
			const moonR = Math.min(34, Math.max(20, width * 0.026));
			ctx.beginPath();
			ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
			ctx.fillStyle = "#fef9c3";
			ctx.shadowColor = "#fde68a";
			ctx.shadowBlur = 35;
			ctx.fill();
			ctx.shadowBlur = 0;

			if (dt > 0 && Math.random() < dt * 1.15) launch();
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

			const base = height * 0.68;
			for (const building of buildings) {
				ctx.fillStyle = "#020617";
				ctx.fillRect(building.x, base - building.h, building.w, building.h);
				ctx.fillRect(building.x + building.w * 0.35, base - building.h - 12, building.w * 0.3, 12);
				const cols = Math.max(2, Math.floor(building.w / 15));
				const rows = Math.max(3, Math.floor(building.h / 24));
				for (let col = 0; col < cols; col++) {
					for (let row = 0; row < rows; row++) {
						const hash = Math.sin(building.seed + col * 37.7 + row * 91.3) * 43758.5453;
						if (hash - Math.floor(hash) < 0.38) continue;
						ctx.fillStyle = Math.sin(t * 0.4 + hash * 20) > 0.985 ? "#ffffff" : "rgba(253,224,71,0.9)";
						ctx.fillRect(
							building.x + 7 + col * ((building.w - 14) / Math.max(cols - 1, 1)),
							base - building.h + 12 + row * ((building.h - 26) / Math.max(rows - 1, 1)),
							5,
							7,
						);
					}
				}
			}

			ctx.fillStyle = "#d6b36a";
			ctx.beginPath();
			ctx.moveTo(0, base);
			ctx.quadraticCurveTo(width * 0.35, base + height * 0.055, width, base + height * 0.014);
			ctx.lineTo(width, height);
			ctx.lineTo(0, height);
			ctx.fill();

			const seaY = height * 0.78;
			const sea = ctx.createLinearGradient(0, seaY, 0, height);
			sea.addColorStop(0, "#075985");
			sea.addColorStop(1, "#020617");
			ctx.fillStyle = sea;
			ctx.beginPath();
			ctx.moveTo(0, seaY);
			for (let x = 0; x <= width; x += 8) {
				ctx.lineTo(x, seaY + Math.sin(x * 0.018 + t * 2.2) * 8 + Math.sin(x * 0.045 - t * 3.1) * 4);
			}
			ctx.lineTo(width, height);
			ctx.lineTo(0, height);
			ctx.closePath();
			ctx.fill();

			for (let k = 0; k < 5; k++) {
				const yy = seaY + 12 + k * ((height - seaY) / 5.4) + Math.sin(t * 1.7 + k) * 5;
				ctx.beginPath();
				for (let x = 0; x <= width; x += 10) {
					const y = yy + Math.sin(x * 0.025 + t * 3 + k) * 6;
					if (x === 0) ctx.moveTo(x, y);
					else ctx.lineTo(x, y);
				}
				ctx.strokeStyle = `rgba(255,255,255,${0.65 - k * 0.1})`;
				ctx.lineWidth = Math.max(1.2, 3 - k * 0.35);
				ctx.stroke();
			}

			for (let i = 0; i < 55; i++) {
				const rx = (i * 83 + Math.sin(t * 2 + i) * 18) % width;
				const ry = seaY + 16 + ((i * 29) % Math.max(height - seaY - 28, 1));
				ctx.fillStyle = PALETTE[i % PALETTE.length] ?? "#facc15";
				ctx.globalAlpha = 0.16 + 0.18 * Math.abs(Math.sin(t * 3 + i));
				ctx.fillRect(rx, ry, 18 + ((i * 13) % 35), 2);
			}
			ctx.globalAlpha = 1;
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
		const launches = [0, 1, 2, 3].map((i) => window.setTimeout(launch, i * 450));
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
	}, []);

	return (
		<div aria-hidden="true" className="new-year-fireworks new-year-recife">
			<canvas ref={canvasRef} className="new-year-recife-canvas" />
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
			<RecifeMidnight />
			<div className="new-year-banner mx-auto mt-2 flex w-full max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2 text-center sm:px-6">
				<span className="ny-shine font-display text-lg font-bold tracking-wide">✦ {year} ✦</span>
				<span className="text-muted-foreground font-mono text-sm tabular-nums">{countdownLabel(now)}</span>
			</div>
		</>
	);
}
