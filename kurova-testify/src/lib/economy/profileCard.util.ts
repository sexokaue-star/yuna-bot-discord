import { createRequire } from "node:module";
import type * as NativeCanvas from "@napi-rs/canvas";
import type { Image, SKRSContext2D } from "@napi-rs/canvas";
import { ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, type User } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { customId } from "@core/button";
import type { EconomyAccount } from "@database/models/economy.schema";
import { getAccount } from "@database/repositories/economyRepository";
import { getUserLevel } from "@database/repositories/levelRepository";
import { fetchPicture, loadAvatar } from "@lib/canvas/canvas.util";
import { createCanvas, globalFonts, loadImage, pngOf } from "@lib/canvas/native.util";
import { embed } from "@lib/discord/embeds.util";
import { fmt, inventoryQty } from "@lib/economy/economy.util";
import { formatOldCoins, renderSaldoCard } from "@lib/economy/oldCanvas.util";
import { OLD_CARD_FONT_WOFF2_BASE64, OLD_KUROVA_MARK_PNG_BASE64 } from "@lib/economy/oldCanvasAssets.constants";
import {
	desenharBannerPronto,
	desenharBannerTema,
	desenharDecoracao,
	desenharFundoAnimado,
	desenharVeios,
	hexParaRgba,
	misturarHex,
	shopRr as rr,
} from "@lib/economy/shopArt.util";
import {
	BIO_PADRAO,
	DELAY_FUNDO_ANIMADO_MS,
	FRAMES_FUNDO_ANIMADO,
	getBannerPronto,
	getDecoracao,
	getFundoAnimado,
	getTema,
	visualOf,
	type ShopCategory,
	type ShopItem,
	type ShopTheme,
	type ShopVisual,
} from "@lib/economy/shopCatalog.util";
import { progressOf } from "@lib/levelling/levelling.util";

export const ECONOMY_SHOP_ID = "economy-shop";

const FONT = '"Kurova Old", "DejaVu Sans", sans-serif';
const CINZA_TEXTO = "#a3a3a3";
const CINZA_ESCURO = "#737373";
const BRANCO = "#ffffff";
const W = 1000;
const H = 1080;

let fontRegistered = false;
let markPromise: Promise<Image | null> | null = null;

function ensureFont(): void {
	if (fontRegistered) return;
	fontRegistered = true;
	try {
		globalFonts().register(Buffer.from(OLD_CARD_FONT_WOFF2_BASE64, "base64"), "Kurova Old");
	} catch {
		// The host font named in FONT takes over.
	}
}

function loadMark(): Promise<Image | null> {
	markPromise ??= loadImage(Buffer.from(OLD_KUROVA_MARK_PNG_BASE64, "base64")).catch(() => null);
	return markPromise;
}

export interface ProfileCardData {
	username: string;
	avatarUrl: string | null;
	wallet: number;
	bank: number;
	level: number;
	xpProgress: number;
	xpNeeded: number;
	dailyStreak: number;
	visual: ShopVisual;
	/** Candidate overrides for the shop preview; nothing is equipped for real. */
	override?: {
		tema?: ShopTheme;
		bannerProntoId?: string | null;
		bannerUrl?: string | null;
		decoracaoId?: string | null;
		fundoAnimadoId?: string | null;
		corFundo?: string | null;
	};
	pet?: { nome: string; especie: string; nivel: number } | null;
}

function caberTexto(
	ctx: SKRSContext2D,
	texto: string,
	maxW: number,
	tamanho: number,
	minimo = 12,
): { texto: string; tamanho: number } {
	let t = tamanho;
	let txt = String(texto);
	ctx.font = `700 ${t}px ${FONT}`;
	while (t > minimo && ctx.measureText(txt).width > maxW) {
		t -= 2;
		ctx.font = `700 ${t}px ${FONT}`;
	}
	if (ctx.measureText(txt).width > maxW) {
		while (txt.length > 0 && ctx.measureText(`${txt}…`).width > maxW) txt = txt.slice(0, -1);
		txt = `${txt}…`;
	}
	ctx.font = `700 ${t}px ${FONT}`;
	return { texto: txt, tamanho: t };
}

function textoEspacado(ctx: SKRSContext2D, texto: string, x: number, y: number, espacamento: number): number {
	let cx = x;
	for (const letra of texto) {
		ctx.fillText(letra, cx, y);
		cx += ctx.measureText(letra).width + espacamento;
	}
	return cx - x - espacamento;
}

