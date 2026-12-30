import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * Garante as fontes dos cartões antes do build. Os .woff2 são binários e nem sempre chegam
 * ao host pelo push, então quem estiver faltando é baixado do npm em versão fixada.
 * Emoji/CJK ficam com `fonts:fallback`, chamado só quando a pasta está incompleta.
 */

const FONTS = resolve(__dirname, "..", "assets", "fonts");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const shell = process.platform === "win32";

const PACKAGES: { spec: string; licence: string; files: string[] }[] = [
	{
		spec: "@fontsource/inter@5.2.5",
		licence: "OFL-Inter.txt",
		files: ["latin", "latin-ext", "cyrillic"].flatMap((subset) =>
			[500, 600, 700].map((weight) => `inter-${subset}-${String(weight)}-normal.woff2`),
		),
	},
	{
		spec: "@fontsource/space-grotesk@5.2.5",
		licence: "OFL-SpaceGrotesk.txt",
		files: ["space-grotesk-latin-700-normal.woff2", "space-grotesk-latin-ext-700-normal.woff2"],
	},
];

function unpack(spec: string, into: string, files: string[]): string {
	const packed = JSON.parse(
		execFileSync(npm, ["pack", spec, "--json", "--pack-destination", into], { encoding: "utf8", shell }),
	) as { filename: string }[];
	const tarball = packed[0]?.filename;
	if (tarball === undefined) throw new Error(`npm pack ${spec} não devolveu arquivo`);
	const folder = join(into, tarball.replace(/\.tgz$/, ""));
	mkdirSync(folder);
	execFileSync("tar", ["-xzf", join(into, tarball), "-C", folder, ...files.map((file) => `package/${file}`)]);
	rmSync(join(into, tarball));
	return join(folder, "package");
}

function ensureMainFonts(): void {
	mkdirSync(FONTS, { recursive: true });
	const missing = PACKAGES.filter((pkg) => pkg.files.some((file) => !existsSync(join(FONTS, file))));
	if (missing.length === 0) return;
	const work = mkdtempSync(join(tmpdir(), "kurova-fonts-"));
	try {
		for (const pkg of missing) {
			const root = unpack(pkg.spec, work, [...pkg.files.map((file) => `files/${file}`), "LICENSE"]);
			for (const file of pkg.files) copyFileSync(join(root, "files", file), join(FONTS, file));
			copyFileSync(join(root, "LICENSE"), join(FONTS, pkg.licence));
			console.log(`Fontes baixadas: ${pkg.spec}`);
		}
	} finally {
		rmSync(work, { recursive: true, force: true });
	}
}

function ensureFallbackFonts(): void {
	const directory = join(FONTS, "fallback");
	const needed = ["manifest.json", "twemoji.woff2", "noto-sans-jp.woff2", "noto-sans-kr.woff2", "noto-sans-sc.woff2"];
	if (needed.every((file) => existsSync(join(directory, file)))) return;
	console.log("Fontes de emoji/CJK faltando; gerando com fonts:fallback…");
	execFileSync(npm, ["run", "fonts:fallback"], { stdio: "inherit", shell, cwd: resolve(__dirname, "..") });
}

ensureMainFonts();
ensureFallbackFonts();
