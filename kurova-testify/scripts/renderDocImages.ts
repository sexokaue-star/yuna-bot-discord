import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import { type AttachmentBuilder } from "discord.js";
import { repoRoot } from "@core/paths";
import { renderBoardImage } from "@lib/canvas/boardCard.util";
import { renderRankCard } from "@lib/canvas/rankCard.util";
import { renderWelcomeCard } from "@lib/canvas/welcomeCard.util";

/** Draws the images the docs show from the bot's own renderers, with invented people, so no real account appears. */

const OUT = resolve(repoRoot(), "docs/images/bot");

function gradient(width: number, height: number, from: string, to: string): Buffer {
	const canvas = createCanvas(width, height);
	const ctx = canvas.getContext("2d");
	const fill = ctx.createLinearGradient(0, 0, width, height);
	fill.addColorStop(0, from);
	fill.addColorStop(1, to);
	ctx.fillStyle = fill;
	ctx.fillRect(0, 0, width, height);
	ctx.globalAlpha = 0.18;
	ctx.fillStyle = "#ffffff";
	ctx.beginPath();
	ctx.arc(width * 0.7, height * 0.3, Math.min(width, height) * 0.35, 0, Math.PI * 2);
	ctx.fill();
	return canvas.toBuffer("image/png");
}

const avatar = (from: string, to: string): string =>
	`data:image/png;base64,${gradient(128, 128, from, to).toString("base64")}`;

const PEOPLE = [
	{ name: "Nova", avatar: avatar("#f472b6", "#7c3aed") },
	{ name: "Juniper", avatar: avatar("#34d399", "#0f766e") },
	{ name: "Atlas", avatar: avatar("#60a5fa", "#1e3a8a") },
	{ name: "Marigold", avatar: avatar("#fbbf24", "#c2410c") },
	{ name: "Pixel", avatar: "" },
	{ name: "Echo", avatar: avatar("#a78bfa", "#312e81") },
	{ name: "Saffron", avatar: "" },
	{ name: "Orbit", avatar: avatar("#22d3ee", "#155e75") },
	{ name: "Bramble", avatar: avatar("#86efac", "#166534") },
	{ name: "Quill", avatar: "" },
] as const;

function save(name: string, data: Buffer): void {
	writeFileSync(resolve(OUT, name), data);
	console.log(`  ${name}  ${(data.length / 1024).toFixed(0)} KB`);
}

const bytesOf = (attachment: AttachmentBuilder): Buffer => attachment.attachment as Buffer;

async function main(): Promise<void> {
	mkdirSync(OUT, { recursive: true });

	save(
		"rank-card.png",
		bytesOf(
			await renderRankCard({
				displayName: "Nova",
				avatarUrl: PEOPLE[0].avatar,
				level: 24,
				rank: 3,
				xp: 18_420,
				progress: 1_310,
				needed: 2_000,
				multiplier: 1.5,
			}),
		),
	);

	const balances = [482_150, 391_002, 260_775, 198_340, 150_900, 121_480, 96_215, 74_030, 51_600, 33_125];
	save(
		"leaderboard.png",
		bytesOf(
			await renderBoardImage({
				theme: "levels",
				title: "Top members",
				subtitle: "Kurova Suporte · Ranked by XP",
				rows: PEOPLE.map((person, index) => ({
					rank: index + 1,
					displayName: person.name,
					avatarUrl: person.avatar,
					primary: (balances[index] ?? 0).toLocaleString("en-GB"),
					secondary: `Level ${30-index}`,
					you: index === 2,
				})),
				viewer: null,
				unranked: null,
				empty: "Nobody has XP here yet.",
				footer: "214 members ranked",
			}),
		),
	);

	save(
		"welcome-card.png",
		bytesOf(
			await renderWelcomeCard({
				displayName: "Juniper",
				avatarUrl: PEOPLE[1].avatar,
				serverName: "Testify HQ",
				memberCount: 1_284,
				background: gradient(1024, 450, "#1e1b4b", "#0f766e"),
			}),
		),
	);

}

main().catch((error: unknown) => {
	console.error(error);
	process.exit(1);
});
