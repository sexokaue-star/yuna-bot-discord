import { createCanvas, loadImage } from '@napi-rs/canvas';
import { EMOJIS, type EmojiName } from '../config/emojis.js';
import { t } from '../locales/index.js';

export interface Tier { months: number; emoji: EmojiName; labelKey?: string }

export const BOOST_TIERS: Tier[] = [
  { months: 0, emoji: 'badgebooster1mes' }, { months: 2, emoji: 'badgebooster2meses' },
  { months: 3, emoji: 'badgebooster3meses' }, { months: 6, emoji: 'badgebooster6meses' },
  { months: 9, emoji: 'badgebooster9meses' }, { months: 12, emoji: 'badgebooster12meses' },
  { months: 15, emoji: 'badgebooster15meses' }, { months: 18, emoji: 'badgebooster18meses' },
  { months: 24, emoji: 'badgebooster24meses' },
];

export const NITRO_TIERS: Tier[] = [
  { months: 0, emoji: 'badgenitroiniciante', labelKey: 'userinfo.nitroTier.0' },
  { months: 1, emoji: 'badgenitrobronze', labelKey: 'userinfo.nitroTier.1' },
  { months: 3, emoji: 'badgenitroprata', labelKey: 'userinfo.nitroTier.3' },
  { months: 6, emoji: 'badgenitroouro', labelKey: 'userinfo.nitroTier.6' },
  { months: 12, emoji: 'badgenitroplatina', labelKey: 'userinfo.nitroTier.12' },
  { months: 24, emoji: 'badgenitrodiamante', labelKey: 'userinfo.nitroTier.24' },
  { months: 36, emoji: 'badgenitroesmeralda', labelKey: 'userinfo.nitroTier.36' },
  { months: 60, emoji: 'badgenitrorubi', labelKey: 'userinfo.nitroTier.60' },
  { months: 72, emoji: 'badgenitroopala', labelKey: 'userinfo.nitroTier.72' },
];

export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

/** Índice do tier atual: o último já alcançado (impulso começa no nível 1). */
export function currentTierIndex(tiers: Tier[], since: Date, now = new Date()): number {
  let idx = 0;
  tiers.forEach((tier, i) => { if (addMonths(since, tier.months) <= now) idx = i; });
  return idx;
}

function fmt(date: Date, lang?: string | null): string {
  const locale = lang === 'en-US' || lang === 'es-ES' ? lang : 'pt-BR';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Recife',
  }).format(date).replace(',', ' às');
}

function roundRect(ctx: any, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Canvas preto/roxo 3x3 igual referência, com emojis originais do CDN. */
export async function evolutionImage(opts: {
  kind: 'boost' | 'nitro'; name: string; avatarUrl: string;
  since: Date; lang?: string | null; now?: Date;
}): Promise<Buffer> {
  const tiers = opts.kind === 'boost' ? BOOST_TIERS : NITRO_TIERS;
  const now = opts.now ?? new Date();
  const current = currentTierIndex(tiers, opts.since, now);
  const W = 900, H = 1080;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(W / 2, 180, 60, W / 2, 180, 760);
  grad.addColorStop(0, '#2a0a3d'); grad.addColorStop(0.55, '#12041f'); grad.addColorStop(1, '#050505');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  // Avatar circular com anel roxo
  try {
    const avatar = await loadImage(opts.avatarUrl);
    ctx.save();
    ctx.beginPath(); ctx.arc(W / 2, 105, 62, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(avatar, W / 2 - 62, 43, 124, 124);
    ctx.restore();
  } catch { /* sem avatar, segue */ }
  ctx.beginPath(); ctx.arc(W / 2, 105, 66, 0, Math.PI * 2);
  ctx.strokeStyle = '#a259ff'; ctx.lineWidth = 5; ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(t(opts.lang, opts.kind === 'boost' ? 'userinfo.opt.boostEvolution' : 'userinfo.opt.nitroEvolution'), W / 2, 235);
  ctx.font = '28px sans-serif'; ctx.fillStyle = '#cbb8e8';
  ctx.fillText(`${t(opts.lang, 'userinfo.evolution.of')}: ${opts.name}`, W / 2, 278);

  const cellW = 260, cellH = 215, gap = 24, startX = (W - cellW * 3 - gap * 2) / 2, startY = 315;
  for (let i = 0; i < tiers.length; i++) {
    const tier = tiers[i];
    const x = startX + (i % 3) * (cellW + gap);
    const y = startY + Math.floor(i / 3) * (cellH + gap);
    const isCurrent = i === current;
    const reached = i <= current;
    roundRect(ctx, x, y, cellW, cellH, 22);
    ctx.fillStyle = isCurrent ? '#1d0b33' : '#0d0d12'; ctx.fill();
    ctx.strokeStyle = isCurrent ? '#a259ff' : '#2a2a2a'; ctx.lineWidth = isCurrent ? 3 : 1.5; ctx.stroke();

    try {
      const img = await loadImage(`https://cdn.discordapp.com/emojis/${EMOJIS[tier.emoji].id}.png?size=128`);
      ctx.globalAlpha = reached ? 1 : 0.85;
      ctx.drawImage(img, x + cellW / 2 - 42, y + 22, 84, 84);
      ctx.globalAlpha = 1;
    } catch { /* emoji fora, célula fica sem imagem */ }

    const date = addMonths(opts.since, tier.months);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px sans-serif';
    const label = opts.kind === 'boost'
      ? `${t(opts.lang, 'userinfo.evolution.level')} ${i + 1}${isCurrent ? ` (${t(opts.lang, 'userinfo.evolution.current')})` : ''}`
      : `${t(opts.lang, tier.labelKey as never)}${isCurrent ? ` (${t(opts.lang, 'userinfo.evolution.current')})` : ''}`;
    ctx.fillText(label, x + cellW / 2, y + 148);
    ctx.font = '21px sans-serif';
    ctx.fillStyle = isCurrent ? '#7ee787' : '#9a9aa3';
    ctx.fillText(fmt(date, opts.lang), x + cellW / 2, y + 182);
  }
  ctx.fillStyle = '#8a8a93'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('Kurova', 36, H - 30);
  return canvas.toBuffer('image/png');
}