function larguraEspacado(ctx: SKRSContext2D, texto: string, espacamento: number): number {
	let total = 0;
	for (const letra of texto) total += ctx.measureText(letra).width + espacamento;
	return total - espacamento;
}

function desenharRotuloEspacado(ctx: SKRSContext2D, texto: string, x: number, y: number, maxW: number): void {
	let tamanho = 21;
	let espacamento = 4;
	let rotulo = String(texto).toUpperCase();
	ctx.font = `700 ${tamanho}px ${FONT}`;
	while (larguraEspacado(ctx, rotulo, espacamento) > maxW && tamanho > 13) {
		tamanho -= 2;
		espacamento = Math.max(1, espacamento - 1);
		ctx.font = `700 ${tamanho}px ${FONT}`;
	}
	if (larguraEspacado(ctx, rotulo, espacamento) > maxW) {
		while (rotulo.length > 1 && larguraEspacado(ctx, `${rotulo}…`, espacamento) > maxW) {
			rotulo = rotulo.slice(0, -1);
		}
		rotulo = `${rotulo}…`;
	}
	textoEspacado(ctx, rotulo, x, y, espacamento);
}

function desenharCorvo(ctx: SKRSContext2D, img: Image, x: number, y: number, s: number, alpha = 1): void {
	ctx.save();
	ctx.globalCompositeOperation = "screen";
	ctx.globalAlpha = alpha;
	const rec = img.width * 0.12;
	ctx.drawImage(img, rec, rec, img.width - 2 * rec, img.height - 2 * rec, x, y, s, s);
	ctx.restore();
}

function desenharBalao(ctx: SKRSContext2D, cx: number, cy: number, s: number): void {
	ctx.save();
	ctx.fillStyle = "#d4d4d4";
	rr(ctx, cx - s / 2, cy - s * 0.42, s, s * 0.68, Math.round(s * 0.18));
	ctx.fill();
	ctx.beginPath();
	ctx.moveTo(cx - s * 0.18, cy + s * 0.26);
	ctx.lineTo(cx - s * 0.05, cy + s * 0.48);
	ctx.lineTo(cx + s * 0.12, cy + s * 0.26);
	ctx.closePath();
	ctx.fill();
	ctx.restore();
}

