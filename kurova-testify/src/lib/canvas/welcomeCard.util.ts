import { type AttachmentBuilder } from "discord.js";
import {
	drawAvatarOrInitial,
	roundedRect,
	safeToDecode,
	toAttachment,
	type SKRSContext2D,
} from "@lib/canvas/canvas.util";
import { createCanvas, loadImage } from "@lib/canvas/native.util";
import { DISPLAY, drawText } from "@lib/canvas/text.util";
import { formatNumber } from "@lib/format/format.util";

/** The join card, style 01: black grunge, hanging chains, distressed metal ring, graffiti lettering. */

const WIDTH = 1024;
const HEIGHT = 400;
const PALETTE = {
	from: "#060606",
	to: "#141414",
	silver: "#e8e8ea",
	grey: "#8a8a90",
	dark: "#26262a",
	text: "#ffffff",
	muted: "#c9ccd1",
	scrim: "rgba(0, 0, 0, 0.78)",
} as const;

export interface WelcomeCardData {
	displayName: string;
	avatarUrl: string;
	serverName: string;
	/** Which member they are — 1 for the very first. */
	memberCount: number;
	background?: Buffer | null;
}

interface WelcomeCardText {
	name: string;
	position: string;
}

function welcomeCardText(data: WelcomeCardData): WelcomeCardText {
	return {
		name: data.displayName,
		position: `Membro nº ${formatNumber(data.memberCount)}`,
	};
}

/** A background rect that covers the card without distortion, like CSS `object-fit: cover`. */
export function coverRect(
	source: { width: number; height: number },
	target: { width: number; height: number },
): { x: number; y: number; width: number; height: number } {
	if (source.width <= 0 || source.height <= 0) {
		return { x: 0, y: 0, ...target };
	}

	const scale = Math.max(target.width / source.width, target.height / source.height);
	const width = source.width * scale;
	const height = source.height * scale;

	return { x: (target.width - width) / 2, y: (target.height - height) / 2, width, height };
}

type Point = readonly [number, number];

function polygon(draw: SKRSContext2D, points: readonly Point[], fill: string): void {
	draw.beginPath();
	points.forEach(([x, y], index) => (index === 0 ? draw.moveTo(x, y) : draw.lineTo(x, y)));
	draw.closePath();
	draw.fillStyle = fill;
	draw.fill();
}

/** Deterministic grit: the same card every render, no two renders differing by luck. */
function grit(seed: number): () => number {
	let state = seed;
	return () => {
		state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
		return state / 2_147_483_648;
	};
}

/** Black grunge field: vignette, smoke, scratches, paint splatter and worn patches. */
function drawGrunge(draw: SKRSContext2D, overPhoto: boolean): void {
	if (!overPhoto) {
		const gradient = draw.createLinearGradient(0, 0, WIDTH, HEIGHT);
		gradient.addColorStop(0, PALETTE.from);
		gradient.addColorStop(0.55, "#0c0c0c");
		gradient.addColorStop(1, PALETTE.to);
		draw.fillStyle = gradient;
		draw.fillRect(0, 0, WIDTH, HEIGHT);
	}

	const random = grit(20_261_229);

	// Smoke pooling in the corners, as in the reference banner.
	for (const [x, y, radius, alpha] of [
		[60, 350, 210, 0.16],
		[950, 90, 240, 0.14],
		[880, 380, 200, 0.1],
		[430, 30, 170, 0.08],
	] as const) {
		const smoke = draw.createRadialGradient(x, y, 0, x, y, radius);
		smoke.addColorStop(0, `rgba(210, 210, 215, ${alpha})`);
		smoke.addColorStop(1, "rgba(210, 210, 215, 0)");
		draw.fillStyle = smoke;
		draw.fillRect(x - radius, y - radius, radius * 2, radius * 2);
	}

	// Worn grey patches and diagonal scuffs.
	for (let index = 0; index < 26; index += 1) {
		const x = random() * WIDTH;
		const y = random() * HEIGHT;
		const size = 14 + random() * 70;
		draw.save();
		draw.globalAlpha = 0.03 + random() * 0.05;
		polygon(
			draw,
			[
				[x, y],
				[x + size, y + size * (random() - 0.5)],
				[x + size * 0.7, y + size * 0.5],
				[x - size * 0.3, y + size * 0.35],
			],
			random() > 0.5 ? "#d8d8dc" : "#000000",
		);
		draw.restore();
	}

	// Scratches.
	draw.lineCap = "round";
	for (let index = 0; index < 42; index += 1) {
		const x = random() * WIDTH;
		const y = random() * HEIGHT;
		const length = 12 + random() * 90;
		const angle = random() * Math.PI;
		draw.save();
		draw.globalAlpha = 0.05 + random() * 0.13;
		draw.strokeStyle = random() > 0.35 ? "#e8e8ea" : "#000000";
		draw.lineWidth = random() > 0.8 ? 2 : 1;
		draw.beginPath();
		draw.moveTo(x, y);
		draw.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length * 0.35);
		draw.stroke();
		draw.restore();
	}

	// Paint splatter.
	for (let index = 0; index < 260; index += 1) {
		const x = random() * WIDTH;
		const y = random() * HEIGHT;
		const radius = random() > 0.92 ? 2.4 : 0.6 + random() * 1.3;
		draw.save();
		draw.globalAlpha = 0.08 + random() * 0.3;
		draw.beginPath();
		draw.arc(x, y, radius, 0, Math.PI * 2);
		draw.fillStyle = random() > 0.25 ? "#f0f0f2" : "#55555c";
		draw.fill();
		draw.restore();
	}

	// Vignette, heavier at the edges.
	const vignette = draw.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.42, WIDTH / 2, HEIGHT / 2, WIDTH * 0.72);
	vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
	vignette.addColorStop(1, "rgba(0, 0, 0, 0.62)");
	draw.fillStyle = vignette;
	draw.fillRect(0, 0, WIDTH, HEIGHT);
}

