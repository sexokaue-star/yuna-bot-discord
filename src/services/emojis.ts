// Emojis próprios da Kurova — "noite da Kurova": 9 SVG animados em CSS,
// mesmo traço arredondado, rostinho fofo, rosa #ff6fae + lilás #a98bff.
// Sem emoji do sistema e sem ícone cinza. Animação fica no CSS de views.ts
// (classes k-emoji--*), respeitando o botão de animações e reduced-motion.
export type KurovaEmoji = 'heart' | 'coin' | 'star' | 'shield' | 'envelope' | 'ticket' | 'gear' | 'bell' | 'check';

const face = (cx = 32, cy = 34) => `
  <g class="k-face">
    <ellipse class="k-eye" cx="${cx - 8}" cy="${cy}" rx="3.1" ry="4.2"/>
    <ellipse class="k-eye" cx="${cx + 8}" cy="${cy}" rx="3.1" ry="4.2"/>
    <circle class="k-spark" cx="${cx - 7}" cy="${cy - 1.6}" r="1.1"/>
    <circle class="k-spark" cx="${cx + 9}" cy="${cy - 1.6}" r="1.1"/>
    <path class="k-mouth" d="M${cx - 3.4} ${cy + 5.4} Q${cx} ${cy + 9} ${cx + 3.4} ${cy + 5.4}"/>
    <ellipse class="k-cheek" cx="${cx - 14}" cy="${cy + 5}" rx="4.4" ry="2.7"/>
    <ellipse class="k-cheek" cx="${cx + 14}" cy="${cy + 5}" rx="4.4" ry="2.7"/>
  </g>`;

const BODIES: Record<KurovaEmoji, string> = {
  heart: `
    <path class="k-body k-fill-pink" d="M32 56C14 43.5 7.5 33.6 7.5 23.8 7.5 14.6 14.3 8 22.2 8c4.5 0 8 2.1 9.8 5.2C33.8 10.1 37.3 8 41.8 8c7.9 0 14.7 6.6 14.7 15.8 0 9.8-6.5 19.7-24.5 32.2z"/>
    <ellipse class="k-shine" cx="20" cy="19" rx="5.5" ry="3.4" transform="rotate(-28 20 19)"/>
    ${face(32, 30)}`,
  coin: `
    <g class="k-spin">
      <circle class="k-body k-fill-gold" cx="32" cy="32" r="24"/>
      <circle class="k-ring" cx="32" cy="32" r="18.5"/>
      ${face(32, 30)}
    </g>`,
  star: `
    <path class="k-body k-fill-lilac" d="M32 5l6.8 15.4L55.5 22l-12.4 11.2 3.5 16.4L32 41.4l-14.6 8.2 3.5-16.4L8.5 22l16.7-1.6z"/>
    <ellipse class="k-shine" cx="24" cy="20" rx="4.6" ry="2.8" transform="rotate(-30 24 20)"/>
    ${face(32, 31)}`,
  shield: `
    <path class="k-body k-fill-lilac" d="M32 5l19 6.5V27c0 14.5-8 25.4-19 31C21 52.4 13 41.5 13 27V11.5z"/>
    <path class="k-inner" d="M32 11.5l13 4.4V27c0 11-5.8 19.6-13 24.2C24.8 46.6 19 38 19 27V15.9z"/>
    ${face(32, 29)}`,
  envelope: `
    <rect class="k-body k-fill-lilac" x="7" y="17" width="50" height="34" rx="7"/>
    <path class="k-flap" d="M9 19.5 32 38l23-18.5c-.7-1.5-2.2-2.5-4-2.5H13c-1.8 0-3.3 1-4 2.5z"/>
    <path class="k-heart-mini" d="M32 47.5c-4.6-3.4-6.2-5.6-6.2-7.9 0-2.2 1.7-3.7 3.6-3.7 1.1 0 2 .5 2.6 1.4.6-.9 1.5-1.4 2.6-1.4 1.9 0 3.6 1.5 3.6 3.7 0 2.3-1.6 4.5-6.2 7.9z"/>
    ${face(32, 29)}`,
  gear: `
    <g class="k-gear-spin">
      <path class="k-body k-fill-lilac" d="M27 6h10l1.8 8.2 7.8-2.8 7 7-2.8 7.8L59 28v10l-8.2 1.8 2.8 7.8-7 7-7.8-2.8L37 60H27l-1.8-8.2-7.8 2.8-7-7 2.8-7.8L5 38V28l8.2-1.8-2.8-7.8 7-7 7.8 2.8z" transform="scale(.92) translate(2.8,2.8)"/>
      <circle class="k-inner" cx="32" cy="32" r="13.5"/>
    </g>
    ${face(32, 30)}`,
  bell: `
    <g class="k-bell-swing">
      <circle class="k-body k-fill-pink" cx="32" cy="10" r="4.6"/>
      <path class="k-body k-fill-gold" d="M32 13c8.8 0 14 6.4 14 16.5 0 7.4 2.4 11 5 14.5H13c2.6-3.5 5-7.1 5-14.5C18 19.4 23.2 13 32 13z"/>
      <circle class="k-body k-fill-pink" cx="32" cy="51" r="5.4"/>
    </g>
    ${face(32, 29)}`,
  check: `
    <circle class="k-body k-fill-lilac" cx="32" cy="32" r="24"/>
    <path class="k-checkmark" d="M20 33.5l8 8L45 24"/>
    ${face(32, 40)}`,
  ticket: `
    <path class="k-body k-fill-pink" d="M10 16h44a4 4 0 0 1 4 4v6a6 6 0 0 0 0 12v6a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4v-6a6 6 0 0 0 0-12v-6a4 4 0 0 1 4-4z"/>
    <line class="k-dash" x1="43" y1="19" x2="43" y2="45"/>
    <circle class="k-hole" cx="50.5" cy="32" r="3.2"/>
    ${face(25, 30)}`,
};