function desenharMoeda(ctx: SKRSContext2D, cx: number, cy: number, r: number, mono = false): void {
	ctx.save();
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	ctx.fillStyle = mono ? "#d4d4d4" : "#fbbf24";
	ctx.fill();
	ctx.lineWidth = Math.max(2, r * 0.12);
	ctx.strokeStyle = mono ? "#737373" : "#b45309";
	ctx.stroke();
	ctx.beginPath();
	ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
	ctx.strokeStyle = mono ? "rgba(115, 115, 115, 0.7)" : "rgba(180, 83, 9, 0.7)";
	ctx.lineWidth = Math.max(1.5, r * 0.08);
	ctx.stroke();
	ctx.fillStyle = mono ? "#404040" : "#92400e";
	ctx.font = `700 ${Math.round(r * 0.95)}px ${FONT}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText("K", cx, cy + r * 0.04);
	ctx.restore();
}

function desenharEstrela(ctx: SKRSContext2D, cx: number, cy: number, r: number, cor = "#fbbf24"): void {
	ctx.save();
	ctx.fillStyle = cor;
	ctx.beginPath();
	for (let i = 0; i < 10; i++) {
		const ang = (Math.PI / 5) * i - Math.PI / 2;
		const raio = i % 2 === 0 ? r : r * 0.45;
		const x = cx + Math.cos(ang) * raio;
		const y = cy + Math.sin(ang) * raio;
		if (i === 0) ctx.moveTo(x, y);
		else ctx.lineTo(x, y);
	}
	ctx.closePath();
	ctx.fill();
	ctx.restore();
}

function desenharAvatar(ctx: SKRSContext2D, img: Image | null, cx: number, cy: number, r: number, nome: string): void {
	ctx.save();
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	ctx.clip();
	if (img) {
		ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
	} else {
		ctx.fillStyle = "#262626";
		ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
		ctx.fillStyle = BRANCO;
		ctx.font = `700 ${Math.round(r)}px ${FONT}`;
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillText((nome[0] ?? "?").toUpperCase(), cx, cy + Math.round(r * 0.04));
	}
	ctx.restore();
}

function quebrarTexto(ctx: SKRSContext2D, texto: string, maxW: number, maxLinhas: number): string[] {
	const palavras = String(texto).split(" ");
	const linhas: string[] = [];
	let atual = "";
	let sobrou = false;
	for (const palavra of palavras) {
		const tentativa = atual ? `${atual} ${palavra}` : palavra;
		if (ctx.measureText(tentativa).width <= maxW) {
			atual = tentativa;
			continue;
		}
		if (!atual) {
			let cortada = palavra;
			while (cortada.length > 0 && ctx.measureText(`${cortada}…`).width > maxW) cortada = cortada.slice(0, -1);
			linhas.push(`${cortada}…`);
			sobrou = true;
			break;
		}
		if (linhas.length + 1 >= maxLinhas) {
			let ultima = atual;
			while (ultima.length > 0 && ctx.measureText(`${ultima}…`).width > maxW) ultima = ultima.slice(0, -1);
			linhas.push(`${ultima}…`);
			sobrou = true;
			break;
		}
		linhas.push(atual);
		atual = palavra;
	}
	if (!sobrou && atual) linhas.push(atual);
	if (sobrou && linhas.length > 0) {
		let ultima = (linhas[linhas.length - 1] ?? "").replace(/…$/, "");
		while (ultima.length > 0 && ctx.measureText(`${ultima}…`).width > maxW) ultima = ultima.slice(0, -1);
		linhas[linhas.length - 1] = `${ultima}…`;
	}
	return linhas.slice(0, maxLinhas);
}

interface Pilula {
	rotulo: string;
	valor: string;
	sub: string;
	fallback: "moeda" | "estrela" | "fogo" | "balao";
}

function montarPilulas(data: ProfileCardData): Pilula[] {
	return [
		{
			rotulo: "Moedas",
			valor: formatOldCoins(data.wallet + data.bank),
			sub: "Carteira + Banco",
			fallback: "moeda",
		},
		{
			rotulo: "Nível",
			valor: String(data.level),
			sub: `${data.xpProgress} / ${data.xpNeeded} XP`,
			fallback: "estrela",
		},
		{
			rotulo: "Sequência",
			valor: `${data.dailyStreak} ${data.dailyStreak === 1 ? "dia" : "dias"}`,
			sub: "Dias de daily",
			fallback: "fogo",
		},
		// The current levelling record counts no messages, so the old fourth
		// pill says so instead of inventing a number.
		{ rotulo: "Mensagens", valor: "—", sub: "Neste servidor", fallback: "balao" },
	];
}

/** The old /perfil card, 1000×1080: PNG, or a looping GIF when an animated background is equipped. */
export async function renderProfileCard(data: ProfileCardData): Promise<{ buffer: Buffer; gif: boolean }> {
	ensureFont();
	const visual = data.visual;
	const tema = data.override?.tema ?? visual.tema;
	const mostrarKurova = visual.mostrarKurova !== false;
	const padrao = tema.id === "padrao";
	const corFundo = data.override?.corFundo !== undefined ? data.override.corFundo : visual.corFundo;
	const corBarra = visual.corBarra;
	const corCirculo = visual.corCirculo;
	const bio = visual.bio;
	const fundoId =
		data.override?.fundoAnimadoId !== undefined ? data.override.fundoAnimadoId : visual.fundoAnimadoEquipado;
	const fundoAnimado = getFundoAnimado(fundoId);
	const bannerProntoId =
		data.override?.bannerProntoId !== undefined
			? data.override.bannerProntoId
			: visual.ownedBanners.includes(visual.bannerEquipado ?? "")
				? visual.bannerEquipado
				: null;
	const bannerPronto = getBannerPronto(bannerProntoId);
	const bannerProntoItem = bannerPronto && bannerPronto.id !== "tema" ? bannerPronto : null;
	const decoracaoId = data.override?.decoracaoId !== undefined ? data.override.decoracaoId : visual.decoracaoEquipada;
	const decoracao = getDecoracao(decoracaoId);
	const decoracaoEquipada = decoracao && decoracao.id !== "nenhuma" ? decoracao.id : null;
	const bannerUrl =
		data.override?.bannerUrl !== undefined
			? data.override.bannerUrl
			: visual.bannerEquipado === "personalizado" && visual.bannerAtivo
				? visual.bannerUrl
				: null;

	const corvo = mostrarKurova ? await loadMark() : null;
	const banX = 64;
	const banY = 64;
	const banW = W - 128;
	const banH = 300;
	const bannerBytes = bannerUrl ? await fetchPicture(bannerUrl) : null;
	const imgBanner = bannerBytes ? await loadImage(bannerBytes).catch(() => null) : null;
	const bannerPersonalizado = Boolean(imgBanner?.width && imgBanner.height);
	const pet = data.pet?.nome.trim() ? data.pet : null;
	const avatarImg = await loadAvatar(data.avatarUrl);
	const pilulas = montarPilulas(data);

	function desenhar(ctx: SKRSContext2D, tFundo: number | null): void {
		ctx.fillStyle = corFundo ?? "#000000";
		ctx.fillRect(0, 0, W, H);

		const cx0 = 28;
		const cy0 = 28;
		const cw = W - 56;
		const ch = H - 56;
		const grad = ctx.createLinearGradient(0, 0, W, H);
		if (corFundo) {
			grad.addColorStop(0, corFundo);
			grad.addColorStop(1, "#000000");
		} else if (padrao) {
			grad.addColorStop(0, "#0d0d0d");
			grad.addColorStop(1, "#000000");
		} else {
			grad.addColorStop(0, tema.fundo);
			grad.addColorStop(1, "#000000");
		}
		rr(ctx, cx0, cy0, cw, ch, 36);
		ctx.fillStyle = grad;
		ctx.fill();

		ctx.save();
		rr(ctx, cx0, cy0, cw, ch, 36);
		ctx.clip();
		if (fundoAnimado && tFundo !== null) {
			desenharFundoAnimado(ctx, fundoAnimado.id, cx0, cy0, cw, ch, tFundo, tema);
		} else if (tema.brilho1 && !tema.brilho1.endsWith(", 0)")) {
			let brilho = ctx.createRadialGradient(W - 60, 20, 0, W - 60, 20, 560);
			brilho.addColorStop(0, tema.brilho1);
			brilho.addColorStop(1, "rgba(0, 0, 0, 0)");
			ctx.fillStyle = brilho;
			ctx.fillRect(cx0, cy0, cw, ch);
			brilho = ctx.createRadialGradient(40, H - 20, 0, 40, H - 20, 520);
			brilho.addColorStop(0, tema.brilho2);
			brilho.addColorStop(1, "rgba(0, 0, 0, 0)");
			ctx.fillStyle = brilho;
			ctx.fillRect(cx0, cy0, cw, ch);
		}
		if (tema.veios && !(fundoAnimado && tFundo !== null)) desenharVeios(ctx, cx0, cy0, cw, ch);
		if (corvo) desenharCorvo(ctx, corvo, W - 480, H - 520, 520, 0.08);
		ctx.restore();

		ctx.strokeStyle = padrao ? "rgba(255, 255, 255, 0.22)" : hexParaRgba(tema.acento, 0.45);
		ctx.lineWidth = 2;
		rr(ctx, cx0, cy0, cw, ch, 36);
		ctx.stroke();
		ctx.strokeStyle = padrao ? "rgba(255, 255, 255, 0.08)" : hexParaRgba(tema.acento, 0.18);
		rr(ctx, 44, 44, W - 88, H - 88, 28);
		ctx.stroke();

		if (bannerPersonalizado && imgBanner) {
			ctx.save();
			rr(ctx, banX, banY, banW, banH, 28);
			ctx.clip();
			const escala = Math.max(banW / imgBanner.width, banH / imgBanner.height);
			const dw = imgBanner.width * escala;
			const dh = imgBanner.height * escala;
			ctx.drawImage(imgBanner, banX + (banW - dw) / 2, banY + (banH - dh) / 2, dw, dh);
			ctx.restore();
		}
		if (!bannerPersonalizado && bannerProntoItem) {
			desenharBannerPronto(ctx, bannerProntoItem, banX, banY, banW, banH);
		}
		if (!bannerPersonalizado && !bannerProntoItem) {
			desenharBannerTema(ctx, tema, banX, banY, banW, banH);
			if (padrao) {
				ctx.save();
				rr(ctx, banX, banY, banW, banH, 28);
				ctx.clip();
				ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
				ctx.lineWidth = 2;
				for (let i = -banH; i < banW; i += 64) {
					ctx.beginPath();
					ctx.moveTo(banX + i, banY + banH);
					ctx.lineTo(banX + i + banH, banY);
					ctx.stroke();
				}
				if (corvo) desenharCorvo(ctx, corvo, banX + banW - banH * 0.95, banY - banH * 0.08, banH * 1.15, 0.16);
				ctx.restore();
			}
		}
		ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
		ctx.lineWidth = 2;
		rr(ctx, banX, banY, banW, banH, 28);
		ctx.stroke();

		if (pet) {
			const subPet = `${pet.especie} • nível ${pet.nivel}`;
			ctx.font = `700 27px ${FONT}`;
			const wNome = ctx.measureText(pet.nome).width;
			ctx.font = `700 19px ${FONT}`;
			const wSub = ctx.measureText(subPet).width;
			const chipH = 64;
			const chipW = Math.min(560, Math.max(220, 66 + Math.max(wNome, wSub) + 20));
			const chipX = banX + 20;
			const chipY = banY + banH - chipH - 20;
			ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
			rr(ctx, chipX, chipY, chipW, chipH, 20);
			ctx.fill();
			ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
			ctx.lineWidth = 2;
			rr(ctx, chipX, chipY, chipW, chipH, 20);
			ctx.stroke();
			desenharEstrela(ctx, chipX + 34, chipY + 32, 18, "#d4d4d4");
			const nomePet = caberTexto(ctx, pet.nome, chipW - 86, 27, 16);
			ctx.fillStyle = BRANCO;
			ctx.font = `700 ${nomePet.tamanho}px ${FONT}`;
			ctx.textAlign = "left";
			ctx.textBaseline = "alphabetic";
			ctx.fillText(nomePet.texto, chipX + 66, chipY + 30);
			const sub = caberTexto(ctx, subPet, chipW - 86, 19, 12);
			ctx.fillStyle = CINZA_TEXTO;
			ctx.font = `700 ${sub.tamanho}px ${FONT}`;
			ctx.fillText(sub.texto, chipX + 66, chipY + 54);
		}

		const acx = 800;
		const acy = banY + banH;
		const ar = 105;
		ctx.strokeStyle = corCirculo ?? BRANCO;
		ctx.lineWidth = 7;
		ctx.beginPath();
		ctx.arc(acx, acy, ar + 3, 0, Math.PI * 2);
		ctx.stroke();
		desenharAvatar(ctx, avatarImg, acx, acy, ar, data.username);
		if (decoracaoEquipada) desenharDecoracao(ctx, decoracaoEquipada, acx, acy, ar, tema);

		ctx.textAlign = "left";
		ctx.textBaseline = "alphabetic";
		const nome = caberTexto(ctx, data.username, 600, 64, 24);
		ctx.fillStyle = BRANCO;
		ctx.font = `700 ${nome.tamanho}px ${FONT}`;
		ctx.fillText(nome.texto, 64, 452);

		ctx.font = bio ? `700 29px ${FONT}` : `700 26px ${FONT}`;
		ctx.fillStyle = bio ? CINZA_TEXTO : CINZA_ESCURO;
		const linhasBio = quebrarTexto(ctx, bio ?? BIO_PADRAO, 600, 2);
		let bioY = 498;
		for (const linha of linhasBio) {
			ctx.fillText(linha, 66, bioY);
			bioY += 38;
		}

		const rotuloTema =
			(bannerPersonalizado
				? "Banner personalizado"
				: bannerProntoItem
					? `Banner: ${bannerProntoItem.nome} • Tema: ${tema.nome}`
					: `Tema: ${tema.nome}`) + (fundoAnimado ? ` • ${fundoAnimado.nome}` : "");
		ctx.fillStyle = CINZA_ESCURO;
		ctx.font = `700 19px ${FONT}`;
		if (linhasBio.length <= 1) {
			desenharRotuloEspacado(ctx, rotuloTema, 66, 540, 600);
		} else {
			// A two-line bio owns the label's old spot; the label moves to
			// the footer beside the mark instead of overlapping the bio.
			desenharRotuloEspacado(ctx, rotuloTema, 132, H - 66, 520);
		}

		const bx = 64;
		const bw = W - 128;
		const by = 578;
		const necessario = Math.max(1, data.xpNeeded);
		ctx.fillStyle = CINZA_TEXTO;
		ctx.font = `700 22px ${FONT}`;
		textoEspacado(ctx, `NÍVEL ${data.level}`, bx, by, 5);
		ctx.textAlign = "right";
		ctx.fillText(`${data.xpProgress} / ${necessario} XP`, bx + bw, by);
		ctx.textAlign = "left";
		ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
		rr(ctx, bx, by + 18, bw, 16, 8);
		ctx.fill();
		const pct = Math.min(1, Math.max(0, data.xpProgress / necessario));
		if (pct > 0) {
			if (corBarra) {
				const gradXp = ctx.createLinearGradient(bx, 0, bx + bw, 0);
				gradXp.addColorStop(0, corBarra);
				gradXp.addColorStop(1, misturarHex(corBarra, "#ffffff", 0.35));
				ctx.fillStyle = gradXp;
			} else if (padrao) {
				ctx.fillStyle = BRANCO;
			} else {
				const gradXp = ctx.createLinearGradient(bx, 0, bx + bw, 0);
				gradXp.addColorStop(0, tema.acento);
				gradXp.addColorStop(1, tema.acento2);
				ctx.fillStyle = gradXp;
			}
			rr(ctx, bx, by + 18, Math.max(16, bw * pct), 16, 8);
			ctx.fill();
		}

		const gx = 64;
		const gy = 660;
		const gw = (bw - 20) / 2;
		const gh = 150;
		pilulas.forEach((pilula, i) => {
			const x = gx + (i % 2) * (gw + 20);
			const y = gy + Math.floor(i / 2) * (gh + 20);
			ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
			rr(ctx, x, y, gw, gh, 26);
			ctx.fill();
			ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
			ctx.lineWidth = 2;
			rr(ctx, x, y, gw, gh, 26);
			ctx.stroke();
			if (pilula.fallback === "moeda") desenharMoeda(ctx, x + 54, y + 54, 24, padrao);
			else if (pilula.fallback === "estrela" || pilula.fallback === "fogo") {
				desenharEstrela(ctx, x + 54, y + 54, 24, "#d4d4d4");
			} else desenharBalao(ctx, x + 54, y + 54, 52);
			const tx = x + 100;
			const textoMaxW = gw - 100 - 20;
			ctx.fillStyle = CINZA_TEXTO;
			ctx.textAlign = "left";
			ctx.textBaseline = "alphabetic";
			desenharRotuloEspacado(ctx, pilula.rotulo, tx, y + 62, textoMaxW);
			const valor = caberTexto(ctx, pilula.valor, textoMaxW, 48, 20);
			ctx.fillStyle = BRANCO;
			ctx.font = `700 ${valor.tamanho}px ${FONT}`;
			ctx.fillText(valor.texto, tx, y + 104);
			const sub = caberTexto(ctx, pilula.sub, textoMaxW, 19, 12);
			ctx.fillStyle = CINZA_ESCURO;
			ctx.font = `700 ${sub.tamanho}px ${FONT}`;
			ctx.fillText(sub.texto, tx, y + gh - 16);
		});

		if (corvo) desenharCorvo(ctx, corvo, 64, H - 112, 52, 0.9);
		ctx.fillStyle = CINZA_ESCURO;
		ctx.font = `700 20px ${FONT}`;
		ctx.textAlign = "right";
		ctx.fillText(
			new Intl.DateTimeFormat("pt-BR", {
				timeZone: "America/Recife",
				day: "2-digit",
				month: "2-digit",
				year: "numeric",
				hour: "2-digit",
				minute: "2-digit",
			}).format(new Date()),
			W - 64,
			H - 66,
		);
	}

	if (!fundoAnimado) {
		const canvas = createCanvas(W, H);
		desenhar(canvas.getContext("2d"), null);
		return { buffer: pngOf(canvas), gif: false };
	}
	try {
		const load = createRequire(__filename);
		const native = load("@napi-rs/canvas") as typeof NativeCanvas;
		const encoder = new native.GifEncoder(W, H, { repeat: 0, quality: 10 });
		for (let frame = 0; frame < FRAMES_FUNDO_ANIMADO; frame += 1) {
			const canvas = createCanvas(W, H);
			desenhar(canvas.getContext("2d"), frame / FRAMES_FUNDO_ANIMADO);
			const frameData = canvas.getContext("2d").getImageData(0, 0, W, H).data;
			encoder.addFrame(new Uint8Array(frameData.buffer, frameData.byteOffset, frameData.byteLength), W, H, {
				delay: DELAY_FUNDO_ANIMADO_MS,
			});
		}
		const buffer = encoder.finish();
		return { buffer: Buffer.from(buffer), gif: true };
	} catch {
		const canvas = createCanvas(W, H);
		desenhar(canvas.getContext("2d"), 0);
		return { buffer: pngOf(canvas), gif: false };
	}
}

export async function profileCardData(
	user: Pick<User, "id" | "username" | "displayAvatarURL">,
	guildId: string | null,
	account?: EconomyAccount,
): Promise<ProfileCardData> {
	const conta = account ?? (await getAccount(user.id));
	const level = guildId ? await getUserLevel(guildId, user.id) : null;
	const progress = progressOf(level?.xp ?? 0, level?.level ?? 0);
	return {
		username: user.username,
		avatarUrl: user.displayAvatarURL({ extension: "png", size: 256 }),
		wallet: conta.wallet,
		bank: conta.bank,
		level: level?.level ?? 0,
		xpProgress: progress.progress,
		xpNeeded: progress.needed,
		dailyStreak: conta.dailyStreak,
		visual: visualOf(conta),
		pet:
			conta.petName && conta.petSpecies
				? { nome: conta.petName, especie: conta.petSpecies, nivel: conta.petLevel }
				: null,
	};
}

export function perfilUpdateRow(executorId: string, alvoId: string): ActionRowBuilder<ButtonBuilder> {
	return new ActionRowBuilder<ButtonBuilder>().addComponents(
		new ButtonBuilder()
			.setCustomId(customId(ECONOMY_SHOP_ID, "perfil-atualizar", alvoId, executorId))
			.setLabel("Atualizar")
			.setEmoji(KV_EMOJIS.relogio)
			.setStyle(ButtonStyle.Secondary),
	);
}

/** The /perfil payload: card image (or the embed with the same data), pet line and the Atualizar button. */
export async function buildProfilePayload(user: User, guildId: string | null, executorId: string) {
	const account = await getAccount(user.id);
	const data = await profileCardData(user, guildId, account);
	const components = [perfilUpdateRow(executorId, user.id)];
	const linhaPet = data.pet
		? `-# ${KV_EMOJIS.coracao} Pet: **${data.pet.nome}** (${data.pet.especie}) • nível ${data.pet.nivel}`
		: undefined;
	try {
		const { buffer, gif } = await renderProfileCard(data);
		return {
			...(linhaPet ? { content: linhaPet } : {}),
			files: [new AttachmentBuilder(buffer, { name: gif ? "perfil.gif" : "perfil.png" })],
			embeds: [],
			components,
		};
	} catch {
		const fields = [
			{
				name: "Moedas",
				value: `${fmt(account.wallet + account.bank)} (carteira ${fmt(account.wallet)} + banco ${fmt(account.bank)})`,
				inline: true,
			},
			{ name: "Nível", value: `${data.level} (${data.xpProgress} / ${data.xpNeeded} XP)`, inline: true },
			{
				name: "Sequência do daily",
				value: `${data.dailyStreak} ${data.dailyStreak === 1 ? "dia" : "dias"}`,
				inline: true,
			},
			{ name: "Mensagens", value: "—", inline: true },
			{ name: "Tema", value: data.visual.tema.nome, inline: true },
		];
		if (data.pet) {
			fields.push({
				name: "Pet",
				value: `${KV_EMOJIS.coracao} **${data.pet.nome}** (${data.pet.especie}) • nível ${data.pet.nivel}`,
				inline: true,
			});
		}
		return {
			...(linhaPet ? { content: linhaPet } : {}),
			files: [],
			embeds: [
				embed({
					colour: 0x111111,
					author: { name: user.username, iconURL: user.displayAvatarURL() },
					title: `${KV_EMOJIS.coracao} Perfil de ${user.tag}`,
					thumbnail: user.displayAvatarURL(),
					description: data.visual.bio ?? BIO_PADRAO,
					fields,
					timestamp: false,
				}),
			],
			components,
		};
	}
}