/** One chain link: a worn steel oval with a dark core, turned along the chain's direction. */
function drawLink(draw: SKRSContext2D, x: number, y: number, angle: number, scale: number, light: boolean): void {
	draw.save();
	draw.translate(x, y);
	draw.rotate(angle);
	draw.scale(scale, scale);
	draw.beginPath();
	draw.ellipse(0, 0, 17, 10, 0, 0, Math.PI * 2);
	draw.strokeStyle = "#0a0a0a";
	draw.lineWidth = 8;
	draw.stroke();
	draw.beginPath();
	draw.ellipse(0, 0, 17, 10, 0, 0, Math.PI * 2);
	draw.strokeStyle = light ? "#c9c9cf" : "#76767e";
	draw.lineWidth = 4.6;
	draw.stroke();
	draw.beginPath();
	draw.ellipse(-3, -3, 12, 6, 0, Math.PI * 1.05, Math.PI * 1.75);
	draw.strokeStyle = "rgba(255, 255, 255, 0.75)";
	draw.lineWidth = 1.6;
	draw.stroke();
	draw.restore();
}

/** A sagging chain between two points, links alternating their turn like a real one. */
function drawChain(draw: SKRSContext2D, from: Point, to: Point, sag: number, scale = 1): void {
	const distance = Math.hypot(to[0] - from[0], to[1] - from[1]);
	const links = Math.max(2, Math.round(distance / (21 * scale)));
	const controlX = (from[0] + to[0]) / 2;
	const controlY = (from[1] + to[1]) / 2 + sag;

	for (let index = 0; index <= links; index += 1) {
		const t = index / links;
		const x = (1 - t) * (1 - t) * from[0] + 2 * (1 - t) * t * controlX + t * t * to[0];
		const y = (1 - t) * (1 - t) * from[1] + 2 * (1 - t) * t * controlY + t * t * to[1];
		const dx = 2 * (1 - t) * (controlX - from[0]) + 2 * t * (to[0] - controlX);
		const dy = 2 * (1 - t) * (controlY - from[1]) + 2 * t * (to[1] - controlY);
		const angle = Math.atan2(dy, dx) + (index % 2 === 0 ? 0 : Math.PI / 2.6);
		drawLink(draw, x, y, angle, scale * (index % 2 === 0 ? 1 : 0.82), index % 2 === 0);
	}
}

/** Barbed wire along the bottom edge, kept faint so it reads as texture, not decoration. */
function drawBarbedWire(draw: SKRSContext2D, y: number): void {
	draw.save();
	draw.globalAlpha = 0.5;
	draw.strokeStyle = "#9a9aa1";
	draw.lineWidth = 1.4;
	for (const offset of [-3, 3]) {
		draw.beginPath();
		for (let x = 0; x <= WIDTH; x += 16) {
			const wave = Math.sin(x / 46) * 3 + offset;
			if (x === 0) draw.moveTo(x, y + wave);
			else draw.lineTo(x, y + wave);
		}
		draw.stroke();
	}
	for (let x = 26; x < WIDTH; x += 64) {
		const wave = Math.sin(x / 46) * 3;
		for (const tilt of [-0.7, 0.7]) {
			draw.beginPath();
			draw.moveTo(x - 7, y + wave - 7 * tilt);
			draw.lineTo(x + 7, y + wave + 7 * tilt);
			draw.stroke();
		}
	}
	draw.restore();
}

