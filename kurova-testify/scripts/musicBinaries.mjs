// Baixa yt-dlp e FFmpeg quando o host instala com --ignore-scripts (Render),
// para a música funcionar sem passo manual. Se já existirem, não baixa de novo.
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const exe = process.platform === "win32" ? ".exe" : "";

function assetFor() {
	if (process.platform === "darwin") return "yt-dlp_macos";
	if (process.platform === "win32") return process.arch === "arm64" ? "yt-dlp_arm64.exe" : "yt-dlp.exe";
	if (process.platform === "linux" && process.arch === "x64") return "yt-dlp_linux";
	if (process.platform === "linux" && process.arch === "arm64") return "yt-dlp_linux_aarch64";
	return null;
}

const ytdlp = join(root, "bin", `yt-dlp${exe}`);
if (!existsSync(ytdlp)) {
	const asset = assetFor();
	if (asset === null) throw new Error(`[music] sem yt-dlp pronto para ${process.platform} ${process.arch}`);
	console.log(`[music] baixando yt-dlp (${asset})...`);
	const response = await fetch(`https://github.com/yt-dlp/yt-dlp/releases/latest/download/${asset}`, {
		redirect: "follow",
		signal: AbortSignal.timeout(300_000),
	});
	if (!response.ok) throw new Error(`[music] GitHub respondeu ${String(response.status)} ao baixar o yt-dlp`);
	mkdirSync(join(root, "bin"), { recursive: true });
	writeFileSync(ytdlp, Buffer.from(await response.arrayBuffer()));
	if (process.platform !== "win32") chmodSync(ytdlp, 0o755);
}

const ffmpeg = join(root, "node_modules", "ffmpeg-static", `ffmpeg${exe}`);
if (!existsSync(ffmpeg)) {
	console.log("[music] baixando FFmpeg...");
	execFileSync(process.execPath, [join(root, "node_modules/ffmpeg-static/install.js")], {
		cwd: root,
		stdio: "inherit",
	});
}

for (const [label, path, flag] of [
	["yt-dlp", ytdlp, "--version"],
	["FFmpeg", ffmpeg, "-version"],
]) {
	if (!existsSync(path)) throw new Error(`[music] ${label} não foi baixado para ${path}`);
	const version = execFileSync(path, [flag], { encoding: "utf8" }).split("\n")[0].trim();
	console.log(`[music] ${label} pronto: ${version}`);
}
