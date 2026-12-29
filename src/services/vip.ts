// VIP por servidor pago com Pix via Mercado Pago (Orders API, Checkout
// Transparente). Preços definidos só aqui no servidor; o navegador nunca
// manda valor. Token e segredo do webhook vêm de variáveis de ambiente e
// nunca são logados.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const VIP_PLANS = {
  prata: { id: 'prata', name: 'Prata', amountCents: 790, days: 30 },
  diamante: { id: 'diamante', name: 'Diamante', amountCents: 1490, days: 30 },
} as const;
export type VipPlanId = keyof typeof VIP_PLANS;
export const isVipPlan = (v: unknown): v is VipPlanId => v === 'prata' || v === 'diamante';
export const PIX_EXPIRY_MINUTES = 30;
/** Validade do Pix: no máximo 30 min. O MP devolve date_of_expiration
 *  de ~24h por padrão; usar isso direto mostrava 1439:52 no contador. */
export function pixExpiry(now: Date, mpExpiresAt?: string | null): Date {
  const cap = now.getTime() + PIX_EXPIRY_MINUTES * 60000;
  const mp = mpExpiresAt ? Date.parse(mpExpiresAt) : NaN;
  return new Date(Number.isFinite(mp) ? Math.min(mp, cap) : cap);
}
/** Limita validade já salva (pedidos antigos com 24h) a createdAt+30min. */
export function clampPixExpiry(createdAt: Date | string, pixExpiresAt: Date | string | null): Date | null {
  if (!pixExpiresAt) return null;
  const cap = new Date(createdAt).getTime() + PIX_EXPIRY_MINUTES * 60000;
  return new Date(Math.min(new Date(pixExpiresAt).getTime(), cap));
}

export interface MpConfig { accessToken?: string; webhookSecret?: string; environment: 'test' | 'production'; simulateApproved: boolean }
export const mpConfigured = (c: MpConfig) => !!c.accessToken && !!c.webhookSecret;

export const amountToCents = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? Math.round(n * 100) : null;
};
export const centsToAmount = (cents: number) => (cents / 100).toFixed(2);

/** Valida x-signature do Mercado Pago: HMAC-SHA256 do manifesto
 *  id:<data.id>;request-id:<x-request-id>;ts:<ts>; com o segredo da aplicação. */
export function verifyMpSignature(opts: {
  signatureHeader: string | undefined; requestId: string | undefined;
  dataId: string | undefined; secret: string | undefined;
}): boolean {
  const { signatureHeader, requestId, dataId, secret } = opts;
  if (!signatureHeader || !dataId || !secret) return false;
  let ts = ''; let v1 = '';
  for (const part of signatureHeader.split(',')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === 'ts') ts = rest.join('=');
    if (k === 'v1') v1 = rest.join('=');
  }
  if (!ts || !/^[a-f0-9]{64}$/i.test(v1)) return false;
  // data.id alfanumérico vai em minúsculas no manifesto (doc oficial).
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  let manifest = `id:${id};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest('hex');
  return timingSafeEqual(Buffer.from(expected), Buffer.from(v1.toLowerCase()));
}

export interface MpOrder {
  id: string; status: string; statusDetail: string; externalReference: string | null;
  totalCents: number | null; paymentId: string | null; paymentStatus: string | null;
  qrCode: string | null; qrCodeBase64: string | null; expiresAt: string | null;
  metadata: Record<string, unknown> | null;
}

export function parseMpOrder(raw: any): MpOrder {
  const pay = raw?.transactions?.payments?.[0] ?? {};
  const pm = pay?.payment_method ?? {};
  return {
    id: String(raw?.id ?? ''),
    status: String(raw?.status ?? ''),
    statusDetail: String(raw?.status_detail ?? ''),
    externalReference: typeof raw?.external_reference === 'string' ? raw.external_reference : null,
    totalCents: amountToCents(raw?.total_amount ?? pay?.amount),
    paymentId: pay?.id ? String(pay.id) : null,
    paymentStatus: pay?.status ? String(pay.status) : null,
    qrCode: typeof pm.qr_code === 'string' && pm.qr_code ? pm.qr_code : null,
    qrCodeBase64: typeof pm.qr_code_base64 === 'string' && pm.qr_code_base64 ? pm.qr_code_base64 : null,
    expiresAt: typeof pay?.date_of_expiration === 'string' ? pay.date_of_expiration : null,
    metadata: raw?.metadata && typeof raw.metadata === 'object' ? raw.metadata : null,
  };
}

/** approved | pending | expired | rejected a partir do status da order/pagamento. */
export function mpOrderState(o: MpOrder): 'approved' | 'pending' | 'expired' | 'rejected' {
  const s = `${o.status} ${o.statusDetail} ${o.paymentStatus ?? ''}`.toLowerCase();
  if (/\b(processed|accredited|approved)\b/.test(s) && !/waiting|action_required/.test(s)) return 'approved';
  if (/expired|cancel/.test(s)) return 'expired';
  if (/reject|refus|failed|error/.test(s)) return 'rejected';
  return 'pending';
}

/** Confere a order consultada na API contra o pedido salvo: referência,
 *  valor exato do plano e (se vier) guild/plano nos metadados. */
export function mpOrderMatches(o: MpOrder, order: { id: string; guildId: string; plan: VipPlanId; amountCents: number }): boolean {
  if (o.externalReference !== order.id) return false;
  if (o.totalCents !== order.amountCents) return false;
  if (o.metadata) {
    const g = o.metadata.guild_id; const p = o.metadata.plan;
    if (g !== undefined && String(g) !== order.guildId) return false;
    if (p !== undefined && String(p) !== order.plan) return false;
  }
  return true;
}

type FetchFn = typeof fetch;
/** Detalhe sanitizado do erro do MP (errors[], cause, message,
 *  error_description...), sem token/e-mail/valores longos, p/ log. */
export function mpErrorDetail(data: any): string {
  const parts: string[] = [];
  const push = (v: unknown) => {
    if (v === null || v === undefined) return;
    const s = String(v).trim();
    if (s && !parts.includes(s)) parts.push(s);
  };
  const walk = (node: any, depth: number) => {
    if (!node || depth > 3) return;
    if (Array.isArray(node)) { node.slice(0, 5).forEach((n) => walk(n, depth + 1)); return; }
    if (typeof node !== 'object') return;
    push(node.code); push(node.error_code);
    push(node.message); push(node.description); push(node.detail);
    push(node.error_description); push(node.error);
    if (node.field) push(`campo: ${node.field}`);
    walk(node.errors, depth + 1);
    walk(node.cause, depth + 1);
    walk(node.causes, depth + 1);
  };
  walk(data, 0);
  return parts.join(' | ')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[e-mail]')
    .replace(/\b(APP_USR|TEST)-[A-Za-z0-9-]+/g, '[token]')
    .replace(/\bBearer\s+\S+/gi, 'Bearer [token]')
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, '[valor]')
    .slice(0, 500);
}
async function mpFetch(cfg: MpConfig, path: string, init: RequestInit, fetchFn: FetchFn) {
  const res = await fetchFn(`https://api.mercadopago.com${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${cfg.accessToken}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const data: any = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = mpErrorDetail(data);
    throw Object.assign(new Error(`Mercado Pago respondeu ${res.status}${detail ? `: ${detail}` : ''}`), { status: 502, mpStatus: res.status });
  }
  return data;
}

