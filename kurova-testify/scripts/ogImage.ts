import { existsSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

/**
 * O banner que um link do site mostra ao ser colado (1200×630). É gerado no build porque
 * binário nem sempre chega ao host pelo push; a fonte vem de `assets/fonts`, garantida por
 * `fonts:card`, que roda antes no `npm run build`.
 */

const ROOT = resolve(__dirname, "..");
const OUT = join(ROOT, "dashboard", "public", "og.png");
const W = 1200;
const H = 630;

for (const [file, family] of [
	["inter-latin-500-normal.woff2", "OG Sans"],
	["inter-latin-ext-500-normal.woff2", "OG Sans Ext"],
	["inter-latin-700-normal.woff2", "OG Sans Bold"],
	["inter-latin-ext-700-normal.woff2", "OG Sans Bold Ext"],
] as const) {
	const path = join(ROOT, "assets", "fonts", file);
	if (existsSync(path)) GlobalFonts.registerFromPath(path, family);
}
const SANS = '"OG Sans", "OG Sans Ext", sans-serif';
const BOLD = '"OG Sans Bold", "OG Sans Bold Ext", sans-serif';

/** Um gerador com semente, para o fundo sair igual em todo build. */
function seeded(seed: number): () => number {
	let state = seed;
	return () => {
		state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
		return state / 4_294_967_296;
	};
}

const canvas = createCanvas(W, H);
const ctx = canvas.getContext("2d");

const bg = ctx.createLinearGradient(0, 0, W, H);
bg.addColorStop(0, "#0a0a0b");
bg.addColorStop(1, "#232327");
ctx.fillStyle = bg;
ctx.fillRect(0, 0, W, H);

const random = seeded(7);
for (let i = 0; i < 150; i++) {
	const cx = 880 + (random() + random() - 1) * 420;
	const cy = 330 + (random() + random() - 1) * 320;
	const r = 30 + random() * 110;
	const grey = 30 + Math.floor(random() * 70);
	ctx.beginPath();
	for (let p = 0; p < 3; p++) {
		const angle = random() * Math.PI * 2;
		const x = cx + r * Math.cos(angle);
		const y = cy + r * Math.sin(angle);
		if (p === 0) ctx.moveTo(x, y);
		else ctx.lineTo(x, y);
	}
	ctx.closePath();
	ctx.fillStyle = `rgba(${grey}, ${grey}, ${grey + 5}, ${0.1 + random() * 0.22})`;
	ctx.fill();
	ctx.strokeStyle = `rgba(185, 185, 198, ${0.04 + random() * 0.1})`;
	ctx.stroke();
}
for (let i = 0; i < 80; i++) {
	ctx.beginPath();
	ctx.arc(random() * W, random() * H, 0.8 + random() * 1.8, 0, Math.PI * 2);
	ctx.fillStyle = `rgba(225, 225, 235, ${0.15 + random() * 0.4})`;
	ctx.fill();
}

/** A marca geométrica prata, desenhada em facetas como a logo. */
function mark(x: number, y: number, size: number): void {
	const glow = ctx.createRadialGradient(x + size / 2, y + size / 2, 10, x + size / 2, y + size / 2, size * 0.75);
	glow.addColorStop(0, "rgba(205, 205, 218, 0.28)");
	glow.addColorStop(1, "rgba(205, 205, 218, 0)");
	ctx.fillStyle = glow;
	ctx.fillRect(x - size * 0.3, y - size * 0.3, size * 1.6, size * 1.6);

	const pt = (px: number, py: number): [number, number] => [x + px * size, y + py * size];
	const facets: { points: [number, number][]; colour: string }[] = [
		{ points: [pt(0.2, 0), pt(0.5, 0), pt(0.5, 0.44), pt(0.3, 0.3)], colour: "#f4f4f6" },
		{ points: [pt(0.5, 0), pt(0.8, 0), pt(0.7, 0.3), pt(0.5, 0.44)], colour: "#ffffff" },
		{ points: [pt(0.2, 0), pt(0.3, 0.3), pt(0.5, 0.44), pt(0.08, 0.42)], colour: "#c9c9d1" },
		{ points: [pt(0.8, 0), pt(0.92, 0.42), pt(0.5, 0.44), pt(0.7, 0.3)], colour: "#dcdce2" },
		{ points: [pt(0.08, 0.42), pt(0.5, 0.44), pt(0.34, 0.74), pt(0.16, 0.72)], colour: "#ececf0" },
		{ points: [pt(0.92, 0.42), pt(0.84, 0.72), pt(0.66, 0.74), pt(0.5, 0.44)], colour: "#f7f7f9" },
		{ points: [pt(0.16, 0.72), pt(0.34, 0.74), pt(0.3, 1)], colour: "#9a9aa6" },
		{ points: [pt(0.84, 0.72), pt(0.7, 1), pt(0.66, 0.74)], colour: "#8b8b97" },
		{ points: [pt(0.34, 0.74), pt(0.5, 0.44), pt(0.5, 1)], colour: "#b9b9c4" },
		{ points: [pt(0.5, 0.44), pt(0.66, 0.74), pt(0.5, 1)], colour: "#a6a6b2" },
	];
	for (const facet of facets) {
		ctx.beginPath();
		facet.points.forEach(([px, py], at) => (at === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
		ctx.closePath();
		ctx.fillStyle = facet.colour;
		ctx.fill();
	}
	for (const eyeX of [0.34, 0.66]) {
		const [ex, ey] = pt(eyeX, 0.38);
		const r = size * 0.045;
		ctx.beginPath();
		ctx.moveTo(ex, ey - r);
		ctx.lineTo(ex + r, ey);
		ctx.lineTo(ex, ey + r);
		ctx.lineTo(ex - r, ey);
		ctx.closePath();
		ctx.fillStyle = "#55555f";
		ctx.fill();
	}
}
mark(790, 105, 340);

function pill(x: number, y: number, width: number, height: number, fill: string, stroke?: string): void {
	ctx.beginPath();
	ctx.roundRect(x, y, width, height, height / 2);
	ctx.fillStyle = fill;
	ctx.fill();
	if (stroke !== undefined) {
		ctx.strokeStyle = stroke;
		ctx.lineWidth = 2;
		ctx.stroke();
	}
}

pill(88, 84, 258, 46, "#202026", "rgba(255, 255, 255, 0.35)");
ctx.fillStyle = "#d2d2da";
ctx.font = `700 21px ${BOLD}`;
ctx.fillText("BOT DE DISCORD", 114, 114);

ctx.fillStyle = "#ffffff";
ctx.font = `700 118px ${BOLD}`;
ctx.fillText("Kurova", 84, 262);

ctx.fillStyle = "#e1e1e8";
ctx.font = `700 52px ${BOLD}`;
ctx.fillText("Seu servidor,", 90, 340);
ctx.fillText("do seu jeito.", 90, 400);

ctx.fillStyle = "#c8c8d4";
ctx.fillRect(92, 432, 158, 4);

ctx.fillStyle = "#a5a5b1";
ctx.font = `500 31px ${SANS}`;
ctx.fillText("Moderação · Níveis · Tickets", 90, 488);
ctx.fillText("Sorteios · Economia · Painel web", 90, 530);

pill(88, 556, 368, 44, "#ffffff");
ctx.fillStyle = "#0a0a0b";
ctx.font = `700 23px ${BOLD}`;
ctx.fillText("usekurova.onrender.com", 112, 586);

writeFileSync(OUT, canvas.toBuffer("image/png"));
console.log(`Banner OG escrito em ${OUT}`);