const previewCache = new Map<string, { at: number; buffer: Buffer }>();
const PREVIEW_CACHE_MS = 60 * 1000;

function applyCandidate(data: ProfileCardData, categoria: ShopCategory | "fundos", item: ShopItem): void {
	if (categoria === "temas") {
		data.override = { tema: getTema(item.id), corFundo: null, fundoAnimadoId: null };
	} else if (categoria === "banners") {
		data.override = { bannerProntoId: item.id === "tema" ? null : item.id, bannerUrl: null, fundoAnimadoId: null };
	} else if (categoria === "decoracoes") {
		data.override = { decoracaoId: item.id === "nenhuma" ? null : item.id, fundoAnimadoId: null };
	} else {
		data.override = { fundoAnimadoId: item.id };
	}
}

/** The candidate item on the real /perfil and /saldo cards, separately (the old Prévia button). */
export async function renderShopPreviewCards(
	user: Pick<User, "id" | "username" | "displayAvatarURL">,
	guildId: string | null,
	categoria: ShopCategory | "fundos",
	item: ShopItem,
): Promise<{ perfil: { buffer: Buffer; gif: boolean }; saldo: Buffer }> {
	const account = await getAccount(user.id);
	const data = await profileCardData(user, guildId, account);
	applyCandidate(data, categoria, item);
	const perfil = await renderProfileCard(data);
	const saldo = await renderSaldoCard({
		username: user.username,
		avatarUrl: user.displayAvatarURL({ extension: "png", size: 128 }),
		wallet: account.wallet,
		bank: account.bank,
	});
	return { perfil, saldo: saldo.attachment as Buffer };
}

