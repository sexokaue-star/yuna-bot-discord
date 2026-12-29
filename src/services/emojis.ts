// Emojis próprios da Kurova — geométricos low poly, branco e prata,
// facetados como a logo. Sem cor, sem rostinhos, sem emoji do sistema.
// Animação fica no CSS de views.ts (classes k-emoji--*), respeitando o
// botão de animações e prefers-reduced-motion.
export type KurovaEmoji = 'heart' | 'coin' | 'star' | 'shield' | 'envelope' | 'ticket' | 'gear' | 'bell' | 'check';

// Facetas: triângulos em tons de prata sobre a silhueta de cada símbolo.
const BODIES: Record<KurovaEmoji, string> = {
  heart: `
    <polygon class="k-f1" points="32,58 10,34 32,40"/>
    <polygon class="k-f2" points="32,58 54,34 32,40"/>
    <polygon class="k-f3" points="10,34 14,14 32,22 32,40"/>
    <polygon class="k-f4" points="54,34 50,14 32,22 32,40"/>
    <polygon class="k-f2" points="14,14 24,8 32,22"/>
    <polygon class="k-f1" points="50,14 40,8 32,22"/>`,
  coin: `
    <g class="k-spin">
      <polygon class="k-f2" points="32,6 50,14 32,32"/>
      <polygon class="k-f3" points="50,14 58,32 32,32"/>
      <polygon class="k-f4" points="58,32 50,50 32,32"/>
      <polygon class="k-f2" points="50,50 32,58 32,32"/>
      <polygon class="k-f1" points="32,58 14,50 32,32"/>
      <polygon class="k-f3" points="14,50 6,32 32,32"/>
      <polygon class="k-f4" points="6,32 14,14 32,32"/>
      <polygon class="k-f1" points="14,14 32,6 32,32"/>
      <polygon class="k-f5" points="32,20 42,32 32,44 22,32"/>
    </g>`,
  star: `
    <polygon class="k-f1" points="32,4 38,24 32,34"/>
    <polygon class="k-f3" points="32,4 26,24 32,34"/>
    <polygon class="k-f2" points="38,24 58,24 42,37 32,34"/>
    <polygon class="k-f4" points="26,24 6,24 22,37 32,34"/>
    <polygon class="k-f3" points="42,37 48,58 32,45 32,34"/>
    <polygon class="k-f2" points="22,37 16,58 32,45 32,34"/>`,
  shield: `
    <polygon class="k-f1" points="32,4 52,11 32,32"/>
    <polygon class="k-f3" points="32,4 12,11 32,32"/>
    <polygon class="k-f2" points="52,11 52,30 32,32"/>
    <polygon class="k-f4" points="12,11 12,30 32,32"/>
    <polygon class="k-f3" points="52,30 32,60 32,32"/>
    <polygon class="k-f2" points="12,30 32,60 32,32"/>
    <polyline class="k-checkmark" points="22,31 29,38 43,23"/>`,
  envelope: `
    <polygon class="k-f3" points="6,18 32,38 6,50"/>
    <polygon class="k-f4" points="58,18 32,38 58,50"/>
    <polygon class="k-f2" points="6,50 32,38 58,50"/>
    <polygon class="k-f1 k-flap" points="6,18 58,18 32,38"/>`,
  gear: `
    <g class="k-gear-spin">
      <polygon class="k-f2" points="27,4 37,4 40,14 32,32 24,14"/>
      <polygon class="k-f3" points="52,12 59,19 50,27 32,32 40,14"/>
      <polygon class="k-f4" points="60,27 60,37 50,40 32,32 50,27"/>
      <polygon class="k-f2" points="59,45 52,52 40,50 32,32 50,40"/>
      <polygon class="k-f3" points="37,60 27,60 24,50 32,32 40,50"/>
      <polygon class="k-f4" points="12,52 5,45 14,40 32,32 24,50"/>
      <polygon class="k-f2" points="4,37 4,27 14,24 32,32 14,40"/>
      <polygon class="k-f3" points="5,19 12,12 24,14 32,32 14,24"/>
      <polygon class="k-hole-poly" points="32,22 42,32 32,42 22,32"/>
    </g>`,
  bell: `
    <g class="k-bell-swing">
      <polygon class="k-f1" points="32,6 40,14 32,20 24,14"/>
      <polygon class="k-f3" points="24,14 32,20 20,42 14,42"/>
      <polygon class="k-f2" points="40,14 32,20 44,42 50,42"/>
      <polygon class="k-f4" points="32,20 20,42 44,42"/>
      <polygon class="k-f2" points="12,42 52,42 56,50 8,50"/>
      <polygon class="k-f1" points="32,50 39,57 32,62 25,57"/>
    </g>`,
  check: `
    <polygon class="k-f2" points="32,5 51,13 32,32"/>
    <polygon class="k-f3" points="51,13 59,32 32,32"/>
    <polygon class="k-f4" points="59,32 51,51 32,32"/>
    <polygon class="k-f2" points="51,51 32,59 32,32"/>
    <polygon class="k-f1" points="32,59 13,51 32,32"/>
    <polygon class="k-f3" points="13,51 5,32 32,32"/>
    <polygon class="k-f4" points="5,32 13,13 32,32"/>
    <polygon class="k-f1" points="13,13 32,5 32,32"/>
    <polyline class="k-checkmark" points="20,33 28,41 45,23"/>`,
  ticket: `
    <polygon class="k-f3" points="6,16 32,16 20,32 6,32"/>
    <polygon class="k-f2" points="32,16 58,16 58,32 44,32 20,32"/>
    <polygon class="k-f4" points="6,32 20,32 32,48 6,48"/>
    <polygon class="k-f1" points="20,32 44,32 58,32 58,48 32,48"/>
    <line class="k-dash" x1="45" y1="18" x2="45" y2="46"/>`,
};

const LABELS: Record<KurovaEmoji, string> = {
  heart: 'coração geométrico da Kurova', coin: 'moeda geométrica da Kurova', star: 'estrela geométrica da Kurova',
  shield: 'escudo geométrico da Kurova', envelope: 'envelope geométrico da Kurova', ticket: 'ticket geométrico da Kurova',
  gear: 'engrenagem geométrica da Kurova', bell: 'sino geométrico da Kurova', check: 'certinho geométrico da Kurova',
};

/** Emoji animado da Kurova (SVG inline facetado). 64px nos cartões, menor no menu/botões. */
export function kurovaEmoji(name: KurovaEmoji, size = 64): string {
  return `<svg class="k-emoji k-emoji--${name}" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="${LABELS[name]}">${BODIES[name]}</svg>`;
}

/** Coração geométrico grande (compatibilidade; a home usa a logo original). */
export function heartMascot(size = 300): string {
  return `<svg class="k-mascot" id="k-mascot" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="Kurova, coração geométrico">${BODIES.heart}</svg>`;
}
