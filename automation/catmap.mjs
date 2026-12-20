// One place for "which page does this GoAct item go on": the built-in rules plus the categories added
// on the website's Uncategorized page (saved on the Sheet, copied to data/cat-map.json by every sync).
import fs from 'node:fs';

export const MAIN_NAMES = { SP: 'Smartphones', FP: 'Feature phones', ACC: 'Accessories', FPG: 'Factory Price', FPS: 'FP Stock', EA: 'Electronics & Appliances', EOL: 'EOL' };

export function readMap(file = 'data/cat-map.json') {
  try { const o = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; return { t: o.t || {}, x: o.x || {} }; } catch { return { t: {}, x: {} }; }
}
export function mapKey(mat, mob) { mat = String(mat || '').trim().toUpperCase(); mob = String(mob || '').trim().toUpperCase(); return mob || (mat ? 'MAT=' + mat : ''); }

// built-in rules (same as always), then the website's own choices
export function builtIn(mat, mob) {
  mat = String(mat || '').trim().toLowerCase(); mob = String(mob || '').trim().toLowerCase();
  if (mob.includes('eol')) return 'EOL';
  if (mob === 'factory price') return 'FPG';
  if (mob === 'fp stock') return 'FPS';
  if (mob === 'm-tabs' || mob === 'o-electronics' || mob === 'o-home appliances' || mob === 'o-televisions') return 'EA';
  if (mat === 'm-smartphone' && mob === 'm-smartphone') return 'SP';
  if (mat === 'm-featurephone') return 'FP';
  if (mob.startsWith('a-') || mob.includes('personal care')) return 'ACC';   // every A- type + personal care
  return '';
}
export function catOfMap(map, mat, mob) {
  if (String(mob || '').toLowerCase().includes('eol')) return 'EOL';
  const o = map && map.t[mapKey(mat, mob)];
  if (o && o.m && (map.x[o.m] || MAIN_NAMES[o.m])) return o.m;
  return builtIn(mat, mob);
}
// accessories groups: built-in by name, or the mini category picked on the website
export function accGrpMap(map, mat, mob) {
  const o = map && map.t[mapKey(mat, mob)]; if (o && o.m === 'ACC' && o.g) return o.g;
  const m = String(mob || '').toUpperCase();
  return /ACCESSOR/.test(m) ? 'Accessories' : /MOBILE\s*UTIL/.test(m) ? 'Mobile utilities' : /IT\s*UTIL/.test(m) ? 'IT utilities' : /BATTERY/.test(m) ? 'Battery' : /SPARE/.test(m) ? 'Spares' : /STORAGE/.test(m) ? 'Storage' : /PERSONAL/.test(m) ? 'Personal care' : 'Accessories';
}
export function accNamed(mob) { return /ACCESSOR|MOBILE\s*UTIL|IT\s*UTIL|BATTERY|SPARE|STORAGE|PERSONAL/.test(String(mob || '').toUpperCase()); }