/**
 * The vitrine preview: /perfil and /saldo side by side with the candidate
 * item applied only in the preview data. Cached briefly per user/item/visual.
 */
export async function renderShopPreview(
	user: Pick<User, "id" | "username" | "displayAvatarURL">,
	guildId: string | null,
	categoria: ShopCategory | "fundos",
	item: ShopItem,
): Promise<Buffer> {
	const account = await getAccount(user.id);
	const data = await profileCardData(user, guildId, account);
	const visual = data.visual;
	const cacheKey = [
		user.id,
		categoria,
		item.id,
		visual.equippedTheme,
		visual.bannerEquipado ?? "-",
		visual.decoracaoEquipada ?? "-",
		visual.fundoAnimadoEquipado ?? "-",
		visual.corFundo ?? "-",
		visual.corBarra ?? "-",
		visual.corCirculo ?? "-",
		account.wallet,
		account.bank,
		data.level,
		data.xpProgress,
	].join(":");
	const cached = previewCache.get(cacheKey);
	if (cached && Date.now() - cached.at < PREVIEW_CACHE_MS) return cached.buffer;

	applyCandidate(data, categoria, item);
	const perfil = await renderProfileCard(data);
	if (categoria === "fundos") {
		previewCache.set(cacheKey, { at: Date.now(), buffer: perfil.buffer });
		return perfil.buffer;
	}
	const saldo = await renderSaldoCard({
		username: user.username,
		avatarUrl: user.displayAvatarURL({ extension: "png", size: 128 }),
		wallet: account.wallet,
		bank: account.bank,
	});
	const [imgPerfil, imgSaldo] = await Promise.all([loadImage(perfil.buffer), loadImage(saldo.attachment as Buffer)]);
	const altura = 680;
	const margem = 16;
	const larguraPerfil = Math.round((imgPerfil.width / imgPerfil.height) * altura);
	const larguraSaldo = Math.round((imgSaldo.width / imgSaldo.height) * altura);
	const canvas = createCanvas(margem * 2 + larguraPerfil + margem + larguraSaldo, altura + margem * 2);
	const ctx = canvas.getContext("2d");
	ctx.fillStyle = "#000000";
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.drawImage(imgPerfil, margem, margem, larguraPerfil, altura);
	ctx.drawImage(imgSaldo, margem * 2 + larguraPerfil, margem, larguraSaldo, altura);
	const buffer = pngOf(canvas);
	if (previewCache.size > 64) previewCache.clear();
	previewCache.set(cacheKey, { at: Date.now(), buffer });
	return buffer;
}

export function racoesOf(account: EconomyAccount): number {
	return inventoryQty(account.inventory, "racao");
}