export async function createPixOrder(cfg: MpConfig, input: {
  orderId: string; guildId: string; plan: VipPlanId; payerEmail: string; idempotencyKey: string;
}, fetchFn: FetchFn = fetch): Promise<MpOrder> {
  const plan = VIP_PLANS[input.plan];
  const payer: Record<string, string> = { email: input.payerEmail };
  // Simulação oficial de aprovação no ambiente de teste: first_name APRO.
  // Ignorado em produção para nunca aprovar cobrança real sozinha.
  if (cfg.environment === 'test' && cfg.simulateApproved) payer.first_name = 'APRO';
  const raw = await mpFetch(cfg, '/v1/orders', {
    method: 'POST',
    headers: { 'X-Idempotency-Key': input.idempotencyKey },
    body: JSON.stringify({
      type: 'online',
      processing_mode: 'automatic',
      external_reference: input.orderId,
      total_amount: centsToAmount(plan.amountCents),
      // Payload mínimo oficial do Pix automático: expiration_time é do
      // modo manual e description/metadata fora do exemplo recusavam
      // com 400. Validade de 30 min fica no banco (pix_expires_at) e a
      // conferência guild/plano é external_reference + valor.
      payer,
      transactions: { payments: [{ amount: centsToAmount(plan.amountCents), payment_method: { id: 'pix', type: 'bank_transfer' } }] },
    }),
  }, fetchFn);
  return parseMpOrder(raw);
}

export async function getMpOrder(cfg: MpConfig, mpOrderId: string, fetchFn: FetchFn = fetch): Promise<MpOrder> {
  return parseMpOrder(await mpFetch(cfg, `/v1/orders/${encodeURIComponent(mpOrderId)}`, { method: 'GET' }, fetchFn));
}

/** Nova validade: mesmo plano ativo soma 30 dias; plano diferente começa
 *  agora+30 sem perder validade maior já paga. */
export function nextVipExpiry(now: Date, current: { plan: string; expiresAt: Date } | null, plan: VipPlanId): Date {
  const days = VIP_PLANS[plan].days * 864e5;
  if (current && current.expiresAt > now) {
    if (current.plan === plan) return new Date(current.expiresAt.getTime() + days);
    return new Date(Math.max(now.getTime() + days, current.expiresAt.getTime()));
  }
  return new Date(now.getTime() + days);
}