const LABELS: Record<KurovaEmoji, string> = {
  heart: 'coração da Kurova', coin: 'moeda da Kurova', star: 'estrela da Kurova',
  shield: 'escudo da Kurova', envelope: 'envelope da Kurova', ticket: 'ticket da Kurova',
  gear: 'engrenagem da Kurova', bell: 'sininho da Kurova', check: 'certinho da Kurova',
};

/** Emoji animado da Kurova (SVG inline). 64px nos cartões, menor no menu/botões. */
export function kurovaEmoji(name: KurovaEmoji, size = 64): string {
  return `<svg class="k-emoji k-emoji--${name}" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="${LABELS[name]}">${BODIES[name]}</svg>`;
}

/** Mascote grande da home: coração que flutua, olhos seguem o mouse (.k-pupil). */
export function heartMascot(size = 300): string {
  return `<svg class="k-mascot" id="k-mascot" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="Kurova, coração-mascote">
    <path class="k-body k-fill-pink" d="M32 56C14 43.5 7.5 33.6 7.5 23.8 7.5 14.6 14.3 8 22.2 8c4.5 0 8 2.1 9.8 5.2C33.8 10.1 37.3 8 41.8 8c7.9 0 14.7 6.6 14.7 15.8 0 9.8-6.5 19.7-24.5 32.2z"/>
    <ellipse class="k-shine" cx="20" cy="19" rx="5.5" ry="3.4" transform="rotate(-28 20 19)"/>
    <g class="k-face">
      <ellipse class="k-eye-white" cx="24" cy="30" rx="4.6" ry="5.6"/>
      <ellipse class="k-eye-white" cx="40" cy="30" rx="4.6" ry="5.6"/>
      <g class="k-pupils">
        <ellipse class="k-eye" cx="24" cy="30.6" rx="2.5" ry="3.4"/>
        <ellipse class="k-eye" cx="40" cy="30.6" rx="2.5" ry="3.4"/>
        <circle class="k-spark" cx="24.9" cy="29.4" r=".95"/>
        <circle class="k-spark" cx="40.9" cy="29.4" r=".95"/>
      </g>
      <path class="k-mouth" d="M28.4 37.6Q32 41 35.6 37.6"/>
      <ellipse class="k-cheek" cx="17.5" cy="36" rx="4.6" ry="2.8"/>
      <ellipse class="k-cheek" cx="46.5" cy="36" rx="4.6" ry="2.8"/>
    </g>
  </svg>`;
}
