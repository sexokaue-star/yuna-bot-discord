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

/** The join card, design 01: faceted silver ring on the left, black low-poly shards, name on the right. */

const WIDTH = 1024;
const HEIGHT = 400;
const PALETTE = {
	from: "#050505",
	to: "#101012",
	silver: "#e8e8ea",
	grey: "#8a8a90",
	dark: "#26262a",
	text: "#ffffff",
	muted: "#c9ccd1",
	scrim: "rgba(0, 0, 0, 0.72)",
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
	heading: string;
	name: string;
	position: string;
}

function welcomeCardText(data: WelcomeCardData): WelcomeCardText {
	return {
		heading: "BEM-VINDO",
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

/** The black low-poly field of design 01: silver shards sweeping in from the corners, nothing coloured. */
function drawShards(draw: SKRSContext2D): void {
	const gradient = draw.createLinearGradient(0, 0, WIDTH, HEIGHT);
	gradient.addColorStop(0, PALETTE.from);
	gradient.addColorStop(1, PALETTE.to);
	draw.fillStyle = gradient;
	draw.fillRect(0, 0, WIDTH, HEIGHT);

	// Diagonal beams, top-left and bottom-right, in alternating silver and graphite facets.
	polygon(
		draw,
		[
			[300, 0],
			[470, 0],
			[330, 120],
			[215, 95],
		],
		"#d7d7db",
	);
	polygon(
		draw,
		[
			[470, 0],
			[545, 0],
			[390, 130],
			[330, 120],
		],
		"#55555c",
	);
	polygon(
		draw,
		[
			[0, 150],
			[130, 205],
			[215, 330],
			[0, 400],
		],
		"#cfcfd4",
	);
	polygon(
		draw,
		[
			[0, 400],
			[215, 330],
			[300, 400],
		],
		"#3a3a40",
	);
	polygon(
		draw,
		[
			[1024, 0],
			[1024, 150],
			[800, 330],
			[690, 400],
			[620, 400],
			[880, 95],
		],
		"#c9c9cf",
	);
	polygon(
		draw,
		[
			[1024, 150],
			[1024, 400],
			[800, 330],
		],
		"#2c2c31",
	);
	polygon(
		draw,
		[
			[880, 95],
			[1024, 0],
			[1024, 60],
			[930, 150],
		],
		"#f2f2f4",
	);
	polygon(
		draw,
		[
			[620, 400],
			[800, 330],
			[860, 400],
		],
		"#17171a",
	);
	polygon(
		draw,
		[
			[0, 90],
			[90, 140],
			[0, 190],
		],
		"#1c1c20",
	);

	// Hairlines and small outline triangles, as in the reference.
	draw.strokeStyle = "rgba(255, 255, 255, 0.35)";
	draw.lineWidth = 1;
	for (const [x1, y1, x2, y2] of [
		[120, 60, 330, 120],
		[700, 400, 930, 150],
		[60, 330, 215, 330],
	] as const) {
		draw.beginPath();
		draw.moveTo(x1, y1);
		draw.lineTo(x2, y2);
		draw.stroke();
	}
	for (const [x, y, size] of [
		[82, 338, 18],
		[382, 352, 13],
		[958, 300, 15],
	] as const) {
		draw.beginPath();
		draw.moveTo(x, y);
		draw.lineTo(x + size, y + size / 2);
		draw.lineTo(x, y + size);
		draw.closePath();
		draw.stroke();
	}
}

/** The faceted silver ring around the avatar: alternating light and dark segments, like cut metal. */
function drawFacetedRing(draw: SKRSContext2D, centreX: number, centreY: number, radius: number): void {
	draw.beginPath();
	draw.arc(centreX, centreY, radius + 13, 0, Math.PI * 2);
	draw.fillStyle = "#d9d9de";
	draw.fill();
	draw.beginPath();
	draw.arc(centreX, centreY, radius + 5, 0, Math.PI * 2);
	draw.fillStyle = "#17171a";
	draw.fill();
	const segments = 18;
	for (let index = 0; index < segments; index += 1) {
		const start = (index / segments) * Math.PI * 2;
		const end = ((index + 1) / segments) * Math.PI * 2;
		const outer = radius + (index % 2 === 0 ? 16 : 10);
		const inner = radius + 3;
		polygon(
			draw,
			[
				[centreX + Math.cos(start) * inner, centreY + Math.sin(start) * inner],
				[centreX + Math.cos(start) * outer, centreY + Math.sin(start) * outer],
				[centreX + Math.cos(end) * outer, centreY + Math.sin(end) * outer],
				[centreX + Math.cos(end) * inner, centreY + Math.sin(end) * inner],
			],
			index % 3 === 0 ? "#f4f4f6" : index % 3 === 1 ? "#9a9aa1" : "#4a4a51",
		);
	}
	draw.beginPath();
	draw.arc(centreX, centreY, radius, 0, Math.PI * 2);
	draw.strokeStyle = PALETTE.silver;
	draw.lineWidth = 3;
	draw.stroke();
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

			// A scrim over the uploaded image, so white text stays readable on a bright one.
			draw.fillStyle = PALETTE.scrim;
			draw.fillRect(0, 0, WIDTH, HEIGHT);
			painted = true;
		} catch {
			painted = false;
		}
	}

	if (!painted) drawShards(draw);

	const avatarSize = 212;
	const avatarX = 112;
	const avatarY = (HEIGHT - avatarSize) / 2;
	const centreX = avatarX + avatarSize / 2;
	const centreY = avatarY + avatarSize / 2;

	drawFacetedRing(draw, centreX, centreY, avatarSize / 2 + 8);
	await drawAvatarOrInitial(draw, data.avatarUrl, avatarX, avatarY, avatarSize, data.displayName, PALETTE.dark);
	draw.beginPath();
	draw.arc(centreX, centreY, avatarSize / 2, 0, Math.PI * 2);
	draw.strokeStyle = "rgba(255, 255, 255, 0.85)";
	draw.lineWidth = 2;
	draw.stroke();

	const textX = 408;
	const room = WIDTH - textX - 56;
	drawText(draw, copy.heading, textX, 96, {
		size: 74,
		weight: 700,
		family: DISPLAY,
		colour: PALETTE.text,
		maxWidth: room,
		minSize: 40,
	});
	drawText(draw, `A O   S E R V I D O R`, textX + 4, 148, {
		size: 21,
		weight: 600,
		colour: PALETTE.muted,
		maxWidth: room,
	});
	draw.strokeStyle = "rgba(255, 255, 255, 0.45)";
	draw.lineWidth = 1;
	draw.beginPath();
	draw.moveTo(textX + 268, 148);
	draw.lineTo(textX + 420, 148);
	draw.stroke();

	// A small cut diamond before the name, as in the reference.
	polygon(
		draw,
		[
			[textX + 20, 184],
			[textX + 40, 208],
			[textX + 20, 232],
			[textX, 208],
		],
		PALETTE.silver,
	);
	polygon(
		draw,
		[
			[textX + 20, 184],
			[textX + 40, 208],
			[textX + 20, 208],
		],
		PALETTE.grey,
	);
	drawText(draw, copy.name, textX + 58, 210, {
		size: 54,
		weight: 700,
		family: DISPLAY,
		colour: PALETTE.text,
		maxWidth: room - 58,
		minSize: 28,
	});

	// Member badge: a dark pill with a silver outline.
	const badgeY = 262;
	roundedRect(draw, textX, badgeY, 218, 42, 10);
	draw.fillStyle = "rgba(0, 0, 0, 0.55)";
	draw.fill();
	draw.strokeStyle = "rgba(255, 255, 255, 0.55)";
	draw.lineWidth = 1.5;
	draw.stroke();
	draw.beginPath();
	draw.arc(textX + 26, badgeY + 17, 6, 0, Math.PI * 2);
	draw.fillStyle = PALETTE.silver;
	draw.fill();
	roundedRect(draw, textX + 16, badgeY + 25, 20, 12, 6);
	draw.fill();
	drawText(draw, copy.position, textX + 48, badgeY + 22, {
		size: 22,
		weight: 600,
		colour: PALETTE.text,
		maxWidth: 160,
		minSize: 16,
	});

	drawText(draw, "SEJA BEM-VINDO", WIDTH - 56, 338, {
		size: 15,
		weight: 600,
		colour: PALETTE.muted,
		align: "right",
	});
	drawText(draw, "À COMUNIDADE", WIDTH - 56, 362, {
		size: 15,
		weight: 600,
		colour: PALETTE.muted,
		align: "right",
	});

	return toAttachment(canvas, "welcome.png", `Bem-vindo a ${data.serverName}: ${copy.name}, ${copy.position}`);
}
