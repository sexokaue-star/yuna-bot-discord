// Emojis próprios da Kurova (application emojis no Discord + PNGs em assets/emojis/).
// No site, os ícones são SVG inline monocromáticos (src/services/icons.ts).
export const EMOJIS = {
  bank: { id: '1587278377406955520', name: 'kurova_bank', fallback: '🏦' },
  check: { id: '1587278383446757618', name: 'kurova_check', fallback: '✅' },
  clock: { id: '1587278389998395463', name: 'kurova_clock', fallback: '🕐' },
  coin: { id: '1587278399121129563', name: 'kurova_coin', fallback: '🪙' },
  crown: { id: '1587278406951903253', name: 'kurova_crown', fallback: '👑' },
  daily: { id: '1587278413239029903', name: 'kurova_daily', fallback: '📅' },
  error: { id: '1587278420050706505', name: 'kurova_error', fallback: '❌' },
  fire: { id: '1587278425519820830', name: 'kurova_fire', fallback: '🔥' },
  gear: { id: '1587278431261823171', name: 'kurova_gear', fallback: '⚙️' },
  gift: { id: '1587278438719561919', name: 'kurova_gift', fallback: '🎁' },
  heart: { id: '1587278445497425971', name: 'kurova_heart', fallback: '🖤' },
  info: { id: '1587278452887785682', name: 'kurova_info', fallback: 'ℹ️' },
  loading: { id: '1587278459640750160', name: 'kurova_loading', fallback: '⏳' },
  paw: { id: '1587278466015953029', name: 'kurova_paw', fallback: '🐾' },
  shield: { id: '1587278472932495391', name: 'kurova_shield', fallback: '🛡️' },
  shop: { id: '1587278479563428030', name: 'kurova_shop', fallback: '🛒' },
  star: { id: '1587278486085566576', name: 'kurova_star', fallback: '⭐' },
  sword: { id: '1587278492674957464', name: 'kurova_sword', fallback: '⚔️' },
  ticket: { id: '1587278499146764359', name: 'kurova_ticket', fallback: '🎫' },
  trophy: { id: '1587278507996741703', name: 'kurova_trophy', fallback: '🏆' },
  warning: { id: '1587278513738612930', name: 'kurova_warning', fallback: '⚠️' },
  wave: { id: '1587278521552736419', name: 'kurova_wave', fallback: '👋' },
  badgeactivedev: { id: '1587318580658049166', name: 'badge_activedev', fallback: '✦' },
  badgebalance: { id: '1587318585049612489', name: 'badge_balance', fallback: '✦' },
  badgebooster: { id: '1587318589768212510', name: 'badge_booster', fallback: '✦' },
  badgebravery: { id: '1587318593572573376', name: 'badge_bravery', fallback: '✦' },
  badgebrilliance: { id: '1587318597875793950', name: 'badge_brilliance', fallback: '✦' },
  badgebughunter: { id: '1587318608235724922', name: 'badge_bughunter', fallback: '✦' },
  badgecertifiedmod: { id: '1587318613818220584', name: 'badge_certifiedmod', fallback: '✦' },
  badgeearlysupporter: { id: '1587318617320718346', name: 'badge_earlysupporter', fallback: '✦' },
  badgenitro: { id: '1587318622576185395', name: 'badge_nitro', fallback: '✦' },
  badgepartner: { id: '1587318626912968734', name: 'badge_partner', fallback: '✦' },
  badgestaff: { id: '1587318630738034918', name: 'badge_staff', fallback: '✦' },
  badgeverifieddev: { id: '1587318633607077919', name: 'badge_verifieddev', fallback: '✦' },
} as const;

export type EmojiName = keyof typeof EMOJIS;

/** Referência <:nome:id> para mensagens; fallback unicode se o id sumir. */
export function emoji(name: EmojiName): string {
  const e: { id: string; name: string; fallback: string } = EMOJIS[name];
  return e.id ? `<:${e.name}:${e.id}>` : e.fallback;
}
