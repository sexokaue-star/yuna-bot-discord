// Baixa yt-dlp e FFmpeg quando o host instala com --ignore-scripts (Render),
// para a música funcionar sem passo manual. Se já existirem, não baixa de novo.
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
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

function runs(path, flag) {
	try {
		return execFileSync(path, [flag], { encoding: "utf8", timeout: 60_000 }).split("\n")[0].trim();
	} catch {
		return null;
	}
}

if (!existsSync(ytdlp) || runs(ytdlp, "--version") === null) {
	const asset = assetFor();
	if (asset === null) throw new Error(`[music] sem yt-dlp pronto para ${process.platform} ${process.arch}`);
	console.log(`[music] baixando yt-dlp (${asset})...`);
	const response = await fetch(`https://github.com/yt-dlp/yt-dlp/releases/latest/download/${asset}`, {
		redirect: "follow",
		signal: AbortSignal.timeout(300_000),
	});
	if (!response.ok) throw new Error(`[music] GitHub respondeu ${String(response.status)} ao baixar o yt-dlp`);
	mkdirSync(join(root, "bin"), { recursive: true });
	const temporary = `${ytdlp}.download`;
	rmSync(temporary, { force: true });
	writeFileSync(temporary, Buffer.from(await response.arrayBuffer()));
	if (process.platform !== "win32") chmodSync(temporary, 0o755);
	if (runs(temporary, "--version") === null) {
		rmSync(temporary, { force: true });
		throw new Error("[music] yt-dlp baixado não executou neste host");
	}
	renameSync(temporary, ytdlp);
}

const ffmpeg = join(root, "node_modules", "ffmpeg-static", `ffmpeg${exe}`);
if (!existsSync(ffmpeg) || runs(ffmpeg, "-version") === null) {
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
	const version = runs(path, flag);
	if (version === null) throw new Error(`[music] ${label} não executou neste host: ${path}`);
	console.log(`[music] ${label} pronto: ${version}`);
}