/** The distressed steel ring around the avatar: uneven arcs, chips and a worn highlight. */
function drawMetalRing(draw: SKRSContext2D, centreX: number, centreY: number, radius: number): void {
	const random = grit(7_654_321);

	draw.beginPath();
	draw.arc(centreX, centreY, radius + 10, 0, Math.PI * 2);
	draw.fillStyle = "#101010";
	draw.fill();

	// Segmented worn metal, each arc a different tone and weight.
	const segments = 42;
	for (let index = 0; index < segments; index += 1) {
		const start = (index / segments) * Math.PI * 2;
		const end = ((index + 1.15) / segments) * Math.PI * 2;
		const tone = random();
		draw.beginPath();
		draw.arc(centreX, centreY, radius + 6, start, end);
		draw.strokeStyle = tone > 0.72 ? "#e2e2e6" : tone > 0.38 ? "#9d9da5" : "#4c4c53";
		draw.lineWidth = 7 + random() * 7;
		draw.stroke();
	}

	// Thin inner and outer rims.
	for (const [ringRadius, width, colour] of [
		[radius + 13, 2, "rgba(240, 240, 244, 0.8)"],
		[radius - 1, 2.4, "rgba(240, 240, 244, 0.9)"],
		[radius + 1, 5, "rgba(0, 0, 0, 0.55)"],
	] as const) {
		draw.beginPath();
		draw.arc(centreX, centreY, ringRadius, 0, Math.PI * 2);
		draw.strokeStyle = colour;
		draw.lineWidth = width;
		draw.stroke();
	}

	// Chips knocked out of the metal.
	for (let index = 0; index < 34; index += 1) {
		const angle = random() * Math.PI * 2;
		const distance = radius + 1 + random() * 11;
		draw.save();
		draw.globalAlpha = 0.35 + random() * 0.5;
		draw.beginPath();
		draw.arc(
			centreX + Math.cos(angle) * distance,
			centreY + Math.sin(angle) * distance,
			0.8 + random() * 2.2,
			0,
			Math.PI * 2,
		);
		draw.fillStyle = "#050505";
		draw.fill();
		draw.restore();
	}
}

/**
 * Graffiti lettering from the bundled display font: sheared, slightly turned, layered shadow and
 * outline, with paint drips — as close to a hand-sprayed tag as canvas text gets.
 */
function drawGraffiti(
	draw: SKRSContext2D,
	text: string,
	x: number,
	y: number,
	size: number,
	colour: string,
	maxWidth: number,
): void {
	draw.save();
	draw.translate(x, y);
	draw.rotate(-0.028);
	draw.transform(1, 0, -0.16, 1.12, 0, 0);

	// Hard offset shadow, then a dark outline, then the face.
	drawText(draw, text, 7, 8, {
		size,
		weight: 700,
		family: DISPLAY,
		colour: "rgba(0, 0, 0, 0.85)",
		maxWidth,
		minSize: 42,
	});
	drawText(draw, text, 0, 0, {
		size,
		weight: 700,
		family: DISPLAY,
		colour,
		maxWidth,
		minSize: 42,
		outline: { colour: "#050505", width: Math.max(3, size / 16) },
	});
	draw.restore();

	// Paint drips running off the baseline.
	const random = grit(text.length * 977 + size);
	draw.save();
	draw.strokeStyle = colour;
	draw.lineCap = "round";
	for (let index = 0; index < 7; index += 1) {
		const dripX = x + 24 + random() * (maxWidth - 70);
		const dripY = y + size * 0.34;
		const length = 8 + random() * 26;
		draw.globalAlpha = 0.35 + random() * 0.4;
		draw.lineWidth = 2.4 + random() * 2;
		draw.beginPath();
		draw.moveTo(dripX, dripY);
		draw.lineTo(dripX - 3, dripY + length);
		draw.stroke();
		draw.beginPath();
		draw.arc(dripX - 3, dripY + length + 2, 2.6, 0, Math.PI * 2);
		draw.fillStyle = colour;
		draw.fill();
	}
	draw.restore();
}

/** A tapered brush underline, thick in the middle and flicked at the end. */
function drawBrushStroke(draw: SKRSContext2D, x: number, y: number, width: number): void {
	polygon(
		draw,
		[
			[x, y],
			[x + width * 0.72, y - 7],
			[x + width, y - 13],
			[x + width * 0.97, y - 2],
			[x + width * 0.6, y + 6],
			[x + 8, y + 5],
		],
		"rgba(240, 240, 244, 0.92)",
	);
}

/** A small hand-drawn crown over the member's name, as in the reference. */
function drawCrown(draw: SKRSContext2D, centreX: number, y: number): void {
	draw.save();
	draw.strokeStyle = PALETTE.silver;
	draw.lineWidth = 2.6;
	draw.lineJoin = "round";
	draw.beginPath();
	draw.moveTo(centreX - 20, y + 12);
	draw.lineTo(centreX - 22, y - 8);
	draw.lineTo(centreX - 9, y + 3);
	draw.lineTo(centreX, y - 14);
	draw.lineTo(centreX + 10, y + 3);
	draw.lineTo(centreX + 22, y - 8);
	draw.lineTo(centreX + 20, y + 12);
	draw.closePath();
	draw.stroke();
	draw.restore();
}

