/* Insigne de grad desenate ca SVG: galoane pentru soldați și subofițeri, barete pentru locotenenți și căpitan,
   stele argintii pentru ofițerii superiori și stele aurii pentru generali. */
import { GENERAL } from '../progression.js';

const SAND = '#d8c38f', SILVER = '#d5dbe0', GOLD = '#efc65a', BG = '#2a3320', LINE = '#14160f';

function star(cx, cy, r, fill) {
  let p = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    p += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1);
  }
  return `<path d="${p}Z" fill="${fill}" stroke="${LINE}" stroke-width=".8"/>`;
}
const chevron = (y, c) => `<path d="M7 ${y} L16 ${y + 6} L25 ${y}" fill="none" stroke="${LINE}" stroke-width="5" stroke-linejoin="round"/><path d="M7 ${y} L16 ${y + 6} L25 ${y}" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>`;
const bar = (y, c) => `<rect x="8" y="${y}" width="16" height="3.4" rx="1" fill="${c}" stroke="${LINE}" stroke-width=".8"/>`;

export function insignia(idx, st = 0, size = 32) {
  let body = '', ring = SAND;
  if (idx === 0) body = `<circle cx="16" cy="16" r="5" fill="none" stroke="${SAND}" stroke-width="2.5"/>`;
  else if (idx <= 3) { for (let i = 0; i < idx; i++) body += chevron(8 + i * 6, SAND); }
  else if (idx <= 7) { for (let i = 0; i < 3; i++) body += chevron(4 + i * 5, SAND); for (let i = 0; i < idx - 3; i++) body += `<rect x="9" y="${21.5 + i * 2.4}" width="14" height="1.7" fill="${SAND}"/>`; }
  else if (idx <= 10) { ring = SILVER; const n = idx - 7; for (let i = 0; i < n; i++) body += bar(16 - n * 2.8 + i * 5.6, SILVER); }
  else if (idx <= 13) { ring = SILVER; const n = idx - 10, pos = [[16], [10.5, 21.5], [8, 16, 24]][n - 1]; pos.forEach(x => { body += star(x, 16, n === 1 ? 8 : 5.5, SILVER); }); }
  else {
    ring = GOLD; const n = idx - GENERAL + 4, pos = [[16], [10.5, 21.5], [8, 16, 24], [6.5, 12.5, 19.5, 25.5]][n - 1];
    pos.forEach(x => { body += star(x, 15, n === 1 ? 8 : n === 4 ? 3.6 : 5, GOLD); });
    if (st) body += `<text x="16" y="29" text-anchor="middle" font-size="7" font-weight="700" fill="${GOLD}" font-family="sans-serif">${'★'.repeat(st)}</text>`;
  }
  return `<svg class="ins" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="6" fill="${BG}" stroke="${ring}" stroke-width="1.5"/>${body}</svg>`;
}
