// Ícones próprios da Kurova para o site: flat, branco/prata facetados no tema geométrico (currentColor via CSS),
// inline SVG — sem emoji unicode e sem arquivo externo.
const PATHS: Record<string, string> = {
  heart: '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>',
  coin: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="7.2" fill="none" stroke="#050505" stroke-width="1.4"/><text x="12" y="16.5" text-anchor="middle" font-size="11" font-weight="800" fill="#050505" font-family="inherit">K</text>',
  bank: '<path d="M12 2 23 8H1z"/><rect x="2" y="10" width="20" height="2"/><rect x="4" y="14" width="3" height="6"/><rect x="10.5" y="14" width="3" height="6"/><rect x="17" y="14" width="3" height="6"/><rect x="2" y="21" width="20" height="2"/>',
  star: '<path d="M12 1.8l3.1 6.9 7.5.8-5.6 5.1 1.6 7.4L12 18.3 5.4 22l1.6-7.4L1.4 9.5l7.5-.8z"/>',
  shield: '<path d="M12 1.5 21 5v6c0 5.5-3.8 9.7-9 11.5C6.8 20.7 3 16.5 3 11V5z"/><path d="M8.2 12.2l2.6 2.6 5-5.4" fill="none" stroke="#050505" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  wave: '<rect x="4" y="6" width="2.6" height="9" rx="1.3"/><rect x="8" y="3.5" width="2.6" height="11.5" rx="1.3"/><rect x="12" y="4.5" width="2.6" height="10.5" rx="1.3"/><rect x="16" y="6.5" width="2.6" height="8.5" rx="1.3"/><path d="M3.5 13.5c0 4.8 3.4 8 8.5 8s8.5-3.2 8.5-8v-1.2l-2.9 2.4H6.4z"/>',
  ticket: '<path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5z"/><line x1="14.5" y1="7" x2="14.5" y2="17" stroke="#050505" stroke-width="1.6" stroke-dasharray="2.4 2.4"/>',
  gear: '<path d="M10.2 2h3.6l.7 3.4 3.2-1.2 2.5 2.5-1.2 3.2 3.4.7v3.6l-3.4.7 1.2 3.2-2.5 2.5-3.2-1.2-.7 3.4h-3.6l-.7-3.4-3.2 1.2-2.5-2.5 1.2-3.2L1.6 13.6V10l3.4-.7L3.8 6.1l2.5-2.5 3.2 1.2z" transform="translate(0.8,0)"/><circle cx="12" cy="11.8" r="3.4" fill="#050505"/>',
  check: '<circle cx="12" cy="12" r="10"/><path d="M7.5 12.6l3 3 6-6.8" fill="none" stroke="#050505" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  error: '<circle cx="12" cy="12" r="10"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#050505" stroke-width="2.4" stroke-linecap="round"/>',
  warning: '<path d="M12 2.5 23 21H1z"/><rect x="11" y="9.5" width="2" height="6.5" fill="#050505"/><circle cx="12" cy="18.6" r="1.3" fill="#050505"/>',
  info: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="7.6" r="1.5" fill="#050505"/><rect x="10.9" y="10.6" width="2.2" height="7" fill="#050505"/>',
  trophy: '<path d="M6 2h12v6a6 6 0 0 1-12 0z"/><path d="M6 4H3.5a3.5 3.5 0 0 0 3.6 5.4L6 6.8zM18 4h2.5a3.5 3.5 0 0 1-3.6 5.4L18 6.8z"/><path d="M10.5 13.5h3l.8 4.5h-4.6z"/><rect x="6.5" y="19" width="11" height="2.6"/>',
  crown: '<path d="M2.5 18 1.8 6.5 8 11l4-7.5L16 11l6.2-4.5L21.5 18z"/><rect x="2.5" y="19.5" width="19" height="2.4"/>',
  gift: '<rect x="3.5" y="10" width="17" height="11"/><rect x="2.5" y="6.5" width="19" height="3.8" opacity=".55"/><rect x="11" y="6.5" width="2" height="14.5" fill="#050505"/><circle cx="8" cy="4" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="16" cy="4" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  fire: '<path d="M12 1.5c1 3.8 6.5 6.6 6.5 12a6.5 6.5 0 0 1-13 0c0-2.6 1.2-4.4 2.6-6.3.5 1.3 1.3 2.2 2.4 2.8C10 7 10.6 4 12 1.5z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6.5V12l4 2.4" fill="none" stroke="#050505" stroke-width="2.2" stroke-linecap="round"/>',
  daily: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><rect x="3" y="5" width="18" height="4.5" opacity=".55"/><rect x="7" y="2.5" width="2.2" height="5" rx="1.1"/><rect x="14.8" y="2.5" width="2.2" height="5" rx="1.1"/><text x="12" y="18.6" text-anchor="middle" font-size="9" font-weight="800" fill="#050505" font-family="inherit">7</text>',
  paw: '<ellipse cx="12" cy="16.5" rx="5.2" ry="4.4"/><ellipse cx="4.8" cy="11" rx="2.2" ry="3"/><ellipse cx="8.8" cy="7.4" rx="2.3" ry="3.2"/><ellipse cx="15.2" cy="7.4" rx="2.3" ry="3.2"/><ellipse cx="19.2" cy="11" rx="2.2" ry="3"/>',
  shop: '<path d="M2.5 3h2.6l2.5 12.5h11.6L21.5 7H6.2z"/><circle cx="9" cy="20" r="1.9"/><circle cx="17.5" cy="20" r="1.9"/>',
  sword: '<path d="M19.5 1.8 22.2 4.5 11 15.7 8.3 13z"/><path d="M6.8 11.5l5.7 5.7-1.8 1.8-5.7-5.7z"/><path d="M8.6 15.4l-4 4 1.8 1.8 4-4z"/><circle cx="3.8" cy="20.2" r="1.9"/>',
  loading: '<circle cx="12" cy="3.4" r="2"/><circle cx="18.1" cy="5.9" r="1.8" opacity=".85"/><circle cx="20.6" cy="12" r="1.6" opacity=".7"/><circle cx="18.1" cy="18.1" r="1.4" opacity=".55"/><circle cx="12" cy="20.6" r="1.2" opacity=".4"/><circle cx="5.9" cy="18.1" r="1.1" opacity=".3"/><circle cx="3.4" cy="12" r="1" opacity=".2"/><circle cx="5.9" cy="5.9" r=".9" opacity=".12"/>',
  userplus: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.9 3.1-6.5 7-6.5 1.5 0 2.9.4 4 1.1-.3.7-.5 1.5-.5 2.4H2z"/><path d="M17.8 13.5h2.2v3.3h3.3v2.2H20v3.3h-2.2V19h-3.3v-2.2h3.3z"/>',
  arrowleft: '<path d="M20 10.8H8.2l4.6-4.6L11.1 4.5 3.6 12l7.5 7.5 1.7-1.7-4.6-4.6H20z"/>',
  globe: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="4.2" ry="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.4 9h17.2M3.4 15h17.2" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  plus: '<path d="M10.8 3h2.4v7.8H21v2.4h-7.8V21h-2.4v-7.8H3v-2.4h7.8z"/>',
};

export type IconName = keyof typeof PATHS;

/** Ícone inline da Kurova (SVG, herda a cor prata do contexto). */
export function icon(name: IconName, size = 20): string {
  return `<svg class="ico-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">${PATHS[name]}</svg>`;
}