export async function renderWelcomeCard(data: WelcomeCardData): Promise<AttachmentBuilder> {
	const canvas = createCanvas(WIDTH, HEIGHT);
	const draw = canvas.getContext("2d");
	const copy = welcomeCardText(data);

	let painted = false;
	if (data.background && safeToDecode(data.background)) {
		try {
			const image = await loadImage(data.background);
			const rect = coverRect(image, { width: WIDTH, height: HEIGHT });
			draw.drawImage(image, rect.x, rect.y, rect.width, rect.height);

			// A scrim over the uploaded image, so white lettering stays readable on a bright one.
			draw.fillStyle = PALETTE.scrim;
			draw.fillRect(0, 0, WIDTH, HEIGHT);
			painted = true;
		} catch {
			painted = false;
		}
	}

	drawGrunge(draw, painted);

	const avatarSize = 196;
	const centreX = 196;
	const centreY = 178;
	const avatarX = centreX - avatarSize / 2;
	const avatarY = centreY - avatarSize / 2;

	// Chains hang in from the top and catch on the ring, behind everything else.
	drawChain(draw, [118, -18], [centreX - 62, centreY - 78], 26, 1.05);
	drawChain(draw, [330, -22], [centreX + 84, centreY - 66], 34, 1.05);
	drawChain(draw, [-16, 96], [centreX - 96, centreY + 30], 18, 0.95);
	drawChain(draw, [WIDTH + 14, 44], [WIDTH - 128, 118], 30, 0.9);

	drawMetalRing(draw, centreX, centreY, avatarSize / 2 + 4);
	await drawAvatarOrInitial(draw, data.avatarUrl, avatarX, avatarY, avatarSize, data.displayName, PALETTE.dark);
	draw.beginPath();
	draw.arc(centreX, centreY, avatarSize / 2, 0, Math.PI * 2);
	draw.strokeStyle = "rgba(255, 255, 255, 0.85)";
	draw.lineWidth = 2;
	draw.stroke();

	// A short chain draped over the lower-left of the ring.
	drawChain(draw, [centreX - 102, centreY + 52], [centreX - 34, centreY + 104], 16, 0.82);

	// Crown and name under the avatar.
	drawCrown(draw, centreX, 310);
	draw.save();
	draw.translate(centreX, 352);
	draw.rotate(-0.02);
	draw.transform(1, 0, -0.14, 1, 0, 0);
	drawText(draw, copy.name, 0, 0, {
		size: 44,
		weight: 700,
		family: DISPLAY,
		colour: PALETTE.text,
		align: "center",
		maxWidth: 330,
		minSize: 22,
		outline: { colour: "#050505", width: 4 },
	});
	draw.restore();

	// Lettering on the right: SEJA / BEM- / VINDO, brush underline, AO SERVIDOR.
	const textX = 428;
	const room = WIDTH - textX - 44;
	drawText(draw, "—  S E J A  —", textX + room / 2, 34, {
		size: 24,
		weight: 600,
		colour: PALETTE.muted,
		align: "center",
		maxWidth: room,
	});
	drawGraffiti(draw, "BEM-", textX + 26, 140, 138, "#f4f4f6", room - 30);
	drawGraffiti(draw, "VINDO", textX + 66, 260, 138, "#c9c9cf", room - 40);
	drawBrushStroke(draw, textX + 92, 318, room - 150);
	drawText(draw, "A O   S E R V I D O R", textX + room / 2, 352, {
		size: 20,
		weight: 600,
		colour: PALETTE.muted,
		align: "center",
		maxWidth: room,
	});

	// Member badge, bottom-right, kept quiet against the grunge.
	const badgeWidth = 196;
	const badgeX = WIDTH - badgeWidth - 34;
	const badgeY = 16;
	roundedRect(draw, badgeX, badgeY, badgeWidth, 36, 9);
	draw.fillStyle = "rgba(0, 0, 0, 0.6)";
	draw.fill();
	draw.strokeStyle = "rgba(255, 255, 255, 0.45)";
	draw.lineWidth = 1.4;
	draw.stroke();
	drawText(draw, copy.position, badgeX + badgeWidth / 2, badgeY + 19, {
		size: 19,
		weight: 600,
		colour: PALETTE.text,
		align: "center",
		maxWidth: badgeWidth - 20,
		minSize: 14,
	});

	drawBarbedWire(draw, HEIGHT - 14);

	return toAttachment(canvas, "welcome.png", `Bem-vindo a ${data.serverName}: ${copy.name}, ${copy.position}`);
}
