/* Desenul cartierului general: fiecare lucru cumpărat apare pe teren. SVG simplu, generat din cod. */
import { owned } from '../campaign.js';
import { t } from '../i18n.js';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function hqArt(items = {}) {
  const o = id => owned(items, id) > 0, n = id => owned(items, id), P = [];
  const add = s => P.push(s);
  add('<rect width="640" height="240" fill="#4d6a31"/>');
  for (let i = 0; i < 60; i++) { const x = (i * 97) % 640, y = (i * 53) % 240; add(`<rect x="${x}" y="${y}" width="5" height="3" fill="#5f8141" opacity=".7"/>`); }
  if (!o('land')) {
    add('<rect x="120" y="40" width="400" height="160" fill="none" stroke="#d8c38f" stroke-width="3" stroke-dasharray="10 8"/>');
    add(`<g transform="translate(300 105)"><rect x="-4" y="0" width="8" height="40" fill="#5c3b1a"/><rect x="-46" y="-26" width="92" height="34" fill="#e8d9a0" stroke="#14160f" stroke-width="2"/><text x="0" y="-4" font-family="Black Ops One, sans-serif" font-size="14" text-anchor="middle" fill="#14160f">${esc(t('hq.forSale'))}</text></g>`);
    return svg(P);
  }
  // gard și poartă
  add('<rect x="20" y="16" width="600" height="208" fill="#6b7a45" opacity=".35"/>');
  add('<rect x="20" y="16" width="600" height="208" fill="none" stroke="#8a6a40" stroke-width="5" stroke-dasharray="14 6"/>');
  add('<rect x="290" y="210" width="60" height="16" fill="#4d6a31"/><rect x="286" y="206" width="8" height="22" fill="#5c3b1a"/><rect x="346" y="206" width="8" height="22" fill="#5c3b1a"/>');
  add('<path d="M120 224 C 220 180, 320 190, 320 120" stroke="#8f7650" stroke-width="22" fill="none" opacity=".8"/>');
  // steag
  add('<g transform="translate(320 104)"><rect x="-2" y="-40" width="4" height="44" fill="#14160f"/><path d="M2 -40 L30 -32 L2 -24 Z" fill="#ff7a1a"/><circle cx="0" cy="6" r="8" fill="#000" opacity=".25"/></g>');
  if (o('barracks')) add(bldg(40, 34, 170, 70, '#7c7a62', '#5c5a46', esc(t('shop.barracks').toUpperCase())));
  else add('<g transform="translate(70 50)"><path d="M0 50 L45 0 L90 50 Z" fill="#6b7a3a" stroke="#14160f" stroke-width="2"/><path d="M45 0 L45 50" stroke="#14160f"/></g>');
  if (o('armory')) add(bldg(40, 130, 110, 60, '#6a6d64', '#4a4d44', esc(t('shop.armory').toUpperCase())));
  if (o('infirmary')) add(bldg(440, 34, 120, 62, '#e6e2d6', '#c9c4b5', '', '<rect x="492" y="52" width="16" height="36" fill="#c23b2e"/><rect x="482" y="62" width="36" height="16" fill="#c23b2e"/>'));
  if (o('radio')) add('<g transform="translate(400 40)"><path d="M0 70 L10 0 L20 70" stroke="#b5b8ae" stroke-width="3" fill="none"/><path d="M3 50 L17 50 M5 30 L15 30 M8 12 L12 12" stroke="#b5b8ae" stroke-width="2"/><circle cx="10" cy="0" r="4" fill="#e0412f"/><path d="M-10 -6 A 22 22 0 0 1 30 -6" stroke="#e0412f" stroke-width="2" fill="none" opacity=".7"/></g>');
  if (o('bunker')) add('<g transform="translate(580 150)"><path d="M-36 30 A 36 30 0 0 1 36 30 Z" fill="#7d7c74" stroke="#14160f" stroke-width="2"/><rect x="-14" y="16" width="28" height="6" fill="#14160f"/></g>');
  if (o('range')) for (let i = 0; i < 3 + Math.min(n('marks'), 6); i++) add(`<g transform="translate(${170 + i * 22} 200)"><circle r="8" fill="#e8d9a0" stroke="#14160f"/><circle r="4.5" fill="#c23b2e"/><circle r="1.6" fill="#e8d9a0"/></g>`);
  if (o('sniper')) add('<g transform="translate(236 26)"><path d="M0 60 L6 8 L26 8 L32 60" stroke="#5c4a30" stroke-width="3" fill="none"/><path d="M3 40 L29 24 M3 24 L29 40" stroke="#5c4a30" stroke-width="2"/><rect x="0" y="0" width="32" height="10" fill="#7a6040" stroke="#14160f" stroke-width="2"/><path d="M16 4 L44 -2" stroke="#14160f" stroke-width="2.5"/></g>');
  if (o('depot')) for (const [x, y] of [[465, 150], [490, 150], [477, 132]]) add(`<rect x="${x}" y="${y}" width="24" height="18" fill="#4f5a2e" stroke="#14160f" stroke-width="2"/><rect x="${x + 7}" y="${y + 7}" width="10" height="3" fill="#e8d27a"/>`);
  if (o('heliport')) add('<g transform="translate(560 70)"><circle r="30" fill="#5f5e57" stroke="#d8b03a" stroke-width="3"/><text y="9" font-family="Black Ops One, sans-serif" font-size="26" text-anchor="middle" fill="#d8b03a">H</text></g>');
  if (o('air')) add('<g transform="translate(560 70) rotate(-20)"><ellipse rx="22" ry="8" fill="#4a5730"/><rect x="-36" y="-2" width="18" height="4" fill="#3a4426"/><rect x="-3" y="-30" width="6" height="60" fill="#2c331d" opacity=".9"/></g>');
  if (o('fitness')) for (let i = 0; i < Math.min(n('fitness'), 8); i++) add(`<rect x="${380 + i * 12}" y="196" width="4" height="${12 + (i % 3) * 4}" fill="#8a6a40"/>`);
  if (o('jeep')) add(`<g transform="translate(250 150) rotate(-15)"><rect x="-26" y="-15" width="52" height="30" rx="6" fill="#14160f"/><rect x="-25" y="-14" width="50" height="28" rx="5" fill="#6b7a3a"/><rect x="13" y="-12" width="10" height="24" fill="#4d5a26"/><rect x="5" y="-11" width="5" height="22" fill="#9fd0e6"/>${o('mg') ? '<rect x="-6" y="-2" width="30" height="4" fill="#14160f"/><circle cx="-6" r="6" fill="#3a3d36"/>' : ''}</g>`);
  return svg(P);
}
const bldg = (x, y, w, h, c1, c2, label, extra = '') => `<g><rect x="${x + 6}" y="${y + 6}" width="${w}" height="${h}" fill="#000" opacity=".25"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c1}" stroke="#14160f" stroke-width="2"/><rect x="${x}" y="${y}" width="${w}" height="${h / 2}" fill="${c2}" opacity=".6"/>${label ? `<text x="${x + w / 2}" y="${y + h / 2 + 6}" font-family="Black Ops One, sans-serif" font-size="14" text-anchor="middle" fill="#14160f" opacity=".7">${label}</text>` : ''}${extra}</g>`;
const svg = P => `<svg viewBox="0 0 640 240" role="img" aria-hidden="true">${P.join('')}</svg>`;
