import type { SKRSContext2D } from "@napi-rs/canvas";
import {
	FRAMES_FUNDO_ANIMADO,
	getBannerPronto,
	getDecoracao,
	type ShopItem,
	type ShopTheme,
} from "@lib/economy/shopCatalog.util";

/** The old shop art, drawn by code: theme banners, ready banners, avatar decorations and animated backgrounds. */

function rr(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, r: number | number[]) {
	const [tl = 0, tr = 0, br = 0, bl = 0] = Array.isArray(r) ? r : [r, r, r, r];
	ctx.beginPath();
	ctx.moveTo(x + tl, y);
	ctx.lineTo(x + w - tr, y);
	ctx.arcTo(x + w, y, x + w, y + tr, tr);
	ctx.lineTo(x + w, y + h - br);
	ctx.arcTo(x + w, y + h, x + w - br, y + h, br);
	ctx.lineTo(x + bl, y + h);
	ctx.arcTo(x, y + h, x, y + h - bl, bl);
	ctx.lineTo(x, y + tl);
	ctx.arcTo(x, y, x + tl, y, tl);
	ctx.closePath();
}

export { rr as shopRr };

export function desenharNuvens(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	cor = "rgba(255, 255, 255, 0.30)",
) {
	const nuvens = [
		{ cx: 0.18, cy: 0.3, s: 1.0 },
		{ cx: 0.55, cy: 0.18, s: 0.8 },
		{ cx: 0.82, cy: 0.38, s: 1.1 },
		{ cx: 0.35, cy: 0.62, s: 0.7 },
		{ cx: 0.68, cy: 0.72, s: 0.9 },
	];
	ctx.save();
	ctx.fillStyle = cor;
	for (const n of nuvens) {
		const cx = x + n.cx * w;
		const cy = y + n.cy * h;
		const s = n.s * Math.min(w, h) * 0.09;
		ctx.beginPath();
		ctx.ellipse(cx, cy, s * 1.6, s * 0.62, 0, 0, Math.PI * 2);
		ctx.ellipse(cx - s * 0.9, cy + s * 0.12, s * 0.9, s * 0.5, 0, 0, Math.PI * 2);
		ctx.ellipse(cx + s * 0.9, cy + s * 0.12, s * 0.9, s * 0.5, 0, 0, Math.PI * 2);
		ctx.ellipse(cx, cy - s * 0.35, s * 0.9, s * 0.55, 0, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.restore();
}

// '#8b5cf6' + 0.22 → 'rgba(139, 92, 246, 0.22)'. Sem isso, o chip
// lilás do /saldo ficaria roxo até no tema dourado.
export function hexParaRgba(hex: string, alpha: number | string) {
	const m = /^#?([0-9a-f]{6})$/i.exec(hex);
	if (!m) return `rgba(212, 212, 216, ${alpha})`;
	const n = parseInt(m[1] ?? "", 16);
	return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

// Mistura dois hex ('#a855f7' + branco 0.35 → roxo mais claro).
// Usada no gradiente da barra de XP com cor personalizada.
export function misturarHex(hex: string, outro: string, t: number) {
	const parse = (h: string): number[] => {
		const m = /^#?([0-9a-f]{6})$/i.exec(h);
		if (!m) return [212, 212, 212];
		const n = parseInt(m[1] ?? "", 16);
		return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
	};
	const a = parse(hex);
	const b = parse(outro);
	const c = a.map((v, i) => Math.round(v + ((b[i] ?? v) - v) * t));
	return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

// Veios da Obsidiana (mockup aprovado 2026-12-11): linhas diagonais
// finas, ondas horizontais discretas e pontos de brilho sobre o
// preto. Determinístico (sem aleatório) para o cartão não mudar a
// cada abertura. Quem chama recorta (clip) a área antes.
export function desenharVeios(ctx: SKRSContext2D, x: number, y: number, w: number, h: number) {
	ctx.save();
	ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
	ctx.lineWidth = 1.5;
	for (let i = -h; i < w; i += 72) {
		ctx.beginPath();
		ctx.moveTo(x + i, y + h);
		ctx.lineTo(x + i + h * 0.7, y);
		ctx.stroke();
	}
	ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
	for (let k = 0; k < 5; k += 1) {
		const baseY = y + (h / 5) * k + h / 10;
		ctx.beginPath();
		for (let px = 0; px <= w; px += 24) {
			const py = baseY + Math.sin((px / w) * Math.PI * 2 + k * 1.7) * 10;
			if (px === 0) ctx.moveTo(x + px, py);
			else ctx.lineTo(x + px, py);
		}
		ctx.stroke();
	}
	ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
	const pontos: [number, number][] = [
		[0.16, 0.28],
		[0.42, 0.16],
		[0.68, 0.38],
		[0.86, 0.22],
		[0.3, 0.72],
		[0.58, 0.84],
		[0.9, 0.66],
	];
	for (const [fx = 0, fy = 0] of pontos) {
		ctx.beginPath();
		ctx.arc(x + w * fx, y + h * fy, 2, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.restore();
}

// Banner do /perfil: gradiente vertical do tema + nuvens quando o
// tema tem (céu roxo) ou veios (obsidiana). Cantos arredondados.
export function desenharBannerTema(ctx: SKRSContext2D, tema: ShopTheme, x: number, y: number, w: number, h: number) {
	const grad = ctx.createLinearGradient(x, y, x, y + h);
	const stops = tema.banner.length > 1 ? tema.banner : [tema.acento, tema.acento2];
	stops.forEach((cor, i) => grad.addColorStop(i / (stops.length - 1), cor));
	ctx.fillStyle = grad;
	rr(ctx, x, y, w, h, 32);
	ctx.fill();
	if (tema.nuvens) {
		desenharNuvens(ctx, x, y, w, h, "rgba(255, 255, 255, 0.45)");
	}
	if (tema.veios) {
		ctx.save();
		rr(ctx, x, y, w, h, 32);
		ctx.clip();
		desenharVeios(ctx, x, y, w, h);
		ctx.restore();
	}
}

// Pseudo-aleatório determinístico (splitmix32) por índice + sal:
// a arte é idêntica a cada render, sem guardar estado.
function sementeCatalogo(i: number, sal = 0) {
	let z = (i * 0x9e3779b1 + sal * 0x85ebca6b) >>> 0;
	z = Math.imul(z ^ (z >>> 16), 0x21f0aaad) >>> 0;
	z = Math.imul(z ^ (z >>> 15), 0x735a2d97) >>> 0;
	return ((z ^ (z >>> 15)) >>> 0) / 4294967296;
}

function fundoGradiente(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	cores: string[],
	diagonal = true,
) {
	const grad = diagonal ? ctx.createLinearGradient(x, y, x + w, y + h) : ctx.createLinearGradient(x, y, x, y + h);
	cores.forEach((cor, i) => grad.addColorStop(cores.length > 1 ? i / (cores.length - 1) : 0, cor));
	ctx.fillStyle = grad;
	ctx.fillRect(x, y, w, h);
}

function brilhoRadial(ctx: SKRSContext2D, cx: number, cy: number, r: number, cor: string) {
	const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
	grad.addColorStop(0, cor);
	grad.addColorStop(1, "rgba(0, 0, 0, 0)");
	ctx.fillStyle = grad;
	ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

// Estrela de 4 pontas (brilho), centrada em cx,cy com raio r.
function estrela4(ctx: SKRSContext2D, cx: number, cy: number, r: number, cor: string) {
	ctx.save();
	ctx.fillStyle = cor;
	ctx.beginPath();
	ctx.moveTo(cx, cy - r);
	ctx.quadraticCurveTo(cx, cy, cx + r, cy);
	ctx.quadraticCurveTo(cx, cy, cx, cy + r);
	ctx.quadraticCurveTo(cx, cy, cx - r, cy);
	ctx.quadraticCurveTo(cx, cy, cx, cy - r);
	ctx.fill();
	ctx.restore();
}

function pontosEstrelas(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	n: number,
	sal: number,
	cor = "rgba(255, 255, 255, 0.8)",
) {
	ctx.save();
	for (let i = 0; i < n; i += 1) {
		const px = x + sementeCatalogo(i, sal) * w;
		const py = y + sementeCatalogo(i, sal + 1) * h;
		const r = 1 + sementeCatalogo(i, sal + 2) * 2.2;
		ctx.globalAlpha = 0.25 + sementeCatalogo(i, sal + 3) * 0.75;
		ctx.fillStyle = cor;
		ctx.beginPath();
		ctx.arc(px, py, r, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.restore();
}

// Coração centrado em cx,cy, largura ~2r.
function coracao(ctx: SKRSContext2D, cx: number, cy: number, r: number, cor: string) {
	ctx.save();
	ctx.fillStyle = cor;
	ctx.beginPath();
	ctx.moveTo(cx, cy + r * 0.85);
	ctx.bezierCurveTo(cx - r * 1.25, cy + r * 0.1, cx - r * 0.72, cy - r * 0.95, cx, cy - r * 0.3);
	ctx.bezierCurveTo(cx + r * 0.72, cy - r * 0.95, cx + r * 1.25, cy + r * 0.1, cx, cy + r * 0.85);
	ctx.fill();
	ctx.restore();
}

// Raio (relâmpago) centrado em cx,cy, altura 2r, inclinado por `lado`.
function raio(ctx: SKRSContext2D, cx: number, cy: number, r: number, cor: string, lado = 1) {
	ctx.save();
	ctx.fillStyle = cor;
	ctx.beginPath();
	ctx.moveTo(cx + lado * r * 0.28, cy - r);
	ctx.lineTo(cx - lado * r * 0.42, cy + r * 0.12);
	ctx.lineTo(cx - lado * r * 0.02, cy + r * 0.12);
	ctx.lineTo(cx - lado * r * 0.28, cy + r);
	ctx.lineTo(cx + lado * r * 0.48, cy - r * 0.18);
	ctx.lineTo(cx + lado * r * 0.06, cy - r * 0.18);
	ctx.closePath();
	ctx.fill();
	ctx.restore();
}

// Chama com base em (cx, baseY), altura h, largura ~0.72h.
function chama(ctx: SKRSContext2D, cx: number, baseY: number, h: number, cor: string) {
	const w = h * 0.36;
	ctx.save();
	ctx.fillStyle = cor;
	ctx.beginPath();
	ctx.moveTo(cx, baseY - h);
	ctx.bezierCurveTo(cx + w * 0.9, baseY - h * 0.55, cx + w, baseY - h * 0.25, cx + w * 0.55, baseY);
	ctx.lineTo(cx - w * 0.55, baseY);
	ctx.bezierCurveTo(cx - w, baseY - h * 0.25, cx - w * 0.7, baseY - h * 0.6, cx, baseY - h);
	ctx.fill();
	ctx.restore();
}

// Coroa centrada em cx,cy, largura 2r (pontas para cima, base reta).
function coroa(ctx: SKRSContext2D, cx: number, cy: number, r: number, cor: string, corGema = "#ef4444") {
	ctx.save();
	ctx.fillStyle = cor;
	ctx.beginPath();
	ctx.moveTo(cx - r, cy + r * 0.62);
	ctx.lineTo(cx - r * 1.05, cy - r * 0.55);
	ctx.lineTo(cx - r * 0.45, cy + r * 0.05);
	ctx.lineTo(cx, cy - r * 0.85);
	ctx.lineTo(cx + r * 0.45, cy + r * 0.05);
	ctx.lineTo(cx + r * 1.05, cy - r * 0.55);
	ctx.lineTo(cx + r, cy + r * 0.62);
	ctx.closePath();
	ctx.fill();
	// Bolinhas nas pontas + faixa da base + gema central.
	for (const [fx = 0, fy = 0] of [
		[-1.05, -0.62],
		[0, -0.95],
		[1.05, -0.62],
	]) {
		ctx.beginPath();
		ctx.arc(cx + fx * r, cy + fy * r, Math.max(2, r * 0.13), 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.fillRect(cx - r, cy + r * 0.68, r * 2, Math.max(2, r * 0.2));
	if (r >= 16) {
		ctx.fillStyle = corGema;
		ctx.beginPath();
		ctx.arc(cx, cy + r * 0.34, r * 0.16, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.restore();
}

// Diamante facetado centrado em cx,cy, largura 2r.
function diamante(ctx: SKRSContext2D, cx: number, cy: number, r: number, cor: string) {
	ctx.save();
	ctx.fillStyle = cor;
	ctx.beginPath();
	ctx.moveTo(cx - r, cy - r * 0.35);
	ctx.lineTo(cx - r * 0.45, cy - r * 0.85);
	ctx.lineTo(cx + r * 0.45, cy - r * 0.85);
	ctx.lineTo(cx + r, cy - r * 0.35);
	ctx.lineTo(cx, cy + r);
	ctx.closePath();
	ctx.fill();
	ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
	ctx.lineWidth = Math.max(1, r * 0.09);
	ctx.beginPath();
	ctx.moveTo(cx - r, cy - r * 0.35);
	ctx.lineTo(cx + r, cy - r * 0.35);
	ctx.moveTo(cx - r * 0.45, cy - r * 0.85);
	ctx.lineTo(cx, cy - r * 0.35);
	ctx.lineTo(cx + r * 0.45, cy - r * 0.85);
	ctx.moveTo(cx, cy - r * 0.35);
	ctx.lineTo(cx, cy + r);
	ctx.stroke();
	ctx.restore();
}

// Asa aberta para o lado `lado` (-1 esquerda, 1 direita), raiz em
// (cx,cy), alcance ~1.15r para fora e penas em leque.
function asa(ctx: SKRSContext2D, cx: number, cy: number, r: number, cor: string, lado: number) {
	ctx.save();
	ctx.fillStyle = cor;
	const penas = r < 30 ? 3 : 5;
	for (let i = 0; i < penas; i += 1) {
		const t = i / (penas - 1 || 1);
		const alcance = r * (1.25 - t * 0.4);
		const pontaX = cx + lado * alcance;
		const pontaY = cy - r * 0.95 + t * r * 1.2;
		const largura = r * (0.3 - t * 0.06);
		ctx.beginPath();
		ctx.moveTo(cx, cy - r * 0.18 + t * r * 0.34);
		ctx.quadraticCurveTo(cx + lado * alcance * 0.55, pontaY - largura, pontaX, pontaY);
		ctx.quadraticCurveTo(cx + lado * alcance * 0.5, pontaY + largura * 0.9, cx, cy + r * 0.05 + t * r * 0.34);
		ctx.closePath();
		ctx.globalAlpha = 0.92 - t * 0.14;
		ctx.fill();
	}
	ctx.restore();
}

// ---- Artes dos banners prontos (cada uma recortada pelo chamador) ----

type ArteBanner = (ctx: SKRSContext2D, x: number, y: number, w: number, h: number) => void;

const ARTES_BANNER: Record<string, ArteBanner> = {
	"ondas-neon": (ctx, x, y, w, h) => {
		fundoGradiente(ctx, x, y, w, h, ["#0b0618", "#000000"]);
		const cores = ["rgba(168, 85, 247, 0.85)", "rgba(34, 211, 238, 0.75)", "rgba(236, 72, 153, 0.65)"];
		cores.forEach((cor, k) => {
			ctx.save();
			ctx.strokeStyle = cor;
			ctx.lineWidth = Math.max(3, h * 0.022);
			ctx.shadowColor = cor;
			ctx.shadowBlur = 18;
			for (let linha = 0; linha < 3; linha += 1) {
				const baseY = y + h * (0.3 + k * 0.2 + linha * 0.055);
				ctx.globalAlpha = 1 - linha * 0.3;
				ctx.beginPath();
				for (let px = 0; px <= w; px += 16) {
					const py = baseY + Math.sin((px / w) * Math.PI * 3 + k * 1.4) * h * 0.11;
					if (px === 0) ctx.moveTo(x + px, py);
					else ctx.lineTo(x + px, py);
				}
				ctx.stroke();
			}
			ctx.restore();
		});
		pontosEstrelas(ctx, x, y, w, h * 0.5, 26, 11);
	},
	"grade-noturna": (ctx, x, y, w, h) => {
		fundoGradiente(ctx, x, y, w, h, ["#020617", "#0a1128", "#000000"], false);
		const horizonte = y + h * 0.58;
		brilhoRadial(ctx, x + w / 2, horizonte, w * 0.55, "rgba(59, 130, 246, 0.35)");
		// Sol listrado sobre o horizonte.
		ctx.save();
		ctx.beginPath();
		ctx.arc(x + w / 2, horizonte, h * 0.34, Math.PI, 0);
		ctx.closePath();
		ctx.clip();
		const grad = ctx.createLinearGradient(x, horizonte - h * 0.34, x, horizonte);
		grad.addColorStop(0, "#38bdf8");
		grad.addColorStop(1, "#1d4ed8");
		ctx.fillStyle = grad;
		ctx.fillRect(x, horizonte - h * 0.34, w, h * 0.34);
		ctx.fillStyle = "rgba(2, 6, 23, 0.85)";
		for (let i = 0; i < 4; i += 1) {
			ctx.fillRect(x, horizonte - h * (0.05 + i * 0.075), w, h * 0.022 + i * 2);
		}
		ctx.restore();
		// Grade em perspectiva abaixo do horizonte.
		ctx.save();
		ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
		ctx.lineWidth = 2;
		for (let i = -8; i <= 8; i += 1) {
			ctx.beginPath();
			ctx.moveTo(x + w / 2 + i * w * 0.035, horizonte);
			ctx.lineTo(x + w / 2 + i * w * 0.14, y + h);
			ctx.stroke();
		}
		for (let i = 0; i < 6; i += 1) {
			const t = (i / 5) ** 1.7;
			const gy = horizonte + t * (h * 0.42);
			ctx.beginPath();
			ctx.moveTo(x, gy);
			ctx.lineTo(x + w, gy);
			ctx.stroke();
		}
		ctx.restore();
		pontosEstrelas(ctx, x, y, w, h * 0.5, 40, 21);
	},
	eclipse: (ctx, x, y, w, h) => {
		fundoGradiente(ctx, x, y, w, h, ["#050505", "#000000"]);
		const cx = x + w * 0.68;
		const cy = y + h * 0.46;
		const r = h * 0.34;
		brilhoRadial(ctx, cx, cy, r * 2.6, "rgba(251, 191, 36, 0.30)");
		ctx.save();
		ctx.strokeStyle = "rgba(253, 224, 171, 0.9)";
		ctx.lineWidth = Math.max(3, h * 0.02);
		ctx.shadowColor = "rgba(251, 191, 36, 0.9)";
		ctx.shadowBlur = 26;
		ctx.beginPath();
		ctx.arc(cx, cy, r, 0, Math.PI * 2);
		ctx.stroke();
		ctx.restore();
		ctx.fillStyle = "#000000";
		ctx.beginPath();
		ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
		ctx.fill();
		// Faíscas da coroa solar.
		for (let i = 0; i < 14; i += 1) {
			const ang = (i / 14) * Math.PI * 2 + sementeCatalogo(i, 31) * 0.3;
			const r1 = r + 4;
			const r2 = r + h * (0.05 + sementeCatalogo(i, 32) * 0.09);
			ctx.save();
			ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
			ctx.lineWidth = 2.5;
			ctx.beginPath();
			ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
			ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
			ctx.stroke();
			ctx.restore();
		}
		pontosEstrelas(ctx, x, y, w, h, 55, 33);
	},
	"lua-carmesim": (ctx, x, y, w, h) => {
		fundoGradiente(ctx, x, y, w, h, ["#160409", "#000000"], false);
		const cx = x + w * 0.74;
		const cy = y + h * 0.42;
		const r = h * 0.32;
		brilhoRadial(ctx, cx, cy, r * 2.8, "rgba(220, 38, 38, 0.32)");
		const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
		grad.addColorStop(0, "#f87171");
		grad.addColorStop(0.6, "#dc2626");
		grad.addColorStop(1, "#7f1d1d");
		ctx.fillStyle = grad;
		ctx.beginPath();
		ctx.arc(cx, cy, r, 0, Math.PI * 2);
		ctx.fill();
		// Crateras discretas.
		ctx.fillStyle = "rgba(69, 10, 10, 0.35)";
		for (const [fx = 0, fy = 0, fr = 0] of [
			[-0.3, -0.15, 0.16],
			[0.25, 0.3, 0.2],
			[0.4, -0.35, 0.11],
			[-0.05, 0.45, 0.12],
		]) {
			ctx.beginPath();
			ctx.arc(cx + fx * r, cy + fy * r, fr * r, 0, Math.PI * 2);
			ctx.fill();
		}
		// Nuvens escuras cruzando a base.
		ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
		for (let i = 0; i < 7; i += 1) {
			const nx = x + sementeCatalogo(i, 41) * w;
			const ny = y + h * (0.68 + sementeCatalogo(i, 42) * 0.24);
			const nr = h * (0.16 + sementeCatalogo(i, 43) * 0.2);
			ctx.beginPath();
			ctx.ellipse(nx, ny, nr * 1.9, nr * 0.55, 0, 0, Math.PI * 2);
			ctx.fill();
		}
		pontosEstrelas(ctx, x, y, w, h * 0.6, 34, 44);
	},
	"aurora-verde": (ctx, x, y, w, h) => {
		fundoGradiente(ctx, x, y, w, h, ["#02120a", "#000000"], false);
		const faixas: [string, number, number][] = [
			["rgba(34, 197, 94, 0.50)", 0.16, 0],
			["rgba(45, 212, 191, 0.42)", 0.3, 1.6],
			["rgba(132, 204, 22, 0.30)", 0.44, 3.1],
		];
		for (const [cor = "", fy = 0, fase = 0] of faixas) {
			ctx.save();
			ctx.fillStyle = cor;
			ctx.shadowColor = cor;
			ctx.shadowBlur = 30;
			ctx.beginPath();
			for (let px = 0; px <= w; px += 16) {
				const py = y + h * fy + Math.sin((px / w) * Math.PI * 2.2 + fase) * h * 0.09;
				if (px === 0) ctx.moveTo(x + px, py);
				else ctx.lineTo(x + px, py);
			}
			for (let px = w; px >= 0; px -= 16) {
				const py = y + h * (fy + 0.2) + Math.sin((px / w) * Math.PI * 2.2 + fase + 0.5) * h * 0.09;
				ctx.lineTo(x + px, py);
			}
			ctx.closePath();
			ctx.fill();
			ctx.restore();
		}
		// Silhueta de montanhas na base.
		ctx.fillStyle = "#000000";
		ctx.beginPath();
		ctx.moveTo(x, y + h);
		const picos = [0.78, 0.62, 0.82, 0.58, 0.76, 0.66, 0.84];
		picos.forEach((fy, i) => ctx.lineTo(x + (w / (picos.length - 1)) * i, y + h * fy));
		ctx.lineTo(x + w, y + h);
		ctx.closePath();
		ctx.fill();
		pontosEstrelas(ctx, x, y, w, h * 0.55, 45, 51);
	},
	"oceano-profundo": (ctx, x, y, w, h) => {
		fundoGradiente(ctx, x, y, w, h, ["#082f49", "#020617"], false);
		// Feixes de luz descendo da superfície.
		ctx.save();
		ctx.fillStyle = "rgba(125, 211, 252, 0.13)";
		for (const fx of [0.18, 0.42, 0.66, 0.88]) {
			ctx.beginPath();
			ctx.moveTo(x + w * fx, y);
			ctx.lineTo(x + w * (fx + 0.07), y);
			ctx.lineTo(x + w * (fx + 0.2), y + h);
			ctx.lineTo(x + w * (fx + 0.02), y + h);
			ctx.closePath();
			ctx.fill();
		}
		ctx.restore();
		// Bolhas subindo.
		ctx.save();
		for (let i = 0; i < 42; i += 1) {
			const bx = x + sementeCatalogo(i, 61) * w;
			const by = y + sementeCatalogo(i, 62) * h;
			const br = 2 + sementeCatalogo(i, 63) * h * 0.035;
			ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
			ctx.lineWidth = 1.6;
			ctx.beginPath();
			ctx.arc(bx, by, br, 0, Math.PI * 2);
			ctx.stroke();
			ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
			ctx.beginPath();
			ctx.arc(bx - br * 0.35, by - br * 0.35, Math.max(1, br * 0.22), 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.restore();
		// Ondas na base.
		ctx.save();
		ctx.strokeStyle = "rgba(34, 211, 238, 0.5)";
		ctx.lineWidth = 3;
		for (let k = 0; k < 3; k += 1) {
			ctx.globalAlpha = 0.8 - k * 0.25;
			ctx.beginPath();
			for (let px = 0; px <= w; px += 16) {
				const py = y + h * (0.82 + k * 0.06) + Math.sin((px / w) * Math.PI * 4 + k) * h * 0.025;
				if (px === 0) ctx.moveTo(x + px, py);
				else ctx.lineTo(x + px, py);
			}
			ctx.stroke();
		}
		ctx.restore();
	},
	brasas: (ctx, x, y, w, h) => {
		fundoGradiente(ctx, x, y, w, h, ["#0c0402", "#000000"], false);
		brilhoRadial(ctx, x + w / 2, y + h * 1.05, w * 0.6, "rgba(234, 88, 12, 0.40)");
		// Chamas na base.
		const coresChama = ["rgba(194, 65, 12, 0.85)", "rgba(234, 88, 12, 0.85)", "rgba(251, 146, 60, 0.9)"];
		for (let i = 0; i < 16; i += 1) {
			const fx = x + (i / 15) * w + (sementeCatalogo(i, 71) - 0.5) * w * 0.03;
			const fh = h * (0.3 + sementeCatalogo(i, 72) * 0.34);
			chama(ctx, fx, y + h + 4, fh, coresChama[i % 3] ?? "rgba(234, 88, 12, 0.85)");
		}
		for (let i = 0; i < 10; i += 1) {
			const fx = x + (i / 9) * w;
			chama(ctx, fx, y + h + 4, h * (0.16 + sementeCatalogo(i, 73) * 0.16), "rgba(253, 224, 71, 0.85)");
		}
		// Brasas voando.
		ctx.save();
		for (let i = 0; i < 46; i += 1) {
			const px = x + sementeCatalogo(i, 74) * w;
			const py = y + sementeCatalogo(i, 75) * h * 0.8;
			ctx.globalAlpha = 0.35 + sementeCatalogo(i, 76) * 0.65;
			ctx.fillStyle = i % 3 === 0 ? "#fde047" : "#fb923c";
			ctx.beginPath();
			ctx.arc(px, py, 1.4 + sementeCatalogo(i, 77) * 2.6, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.restore();
	},
	cristais: (ctx, x, y, w, h) => {
		fundoGradiente(ctx, x, y, w, h, ["#0a0a1a", "#000000"]);
		brilhoRadial(ctx, x + w * 0.5, y + h * 0.75, w * 0.5, "rgba(34, 211, 238, 0.22)");
		const cores = [
			"rgba(34, 211, 238, 0.75)",
			"rgba(168, 85, 247, 0.70)",
			"rgba(56, 189, 248, 0.65)",
			"rgba(232, 121, 249, 0.55)",
		];
		// Cristais apontando para cima a partir da base.
		for (let i = 0; i < 11; i += 1) {
			const cx = x + (i / 10) * w + (sementeCatalogo(i, 81) - 0.5) * w * 0.04;
			const ch = h * (0.42 + sementeCatalogo(i, 82) * 0.48);
			const cw = h * (0.1 + sementeCatalogo(i, 83) * 0.07);
			const inclinacao = (sementeCatalogo(i, 84) - 0.5) * cw * 1.6;
			const cor = cores[i % cores.length] ?? "rgba(34, 211, 238, 0.75)";
			ctx.save();
			ctx.fillStyle = cor;
			ctx.beginPath();
			ctx.moveTo(cx - cw / 2, y + h);
			ctx.lineTo(cx + inclinacao, y + h - ch);
			ctx.lineTo(cx + cw / 2, y + h);
			ctx.closePath();
			ctx.fill();
			// Faceta clara.
			ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
			ctx.beginPath();
			ctx.moveTo(cx, y + h);
			ctx.lineTo(cx + inclinacao, y + h - ch);
			ctx.lineTo(cx + cw / 2, y + h);
			ctx.closePath();
			ctx.fill();
			ctx.restore();
		}
		for (let i = 0; i < 9; i += 1) {
			estrela4(
				ctx,
				x + sementeCatalogo(i, 85) * w,
				y + sementeCatalogo(i, 86) * h * 0.55,
				5 + sementeCatalogo(i, 87) * 7,
				"rgba(255, 255, 255, 0.85)",
			);
		}
	},
	nebulosa: (ctx, x, y, w, h) => {
		fundoGradiente(ctx, x, y, w, h, ["#0d0518", "#000000"]);
		const nuvens: [number, number, number, string][] = [
			[0.28, 0.42, 0.42, "rgba(147, 51, 234, 0.42)"],
			[0.62, 0.3, 0.38, "rgba(236, 72, 153, 0.34)"],
			[0.82, 0.62, 0.34, "rgba(59, 130, 246, 0.34)"],
			[0.45, 0.72, 0.36, "rgba(168, 85, 247, 0.30)"],
			[0.12, 0.78, 0.28, "rgba(14, 165, 233, 0.26)"],
		];
		for (const [fx = 0, fy = 0, fr = 0, cor = ""] of nuvens) {
			brilhoRadial(ctx, x + w * fx, y + h * fy, h * fr * 1.7, cor);
		}
		pontosEstrelas(ctx, x, y, w, h, 90, 91);
		for (let i = 0; i < 7; i += 1) {
			estrela4(
				ctx,
				x + sementeCatalogo(i, 92) * w,
				y + sementeCatalogo(i, 93) * h,
				6 + sementeCatalogo(i, 94) * 8,
				"rgba(255, 255, 255, 0.9)",
			);
		}
	},
	"ouro-rachado": (ctx, x, y, w, h) => {
		fundoGradiente(ctx, x, y, w, h, ["#0d0a02", "#000000"]);
		brilhoRadial(ctx, x + w * 0.5, y + h * 0.5, w * 0.45, "rgba(217, 119, 6, 0.18)");
		// Rachaduras douradas a partir de pontos de impacto.
		const impactos: [number, number][] = [
			[0.24, 0.38],
			[0.58, 0.62],
			[0.84, 0.3],
		];
		impactos.forEach(([fx = 0, fy = 0], idx) => {
			const cx = x + w * fx;
			const cy = y + h * fy;
			for (let i = 0; i < 9; i += 1) {
				let px = cx;
				let py = cy;
				let ang = (i / 9) * Math.PI * 2 + sementeCatalogo(i, 101 + idx) * 0.6;
				ctx.save();
				ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
				ctx.lineWidth = 2.4;
				ctx.shadowColor = "rgba(245, 158, 11, 0.8)";
				ctx.shadowBlur = 8;
				ctx.beginPath();
				ctx.moveTo(px, py);
				const passos = 4 + Math.floor(sementeCatalogo(i, 105 + idx) * 3);
				for (let p = 0; p < passos; p += 1) {
					const passo = h * (0.07 + sementeCatalogo(i * 7 + p, 110 + idx) * 0.09);
					px += Math.cos(ang) * passo;
					py += Math.sin(ang) * passo * 0.7;
					ctx.lineTo(px, py);
					ang += (sementeCatalogo(i * 13 + p, 120 + idx) - 0.5) * 0.9;
				}
				ctx.stroke();
				ctx.restore();
			}
			ctx.fillStyle = "#fde68a";
			ctx.beginPath();
			ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
			ctx.fill();
		});
		// Pó de ouro.
		ctx.save();
		for (let i = 0; i < 36; i += 1) {
			ctx.globalAlpha = 0.25 + sementeCatalogo(i, 131) * 0.7;
			ctx.fillStyle = "#fbbf24";
			ctx.beginPath();
			ctx.arc(
				x + sementeCatalogo(i, 132) * w,
				y + sementeCatalogo(i, 133) * h,
				1.2 + sementeCatalogo(i, 134) * 2,
				0,
				Math.PI * 2,
			);
			ctx.fill();
		}
		ctx.restore();
	},
	tempestade: (ctx, x, y, w, h) => {
		fundoGradiente(ctx, x, y, w, h, ["#0b1220", "#000000"], false);
		// Nuvens de chuva no topo.
		ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
		for (let i = 0; i < 9; i += 1) {
			const nx = x + (i / 8) * w;
			const ny = y + h * (0.02 + sementeCatalogo(i, 141) * 0.1);
			const nr = h * (0.2 + sementeCatalogo(i, 142) * 0.14);
			ctx.beginPath();
			ctx.ellipse(nx, ny, nr * 1.7, nr * 0.72, 0, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.fillStyle = "rgba(71, 85, 105, 0.55)";
		for (let i = 0; i < 7; i += 1) {
			const nx = x + (i / 6) * w;
			ctx.beginPath();
			ctx.ellipse(nx, y + h * 0.16, h * 0.3, h * 0.11, 0, 0, Math.PI * 2);
			ctx.fill();
		}
		// Chuva inclinada.
		ctx.save();
		ctx.strokeStyle = "rgba(147, 197, 253, 0.45)";
		ctx.lineWidth = 2;
		for (let i = 0; i < 60; i += 1) {
			const px = x + sementeCatalogo(i, 143) * w;
			const py = y + h * 0.22 + sementeCatalogo(i, 144) * h * 0.72;
			const comp = h * (0.06 + sementeCatalogo(i, 145) * 0.06);
			ctx.beginPath();
			ctx.moveTo(px, py);
			ctx.lineTo(px - comp * 0.35, py + comp);
			ctx.stroke();
		}
		ctx.restore();
		// Raios principais.
		for (const [fx = 0, escala = 0] of [
			[0.3, 1],
			[0.66, 0.78],
			[0.88, 0.55],
		]) {
			ctx.save();
			ctx.shadowColor = "rgba(253, 224, 71, 0.9)";
			ctx.shadowBlur = 24;
			raio(ctx, x + w * fx, y + h * 0.58, h * 0.34 * escala, "#fde047", 1);
			ctx.restore();
		}
	},
	"coroa-negra": (ctx, x, y, w, h) => {
		fundoGradiente(ctx, x, y, w, h, ["#050505", "#000000"]);
		const cx = x + w * 0.5;
		const cy = y + h * 0.48;
		brilhoRadial(ctx, cx, cy, h * 0.85, "rgba(245, 158, 11, 0.28)");
		// Anel fino atrás da coroa.
		ctx.save();
		ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.arc(cx, cy, h * 0.4, 0, Math.PI * 2);
		ctx.stroke();
		ctx.restore();
		ctx.save();
		ctx.shadowColor = "rgba(245, 158, 11, 0.75)";
		ctx.shadowBlur = 26;
		coroa(ctx, cx, cy, h * 0.3, "#f59e0b");
		ctx.restore();
		// Linhas diagonais discretas + pó dourado.
		ctx.save();
		ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
		ctx.lineWidth = 2;
		for (let i = -h; i < w; i += 72) {
			ctx.beginPath();
			ctx.moveTo(x + i, y + h);
			ctx.lineTo(x + i + h * 0.7, y);
			ctx.stroke();
		}
		ctx.restore();
		pontosEstrelas(ctx, x, y, w, h, 30, 151, "rgba(253, 224, 171, 0.9)");
	},
};

// Desenha o banner pronto (item do catálogo ou id) na área x,y,w,h
// com cantos arredondados, como o banner do tema (raio 32). O item
// grátis 'tema' desenha um preto neutro (prévia); id inválido não
// desenha nada. Devolve true se desenhou.
export function desenharBannerPronto(
	ctx: SKRSContext2D,
	banner: string | ShopItem | null | undefined,
	x: number,
	y: number,
	w: number,
	h: number,
) {
	const item = typeof banner === "string" ? getBannerPronto(banner) : getBannerPronto(banner?.id);
	if (!item) return false;
	ctx.save();
	rr(ctx, x, y, w, h, 32);
	ctx.clip();
	if (item.id === "tema") {
		fundoGradiente(ctx, x, y, w, h, ["#171717", "#050505"], false);
	} else {
		ARTES_BANNER[item.id]?.(ctx, x, y, w, h);
	}
	ctx.restore();
	return true;
}

// ---- Decorações (molduras ao redor do avatar) ----
// Centro cx,cy, raio r do avatar. Legível em r=105 (/perfil) e
// r=20 (/saldo): abaixo de r=30 cada moldura simplifica (menos
// peças, traços proporcionais). `tema` é o tema equipado (opcional):
// o anel duplo usa os acentos dele; as outras têm cor própria.
export function desenharDecoracao(
	ctx: SKRSContext2D,
	decoracaoId: string | null | undefined,
	cx: number,
	cy: number,
	r: number,
	tema: ShopTheme | null | undefined,
) {
	const item = getDecoracao(decoracaoId);
	if (!item || item.id === "nenhuma" || !(r > 0)) return false;
	const pequeno = r < 30;
	const acento = typeof tema?.acento === "string" ? tema.acento : "#e5e5e5";
	const acento2 = typeof tema?.acento2 === "string" ? tema.acento2 : "#a3a3a3";
	ctx.save();
	switch (item.id) {
		case "anel-duplo": {
			ctx.strokeStyle = acento;
			ctx.lineWidth = Math.max(2, r * 0.055);
			ctx.beginPath();
			ctx.arc(cx, cy, r + Math.max(3, r * 0.07), 0, Math.PI * 2);
			ctx.stroke();
			ctx.strokeStyle = acento2;
			ctx.lineWidth = Math.max(1.5, r * 0.035);
			ctx.beginPath();
			ctx.arc(cx, cy, r + Math.max(7, r * 0.16), 0, Math.PI * 2);
			ctx.stroke();
			if (!pequeno) {
				for (let i = 0; i < 4; i += 1) {
					const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
					const rr2 = r + r * 0.115;
					ctx.fillStyle = acento;
					ctx.beginPath();
					ctx.arc(cx + Math.cos(ang) * rr2, cy + Math.sin(ang) * rr2, r * 0.045, 0, Math.PI * 2);
					ctx.fill();
				}
			}
			break;
		}
		case "estrelas": {
			const n = pequeno ? 4 : 8;
			for (let i = 0; i < n; i += 1) {
				const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
				const dist = r + Math.max(5, r * 0.1);
				const tam = pequeno ? r * 0.3 : r * (i % 2 === 0 ? 0.17 : 0.12);
				estrela4(ctx, cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, tam, "#fbbf24");
			}
			break;
		}
		case "coracoes": {
			const posicoes: [number, number][] = pequeno
				? [
						[-0.85, -0.62],
						[0.85, -0.62],
						[0, 1.02],
					]
				: [
						[-0.95, -0.45],
						[0.95, -0.45],
						[-0.72, 0.72],
						[0.72, 0.72],
						[0, -1.08],
						[0, 1.08],
					];
			posicoes.forEach(([fx = 0, fy = 0], i) => {
				const tam = pequeno ? r * 0.34 : r * (i % 2 === 0 ? 0.19 : 0.15);
				coracao(ctx, cx + fx * r, cy + fy * r, tam, i % 2 === 0 ? "#ec4899" : "#f472b6");
			});
			break;
		}
		case "raios": {
			const tam = pequeno ? r * 0.62 : r * 0.42;
			ctx.save();
			ctx.shadowColor = "rgba(253, 224, 71, 0.8)";
			ctx.shadowBlur = pequeno ? 4 : 12;
			raio(ctx, cx - r * 1.04, cy, tam, "#fde047", -1);
			raio(ctx, cx + r * 1.04, cy, tam, "#fde047", 1);
			if (!pequeno) {
				raio(ctx, cx - r * 0.78, cy - r * 0.82, r * 0.26, "#facc15", -1);
				raio(ctx, cx + r * 0.78, cy - r * 0.82, r * 0.26, "#facc15", 1);
			}
			ctx.restore();
			break;
		}
		case "chamas": {
			const n: number = pequeno ? 5 : 9;
			for (let i = 0; i < n; i += 1) {
				const t = n === 1 ? 0.5 : i / (n - 1);
				const ang = Math.PI * (0.08 + t * 0.84); // arco inferior
				const fx = cx + Math.cos(ang) * r * 0.98;
				const baseY = cy + Math.sin(ang) * r * 0.98;
				const fh = (pequeno ? r * 0.78 : r * 0.46) * (0.65 + Math.sin(t * Math.PI) * 0.55);
				// Base fora do círculo: a chama abraça o avatar por baixo,
				// só a ponta encosta no anel.
				chama(ctx, fx, baseY + fh * 0.78, fh, i % 2 === 0 ? "rgba(234, 88, 12, 0.92)" : "rgba(251, 146, 60, 0.92)");
			}
			if (!pequeno) {
				chama(ctx, cx, cy + r * 1.24, r * 0.34, "rgba(253, 224, 71, 0.9)");
			}
			break;
		}
		case "asas": {
			// Raiz da asa encostada no avatar; penas para fora (alcance
			// total ~1.5r, sem sair do cartão no /perfil nem no /saldo).
			const escalaAsa = pequeno ? r * 0.7 : r * 0.55;
			const raizAsa = pequeno ? r * 0.75 : r * 0.85;
			asa(ctx, cx - raizAsa, cy, escalaAsa, "#e5e7eb", -1);
			asa(ctx, cx + raizAsa, cy, escalaAsa, "#e5e7eb", 1);
			break;
		}
		case "diamantes": {
			const posicoes: [number, number][] = pequeno
				? [
						[-0.88, -0.88],
						[0.88, -0.88],
						[-0.88, 0.88],
						[0.88, 0.88],
					]
				: [
						[0, -1.12],
						[-1.05, 0],
						[1.05, 0],
						[0, 1.12],
						[-0.8, -0.8],
						[0.8, -0.8],
						[-0.8, 0.8],
						[0.8, 0.8],
					];
			posicoes.forEach(([fx = 0, fy = 0], i) => {
				const tam = pequeno ? r * 0.3 : r * (i < 4 ? 0.19 : 0.13);
				diamante(ctx, cx + fx * r, cy + fy * r, tam, "#22d3ee");
			});
			break;
		}
		case "coroa": {
			ctx.save();
			ctx.shadowColor = "rgba(245, 158, 11, 0.7)";
			ctx.shadowBlur = pequeno ? 4 : 14;
			coroa(ctx, cx, cy - r * 0.98, pequeno ? r * 0.52 : r * 0.44, "#f59e0b");
			ctx.restore();
			if (!pequeno) {
				estrela4(ctx, cx - r * 0.72, cy - r * 0.78, r * 0.11, "#fde68a");
				estrela4(ctx, cx + r * 0.72, cy - r * 0.78, r * 0.11, "#fde68a");
			}
			break;
		}
		default:
			break;
	}
	ctx.restore();
	return true;
}

// Pseudo-aleatório determinístico por índice (0..1): mesma partícula
// em todo frame e em toda geração, sem guardar estado.
function sementeFundo(i: number, sal = 0) {
	// splitmix32: sem misturar bem os bits, índices vizinhos caíam
	// agrupados (estrelas só num canto do cartão).
	let n = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(sal + 1, 0x85ebca6b);
	n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
	n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
	n ^= n >>> 15;
	return (n >>> 0) / 4294967296;
}

// Cor da partícula: branco/cinza no tema Padrão (mono) e o acento do
// tema equipado nos outros — o fundo conversa com o tema sem apagar
// a identidade dele. `alpha` já vem calculado pelo chamador.
function corParticula(tema: ShopTheme | null | undefined, alpha: number | string, alterna = false) {
	if (!tema || tema.mono || tema.id === "padrao") {
		return `rgba(255, 255, 255, ${alpha})`;
	}
	return hexParaRgba(alterna ? tema.acento2 : tema.acento, alpha);
}

function desenharEstrelas(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	t: number,
	tema: ShopTheme | null | undefined,
) {
	const total = 150;
	for (let i = 0; i < total; i += 1) {
		const px = x + sementeFundo(i, 1) * w;
		// Descida lenta com volta (wrap): em t=1 a estrela está onde
		// começou o loop seguinte, sem salto visível.
		const py = y + ((sementeFundo(i, 2) * h + t * 36) % h);
		const fase = sementeFundo(i, 3);
		const brilho = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t + fase));
		const alpha = 0.18 + 0.62 * brilho;
		const raio = 0.8 + sementeFundo(i, 4) * 1.9;
		ctx.fillStyle = corParticula(tema, alpha.toFixed(3), i % 4 === 0);
		ctx.beginPath();
		ctx.arc(px, py, raio, 0, Math.PI * 2);
		ctx.fill();
		// Algumas estrelas ganham cruz de brilho quando estão no pico.
		if (i % 11 === 0 && brilho > 0.72) {
			const braco = 7 + 7 * brilho;
			ctx.strokeStyle = corParticula(tema, (0.35 * brilho).toFixed(3));
			ctx.lineWidth = 1.4;
			ctx.beginPath();
			ctx.moveTo(px - braco, py);
			ctx.lineTo(px + braco, py);
			ctx.moveTo(px, py - braco);
			ctx.lineTo(px, py + braco);
			ctx.stroke();
		}
	}
}

function desenharChuvaPontos(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	t: number,
	tema: ShopTheme | null | undefined,
) {
	const total = 90;
	for (let i = 0; i < total; i += 1) {
		const px = x + sementeFundo(i, 11) * w;
		// Velocidade em ciclos inteiros por loop (1 ou 2 voltas): a
		// queda fecha o loop sem salto.
		const voltas = i % 3 === 0 ? 2 : 1;
		const py = y + ((sementeFundo(i, 12) + t * voltas) % 1) * h;
		const rastro = 20 + sementeFundo(i, 13) * 34;
		const alpha = 0.16 + sementeFundo(i, 14) * 0.4;
		// Rastro em 3 segmentos com alpha decrescente (gradiente por
		// ponto sairia caro e o GIF quantiza para 256 cores de qualquer
		// forma).
		ctx.lineWidth = 2;
		for (let s = 0; s < 3; s += 1) {
			const y0 = py - (rastro / 3) * s;
			const y1 = py - (rastro / 3) * (s + 1);
			ctx.strokeStyle = corParticula(tema, (alpha * (1 - s / 3)).toFixed(3), i % 5 === 0);
			ctx.beginPath();
			ctx.moveTo(px, y0);
			ctx.lineTo(px, y1);
			ctx.stroke();
		}
		ctx.fillStyle = corParticula(tema, Math.min(0.9, alpha + 0.3).toFixed(3), i % 5 === 0);
		ctx.beginPath();
		ctx.arc(px, py, 1.8 + sementeFundo(i, 15) * 1.6, 0, Math.PI * 2);
		ctx.fill();
	}
}

function desenharVeiosPulsando(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	t: number,
	tema: ShopTheme | null | undefined,
) {
	const pulso = 0.5 + 0.5 * Math.sin(Math.PI * 2 * t);
	ctx.save();
	ctx.lineWidth = 1.5;
	// Diagonais finas (mesma família dos veios da Obsidiana), com o
	// alpha pulsando em onda ao longo da largura.
	for (let i = -h, k = 0; i < w; i += 72, k += 1) {
		const onda = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t + k / 14));
		ctx.strokeStyle = corParticula(tema, (0.03 + 0.09 * onda).toFixed(3));
		ctx.beginPath();
		ctx.moveTo(x + i, y + h);
		ctx.lineTo(x + i + h * 0.7, y);
		ctx.stroke();
	}
	// Ondas horizontais andando (fase avança com t, loop fechado).
	for (let k = 0; k < 5; k += 1) {
		const baseY = y + (h / 5) * k + h / 10;
		ctx.strokeStyle = corParticula(tema, (0.035 + 0.05 * pulso).toFixed(3), k % 2 === 0);
		ctx.beginPath();
		for (let px = 0; px <= w; px += 24) {
			const py = baseY + Math.sin((px / w) * Math.PI * 2 + k * 1.7 + Math.PI * 2 * t) * 10;
			if (px === 0) ctx.moveTo(x + px, py);
			else ctx.lineTo(x + px, py);
		}
		ctx.stroke();
	}
	// Pontos de brilho pulsando (posição fixa, raio/alpha respiram).
	for (let i = 0; i < 16; i += 1) {
		const px = x + sementeFundo(i, 21) * w;
		const py = y + sementeFundo(i, 22) * h;
		const fase = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t + sementeFundo(i, 23)));
		ctx.fillStyle = corParticula(tema, (0.1 + 0.5 * fase).toFixed(3), i % 3 === 0);
		ctx.beginPath();
		ctx.arc(px, py, 1.4 + 2.2 * fase, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.restore();
}

// Cor fixa do efeito (identidade própria: verde do código, laranja
// da brasa, aurora...) no tema Padrão; nos outros temas o acento do
// tema assume, igual às partículas dos fundos originais.
function corEfeito(tema: ShopTheme | null | undefined, rgb: string, alpha: number | string, alterna = false) {
	if (!tema || tema.mono || tema.id === "padrao") {
		return `rgba(${rgb}, ${alpha})`;
	}
	return hexParaRgba(alterna ? tema.acento2 : tema.acento, alpha);
}

function desenharNeve(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	t: number,
	tema: ShopTheme | null | undefined,
) {
	const total = 120;
	for (let i = 0; i < total; i += 1) {
		const voltas = i % 4 === 0 ? 2 : 1;
		const py = y + ((sementeFundo(i, 31) + t * voltas) % 1) * h;
		// Balanço lateral em ciclo inteiro: fecha o loop sem salto.
		const px =
			x +
			sementeFundo(i, 32) * w +
			Math.sin(Math.PI * 2 * (t * voltas + sementeFundo(i, 33))) * (8 + sementeFundo(i, 34) * 16);
		const grande = i % 9 === 0;
		const raio = grande ? 3.4 + sementeFundo(i, 35) * 2.2 : 0.9 + sementeFundo(i, 35) * 1.9;
		const alpha = grande ? 0.14 + sementeFundo(i, 36) * 0.12 : 0.3 + sementeFundo(i, 36) * 0.48;
		ctx.fillStyle = corParticula(tema, alpha.toFixed(3), i % 5 === 0);
		ctx.beginPath();
		ctx.arc(px, py, raio, 0, Math.PI * 2);
		ctx.fill();
	}
}

function desenharBolhas(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	t: number,
	tema: ShopTheme | null | undefined,
) {
	const total = 44;
	ctx.lineWidth = 2.1;
	for (let i = 0; i < total; i += 1) {
		const voltas = i % 3 === 0 ? 2 : 1;
		const py = y + h - ((sementeFundo(i, 41) + t * voltas) % 1) * h;
		const px = x + sementeFundo(i, 42) * w + Math.sin(Math.PI * 2 * (t * voltas + sementeFundo(i, 43))) * 12;
		const raio = 4 + sementeFundo(i, 44) * 13;
		const alpha = 0.24 + sementeFundo(i, 45) * 0.26;
		ctx.strokeStyle = corEfeito(tema, "125, 211, 252", alpha.toFixed(3), i % 4 === 0);
		ctx.beginPath();
		ctx.arc(px, py, raio, 0, Math.PI * 2);
		ctx.stroke();
		// Brilho no canto da bolha.
		ctx.fillStyle = corEfeito(tema, "224, 242, 254", (alpha + 0.18).toFixed(3));
		ctx.beginPath();
		ctx.arc(px - raio * 0.35, py - raio * 0.35, Math.max(1.2, raio * 0.16), 0, Math.PI * 2);
		ctx.fill();
	}
}

function desenharOndas(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	t: number,
	tema: ShopTheme | null | undefined,
) {
	ctx.save();
	for (let k = 0; k < 7; k += 1) {
		const baseY = y + (h / 7) * k + h / 14;
		const amplitude = 14 + k * 3;
		const alpha = 0.07 + 0.02 * k;
		ctx.strokeStyle = corEfeito(tema, "56, 189, 248", alpha.toFixed(3), k % 2 === 0);
		ctx.lineWidth = k === 6 ? 2.4 : 1.8;
		ctx.beginPath();
		for (let px = 0; px <= w; px += 16) {
			const py =
				baseY +
				Math.sin((px / w) * Math.PI * 4 + k * 1.3 + Math.PI * 2 * t) * amplitude +
				Math.sin((px / w) * Math.PI * 2 - Math.PI * 2 * t + k) * amplitude * 0.4;
			if (px === 0) ctx.moveTo(x + px, py);
			else ctx.lineTo(x + px, py);
		}
		ctx.stroke();
	}
	ctx.restore();
}

function desenharBrasas(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	t: number,
	tema: ShopTheme | null | undefined,
) {
	const total = 80;
	for (let i = 0; i < total; i += 1) {
		const voltas = i % 3 === 0 ? 2 : 1;
		const progresso = (sementeFundo(i, 51) + t * voltas) % 1;
		const py = y + h - progresso * h;
		const px =
			x +
			sementeFundo(i, 52) * w +
			Math.sin(Math.PI * 2 * (t * voltas * 2 + sementeFundo(i, 53))) * (10 + sementeFundo(i, 54) * 22);
		// Nasce forte embaixo e apaga subindo (alpha e raio caem).
		const vida = 1 - progresso;
		const tremula = 0.75 + 0.25 * Math.sin(Math.PI * 2 * (t * 3 + sementeFundo(i, 55)));
		const alpha = (0.18 + 0.68 * vida) * tremula;
		const raio = (1.5 + sementeFundo(i, 56) * 2.6) * (0.5 + 0.5 * vida);
		const rgb = i % 5 === 0 ? "253, 224, 71" : i % 3 === 0 ? "248, 113, 113" : "251, 146, 60";
		// Halo quente ao redor da brasa.
		ctx.fillStyle = corEfeito(tema, rgb, (alpha * 0.22).toFixed(3), i % 4 === 0);
		ctx.beginPath();
		ctx.arc(px, py, raio * 2.7, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = corEfeito(tema, rgb, alpha.toFixed(3), i % 4 === 0);
		ctx.beginPath();
		ctx.arc(px, py, raio, 0, Math.PI * 2);
		ctx.fill();
	}
}

function desenharGradeNeon(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	t: number,
	tema: ShopTheme | null | undefined,
) {
	const passo = 64;
	ctx.save();
	ctx.lineWidth = 1.6;
	// Onda de brilho varrendo a grade na diagonal (fase inteira em t).
	for (let gx = 0, k = 0; gx <= w; gx += passo, k += 1) {
		const onda = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t - k / 16));
		ctx.strokeStyle = corEfeito(tema, "34, 211, 238", (0.04 + 0.13 * onda).toFixed(3));
		ctx.beginPath();
		ctx.moveTo(x + gx, y);
		ctx.lineTo(x + gx, y + h);
		ctx.stroke();
	}
	for (let gy = 0, k = 0; gy <= h; gy += passo, k += 1) {
		const onda = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t - k / 16));
		ctx.strokeStyle = corEfeito(tema, "34, 211, 238", (0.04 + 0.13 * onda).toFixed(3), true);
		ctx.beginPath();
		ctx.moveTo(x, y + gy);
		ctx.lineTo(x + w, y + gy);
		ctx.stroke();
	}
	// Cruzamentos acendem quando a onda passa por eles.
	for (let i = 0; i < 26; i += 1) {
		const gx = Math.floor(sementeFundo(i, 61) * (w / passo)) * passo;
		const gy = Math.floor(sementeFundo(i, 62) * (h / passo)) * passo;
		const onda = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t - (gx + gy) / (passo * 16)));
		if (onda < 0.72) continue;
		ctx.fillStyle = corEfeito(tema, "165, 243, 252", (0.55 * onda).toFixed(3));
		ctx.beginPath();
		ctx.arc(x + gx, y + gy, 2.6, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.restore();
}

const GLIFOS_CODIGO = "01<>/\\|=+*#@$%abcdef";
function desenharChuvaCodigo(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	t: number,
	tema: ShopTheme | null | undefined,
) {
	const passoX = 34;
	const passoY = 30;
	const colunas = Math.ceil(w / passoX);
	const linhas = Math.ceil(h / passoY) + 2;
	ctx.save();
	ctx.font = "700 22px monospace";
	ctx.textAlign = "center";
	for (let c = 0; c < colunas; c += 1) {
		const voltas = c % 3 === 0 ? 2 : 1;
		// Cabeça da coluna descendo com wrap; o rastro apaga atrás dela.
		const cabeca = ((sementeFundo(c, 71) + t * voltas) % 1) * linhas;
		for (let l = 0; l < linhas; l += 1) {
			const distancia = (((cabeca - l) % linhas) + linhas) % linhas;
			if (distancia > 9) continue;
			const forca = 1 - distancia / 9;
			// Glifo muda com o passo do frame (14 passos = loop fechado).
			const passo = Math.floor(t * FRAMES_FUNDO_ANIMADO);
			const glifo = GLIFOS_CODIGO[Math.floor(sementeFundo(c * 131 + l * 17 + passo * 7, 72) * GLIFOS_CODIGO.length)];
			const alpha = distancia < 1 ? 0.9 : 0.1 + 0.48 * forca;
			const rgb = distancia < 1 ? "220, 252, 231" : "74, 222, 128";
			ctx.fillStyle = corEfeito(tema, rgb, alpha.toFixed(3), c % 5 === 0);
			ctx.fillText(glifo ?? "0", x + c * passoX + passoX / 2, y + l * passoY);
		}
	}
	ctx.restore();
}

function desenharAurora(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	t: number,
	tema: ShopTheme | null | undefined,
) {
	ctx.save();
	ctx.lineCap = "round";
	// Três faixas ondulando na metade de cima, em camadas de alfa
	// baixo (brilho sem apagar o texto; gradiente cheio explodiria o
	// tamanho do GIF).
	const faixas = [
		{ rgb: "52, 211, 153", base: 0.2, fase: 0 },
		{ rgb: "45, 212, 191", base: 0.45, fase: 2.1 },
		{ rgb: "167, 139, 250", base: 0.7, fase: 4.2 },
	];
	for (const faixa of faixas) {
		for (const [largura = 0, alpha = 0] of [
			[72, 0.055],
			[42, 0.075],
			[18, 0.11],
		]) {
			ctx.strokeStyle = corEfeito(tema, faixa.rgb, alpha.toFixed(3), faixa.fase > 3);
			ctx.lineWidth = largura;
			ctx.beginPath();
			for (let px = 0; px <= w; px += 20) {
				const py =
					y +
					h * faixa.base +
					Math.sin((px / w) * Math.PI * 2 + faixa.fase + Math.PI * 2 * t) * 46 +
					Math.sin((px / w) * Math.PI * 4 - Math.PI * 2 * t + faixa.fase) * 18;
				if (px === 0) ctx.moveTo(x + px, py);
				else ctx.lineTo(x + px, py);
			}
			ctx.stroke();
		}
	}
	// Estrelas fracas por cima da aurora.
	for (let i = 0; i < 60; i += 1) {
		const px = x + sementeFundo(i, 81) * w;
		const py = y + sementeFundo(i, 82) * h * 0.75;
		const brilho = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t + sementeFundo(i, 83)));
		ctx.fillStyle = corParticula(tema, (0.1 + 0.35 * brilho).toFixed(3));
		ctx.beginPath();
		ctx.arc(px, py, 0.8 + sementeFundo(i, 84) * 1.4, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.restore();
}

// Intensidade do clarão em t: duas janelas curtas por loop, com
// subida e queda suaves (0 fora delas).
function claraoTempestade(t: number) {
	let forca = 0;
	for (const [inicio = 0, fim = 0] of [
		[0.16, 0.32],
		[0.66, 0.8],
	]) {
		if (t >= inicio && t <= fim) {
			const p = (t - inicio) / (fim - inicio);
			forca = Math.max(forca, Math.sin(p * Math.PI));
		}
	}
	return forca;
}

function desenharTempestade(
	ctx: SKRSContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	t: number,
	tema: ShopTheme | null | undefined,
) {
	// Chuva diagonal rápida.
	const total = 90;
	ctx.save();
	ctx.lineWidth = 1.8;
	for (let i = 0; i < total; i += 1) {
		const voltas = i % 2 === 0 ? 2 : 3;
		const py = y + ((sementeFundo(i, 91) + t * voltas) % 1) * (h + 60) - 30;
		const px = x + ((sementeFundo(i, 92) + t * voltas * 0.22) % 1) * w;
		const comprimento = 22 + sementeFundo(i, 93) * 26;
		const alpha = 0.16 + sementeFundo(i, 94) * 0.26;
		ctx.strokeStyle = corEfeito(tema, "147, 197, 253", alpha.toFixed(3), i % 5 === 0);
		ctx.beginPath();
		ctx.moveTo(px, py);
		ctx.lineTo(px - comprimento * 0.32, py + comprimento);
		ctx.stroke();
	}
	const forca = claraoTempestade(t);
	if (forca > 0.03) {
		// Clarão geral discreto (texto continua legível).
		ctx.fillStyle = `rgba(226, 232, 255, ${(0.1 * forca).toFixed(3)})`;
		ctx.fillRect(x, y, w, h);
		// Raio: polilinha quebrada semeada (mesmo desenho nos dois
		// clarões muda de lugar pela janela ativa).
		const janela = t < 0.5 ? 0 : 1;
		let rx = x + w * (0.22 + sementeFundo(janela, 95) * 0.56);
		let ry = y;
		const segmentos = 9;
		const pontos: [number, number][] = [[rx, ry]];
		for (let s = 1; s <= segmentos; s += 1) {
			rx += (sementeFundo(janela * 31 + s, 96) - 0.5) * 90;
			ry = y + (h * 0.62 * s) / segmentos;
			pontos.push([rx, ry]);
		}
		const tracos: [number, string][] = [
			[13, corEfeito(tema, "167, 139, 250", (0.4 * forca).toFixed(3))],
			[4, `rgba(255, 255, 255, ${(0.95 * forca).toFixed(3)})`],
		];
		for (const [largura = 0, estilo = ""] of tracos) {
			ctx.strokeStyle = estilo;
			ctx.lineWidth = largura;
			ctx.lineJoin = "round";
			ctx.beginPath();
			pontos.forEach(([px = 0, py = 0], idx) => {
				if (idx === 0) ctx.moveTo(px, py);
				else ctx.lineTo(px, py);
			});
			ctx.stroke();
		}
	}
	ctx.restore();
}

const DESENHOS = {
	estrelas: desenharEstrelas,
	"chuva-pontos": desenharChuvaPontos,
	"veios-pulsando": desenharVeiosPulsando,
	neve: desenharNeve,
	bolhas: desenharBolhas,
	ondas: desenharOndas,
	brasas: desenharBrasas,
	"grade-neon": desenharGradeNeon,
	"chuva-codigo": desenharChuvaCodigo,
	aurora: desenharAurora,
	tempestade: desenharTempestade,
};

// Desenha o fundo animado na área (x, y, w, h) no instante t (0..1).
// Quem chama recorta (clip) a área antes e já pintou a base escura
// (fundo do tema ou cor de fundo escolhida) — aqui só entram as
// partículas, para os textos continuarem legíveis. Id inválido não
// desenha nada e devolve false.
export function desenharFundoAnimado(
	ctx: SKRSContext2D,
	fundoId: string | null | undefined,
	x: number,
	y: number,
	w: number,
	h: number,
	t: number,
	tema: ShopTheme | null = null,
) {
	const desenho = fundoId ? DESENHOS[fundoId as keyof typeof DESENHOS] : undefined;
	if (!desenho) return false;
	const instante = (((Number(t) || 0) % 1) + 1) % 1;
	desenho(ctx, x, y, w, h, instante, tema);
	return true;
}
