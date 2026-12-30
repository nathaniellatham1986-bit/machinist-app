// Feed fallback ladder and the step-5 baseline. Pure. Baseline cells are published catalog numbers
// (lowest low end in the cell, feed from that same row). Nothing here is averaged or invented.
import { wocRescale, pick, lowEnd, hrcToHb, secoSmg, SECO_SMG, matchMat, matBad, matPref, carbonBand, rowBits, hardnessBand, turnOpOf, turnOpsOf, cutOf, passOf, kindOf, isBallNose, brandName, compute, drill, turn } from './calc.js';

export const SLOT_FACTOR = 0.75; // shop rule from the engineer, not a manufacturer number
export const DIA_BANDS = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 1, 1.5, 2, 3];
// Drills also get the 3/16, 5/16 and 7/16 sizes, so a drill between 1/8 and 1/2 finds a printed column at or just below it.
export const DRILL_BANDS = [0.125, 0.1875, 0.25, 0.3125, 0.375, 0.4375, 0.5, 0.625, 0.75, 1, 1.5, 2, 3];
export const COAT_LABEL = { uncoated: 'Uncoated', unknown: 'Coated, type unknown', tin: 'TiN', ticn: 'TiCN', altin: 'TiAlN/AlTiN', zrn: 'ZrN', dlc: 'DLC/diamond' };
const SPK = u => (u === 'm/min' ? 3.2808 : 1);
const toIn = (v, u) => (u === 'mm' ? v / 25.4 : v);
export const pageNum = p => { const m = String(p ?? '').match(/\d+/); return m ? m[0] : ''; };
const bandOf = d => DIA_BANDS.reduce((b, x) => Math.abs(x - d) < Math.abs(b - d) ? x : b, DIA_BANDS[0]);

export function substrateOf(t) {
  const s = `${t?.series ?? ''} ${t?.type ?? ''} ${t?.notes ?? ''} ${t?.specs?.coating ?? ''} ${t?.coating ?? ''}`;
  if (/cobalt|HSS-?Co|HSS[- ]Co\d|HSS-E/i.test(s)) return 'cobalt'; // "HSS Co8%" is cobalt HSS
  if (t?.specs?.substrate === 'carbide' || /carbide|\bVHM\b/i.test(s)) return 'carbide';
  if (t?.specs?.substrate === 'hss' || /\bHSS\b|high.?speed steel/i.test(s)) return 'hss';
  return 'unspecified';
}
export function coatOf(t, c) {
  const s = `${t?.specs?.coating ?? ''} ${t?.coating ?? ''} ${c?.grade ?? ''} ${t?.series ?? ''} ${t?.type ?? ''}`;
  const cls = t?.specs?.coatingClass;
  if (cls === 'uncoated' || /uncoated|\bbright\b/i.test(s)) return 'uncoated';
  if (/ZrN|zirconium/i.test(s)) return 'zrn';
  if (cls === 'diamond' || /\bDLC\b|diamond/i.test(s)) return 'dlc';
  if (cls === 'ticn' || /TiCN/i.test(s)) return 'ticn';
  if (cls === 'al-based' || /AlTiN|TiAlN/i.test(s)) return 'altin';
  if (cls === 'tin' || /\bTiN\b/i.test(s)) return 'tin';
  return 'unspecified';
}
// Printed light-radial limit, when the row states one. null when the row prints no WOC range.
export function radialLimit(c) {
  const s = `${c?.operation ?? ''} ${c?.label ?? ''}`;
  let maxAe = null, maxFrac = null;
  const inch = s.match(/<\s*(\.\d+|\d+\.\d+)\s*(?:in\s*)?radial/i);
  if (inch) maxAe = parseFloat(inch[1]);
  const pct = s.match(/<\s*(\d+(?:\.\d+)?)\s*%/);
  if (pct) maxFrac = parseFloat(pct[1]) / 100;
  if (c?.aex > 0) maxFrac = maxFrac == null ? c.aex : Math.min(maxFrac, c.aex);
  if (maxAe == null && maxFrac == null) return null;
  return { maxAe, maxFrac };
}
export function radialCovers(c, ae, d) {
  const r = radialLimit(c);
  if (!r || !(ae >= 0)) return false;
  if (r.maxAe != null && ae > r.maxAe + 1e-9) return false;
  if (r.maxFrac != null && !(d > 0 && ae / d <= r.maxFrac + 1e-9)) return false;
  return true;
}
// Tightest maker finishing row whose printed radial range contains this WOC. null if none.
export function preferFinish(conditions, ae, d, ok = () => true) {
  let best = null;
  conditions.forEach((c, i) => {
    if (!ok(c) || passOf(c) !== 'Finish' || !radialCovers(c, ae, d) || !c.sfm || !c.feed) return;
    const r = radialLimit(c);
    const tight = r.maxAe != null && d > 0 ? r.maxAe / d : (r.maxFrac ?? 1);
    if (!best || tight < best.tight - 1e-9) best = { i, tight };
  });
  return best ? best.i : null;
}
export function thinNote({ brand, ae, d, fpt, th }) {
  if (!th || !(th.factor > 1 + 1e-6)) return '';
  const w = d > 0 ? Math.round((ae / d) * 100) : 0;
  if (th.capped) {
    const up = Math.round((th.raw - 1) * 100), unc = fpt * th.raw;
    return `Thinning capped at ${th.cap}× (app limit, not ${brand}'s number). Your WOC is ${w}% of D; light WOC this small is usually a finishing pass. Uncapped would be ${unc.toFixed(4)} in/t (+${up}%).`;
  }
  return `Radial chip thinning +${Math.round((th.factor - 1) * 100)}% (derived, not a manufacturer number).`;
}

const lowNum = (spec, k) => { const p = lowEnd(pick(typeof spec === 'number' ? { value: spec } : spec, k)); return p?.def > 0 ? p.def : null; };
function packFeed(f, num = lowNum) {
  if (!f) return null;
  const k = toIn(1, f.unit), out = { kind: f.kind || 'fz' };
  if (f.byDiameter) out.points = Object.entries(f.byDiameter).map(([dia, v]) => [+dia * k, num(v, k)]).filter(x => x[1] > 0);
  if (f.bands) out.bands = f.bands.map(([a, b, v]) => [a * k, b * k, v * k]).filter(x => x[2] > 0);
  if (f.range) { const n = num(f.range, k); if (n > 0) out.range = n; }
  if (!out.points?.length && !out.bands?.length && out.range == null) return null;
  return out;
}
function feedAt(feed, d, nearest) {
  if (!feed || !(d > 0)) return null;
  if (feed.range != null) return { v: feed.range, exact: true, at: d };
  if (feed.bands) { const b = feed.bands.find(([a, z]) => d >= a - 1e-4 && d <= z + 1e-4); if (b) return { v: b[2], exact: true, at: d }; }
  let near = null;
  for (const [x, v] of feed.points ?? []) { // nearest printed size; within 0.02 in counts as that size
    const dist = Math.abs(x - d);
    if (!near || dist < near.dist) near = { v, at: x, dist, exact: false };
  }
  if (near && near.dist < 0.02) return { v: near.v, exact: true, at: near.at };
  return nearest ? near : null;
}
export function packTool(t, key = '') {
  if (!t) return null;
  const rows = [];
  for (const c of t.conditions ?? []) {
    if (!c || c.status === 'shop-proven' || c.paired || !c.sfm || !c.source || !['catalog', 'label'].includes(c.source.kind)) continue;
    if (!c.source.url && !c.source.page) continue;
    const sfm = lowNum(c.sfm, SPK(c.sfm.unit));
    const feed = c.feed ? packFeed(c.feed) : null;
    if (!(sfm > 0) || (t.mode !== 'tap' && !feed)) continue;
    rows.push({
      iso: c.iso, cut: hemRow(c, t) ? 'HEM' : cutOf(c), pass: passOf(c), sfm, feed, label: c.label || '', operation: c.operation || '',
      materials: c.materials, sourceGroup: c.sourceGroup, subgroup: c.subgroup, material: c.material,
      strictMaterials: c.strictMaterials, excludeMaterials: c.excludeMaterials,
      page: c.source.page || '', url: c.source.url || '', catalog: c.source.catalog || '', coat: coatOf(t, c),
    });
  }
  if (!rows.length) return null;
  return {
    key, brand: brandName(t.brand), series: t.series || '', type: t.type || '', mode: t.mode, kind: kindOf(t),
    sub: substrateOf(t), flutes: t.flutes || t.specs?.flutes || null, rows,
  };
}
const rowMat = (mat, iso, c) => mat ? !!matchMat(mat, c) && !matBad(mat, c) : (!iso || c.iso === iso || c.iso === '*');
function hitOf(tool, row, fd, cut) {
  const adj = cut === 'Slot' && row.cut !== 'Slot' ? { fpt: fd.v * SLOT_FACTOR, factor: SLOT_FACTOR } : { fpt: fd.v, factor: 1 };
  return { tool, row, fd, ...adj };
}
function describe(step, h, target) {
  const pg = pageNum(h.row?.page || h.page), p = pg ? ` p. ${pg}` : '';
  const brand = h.tool?.brand || h.brand, series = h.tool?.series || h.series;
  if (step === 2 && h.factor === SLOT_FACTOR) return `Estimate: ${brand} ${series}${p}, chip load ×0.75 for slotting (shop rule, not ${brand}'s number)`;
  if (step === 2) return `Estimate: ${brand} ${series}${p}, ${h.row.cut || 'general'} row used for ${target.cut} (no ${target.cut} row printed)`;
  if (step === 3) return `Estimate: ${brand} ${series}${p} (same maker, nearest ${h.sameSeries ? 'series' : 'type'}; no row on the selected tool)`;
  if (step === 4) return `Estimate: ${brand} ${series}${h.tool?.flutes ? `, ${h.tool.flutes}-fl` : ''}${h.tool?.sub && h.tool.sub !== 'unspecified' ? ' ' + h.tool.sub : ''}${p} (no ${target.tool?.brand || 'matching'} row)`;
  const derived = h.derived?.length ? ` — derived from the nearest sourced cell (${h.derived.join(', ')})` : '';
  const slot = h.factor === SLOT_FACTOR ? ', chip load ×0.75 for slotting (shop rule, not the maker\'s number)' : '';
  return `Estimate: baseline ${brand} ${series}${p}${derived}${slot}`;
}
function packHit(step, h, target) {
  const text = step === 1 ? '' : describe(step, h, target);
  return {
    step, estimate: step > 1, sfm: h.row?.sfm ?? h.sfm, fpt: h.fpt ?? null, feedKind: h.row?.feed?.kind || h.feedKind || 'fz',
    sub: h.tool?.sub || h.sub || '',
    text, url: h.row?.url || h.url || '', page: h.row?.page || h.page || '', brand: h.tool?.brand || h.brand, series: h.tool?.series || h.series,
    slotFactor: h.factor || 1, catalog: h.row?.catalog || h.catalog || '', derived: h.derived || [],
  };
}
function bestRow(tool, { mat, iso, cut, d, nearest, cutOk }) {
  let best = null;
  for (const row of tool.rows) {
    if (!rowMat(mat, iso, row)) continue;
    if (cut && !cutOk(row)) continue;
    const fd = feedAt(row.feed, d, nearest);
    if (!fd && tool.mode !== 'tap') continue;
    if (tool.mode === 'tap' && !(row.sfm > 0)) continue;
    const named = mat && matchMat(mat, row) === 'named' ? 0 : 1;
    const exact = fd?.exact ? 0 : 1;
    const score = named * 10 + exact;
    if (!best || score < best.score - 1e-9 || (score === best.score && row.sfm < best.row.sfm)) best = { row, fd: fd || { v: null, exact: true, at: d }, score };
  }
  return best;
}
// First step that has a number. maxStep stops early (1 = old exact-only behavior).
const sameMetal = (a, b) => !!a && !!b && a === b;
export function noRowLine(tool, mat) {
  const series = String(tool?.series || '').replace(/^Series\s+/i, '');
  const what = { M: 'stainless', N: 'aluminum', K: 'cast iron', S: 'high-temp alloy', H: 'hardened steel', P: 'steel' }[mat?.iso] || 'this material';
  return `${tool?.brand || 'This tool'} ${series} prints no ${what} row.`;
}
// Guhring article numbers start with the series id (maker page Series=205). "205-18,260" maps only when one loaded series owns that id.
export function matchPart(text, tools) {
  const m = String(text || '').trim().match(/^(\d{3,4})(?:\b|[-/])/);
  if (!m) { // Letter+digit codes (YG-1 E2F64) and insert shapes (CNMG 120408): match the code inside the series name (ME shop test, Dec 8).
    const tok = String(text || '').trim().toUpperCase().split(/[\s,]+/)[0];
    if (!/^[A-Z0-9-]{4,}$/.test(tok) || !/[A-Z]/.test(tok)) return null;
    const hits2 = (tools || []).filter(t => new RegExp(`(^|[^A-Z0-9])${tok.replace(/[-]/g, '\\-')}`).test(String(t.series || '').toUpperCase()));
    const brands2 = [...new Set(hits2.map(t => t.brand))];
    if (!hits2.length) return null;
    if (brands2.length !== 1) return { multi: [...new Set(hits2.map(t => `${t.brand} ${t.series}`))].slice(0, 6), n: hits2.length };
    return { brand: brands2[0], series: hits2[0].series, key: hits2[0].key, mode: hits2[0].mode || '' };
  }
  const re = new RegExp(`Series\\s*${m[1]}(?:\\s*/|\\s+|$)`);
  const hits = (tools || []).filter(t => re.test(t.series || ''));
  const brands = [...new Set(hits.map(t => t.brand))];
  const series = [...new Set(hits.map(t => t.series))];
  if (!hits.length || brands.length !== 1 || series.length !== 1) return null;
  return { brand: brands[0], series: series[0], key: hits[0].key, mode: hits[0].mode || '' };
}
export function resolveFeed({ tool, mat, iso, mode, cut = '', d, pool = [], baseline = null, maxStep = 5, strictMetal = true }) {
  if (!(d > 0)) return null;
  const target = { tool, mat, iso, mode, cut, d };
  if (tool) {
    const exact = bestRow(tool, { mat, iso, cut, d, nearest: false, cutOk: row => !cut || row.cut === cut });
    if (exact) return packHit(1, { ...hitOf(tool, exact.row, exact.fd, ''), factor: 1, fpt: exact.fd?.v ?? null }, target);
    if (maxStep < 2) return null;
    if (cut) {
      let other = null;
      for (const cutOk of [row => row.cut === '' || row.cut === 'Side', row => row.cut !== cut]) {
        other = bestRow(tool, { mat, iso, cut, d, nearest: false, cutOk });
        if (other) break;
      }
      if (other) return packHit(2, hitOf(tool, other.row, other.fd, cut), target);
    }
  }
  if (maxStep < 3) return null;
  const scoreTool = (t, step) => {
    if (!t || t.key === tool?.key || t.mode !== (tool?.mode || mode)) return null;
    if (step === 3 && t.brand !== tool?.brand) return null;
    if (step === 4 && (!tool || t.brand === tool.brand || t.kind !== tool.kind)) return null;
    if (tool?.kind && t.kind !== tool.kind) return null;
    if (strictMetal && !sameMetal(tool?.sub, t.sub)) return null;
    const row = bestRow(t, { mat, iso, cut: '', d, nearest: true, cutOk: () => true });
    if (!row) return null;
    const dia = row.fd?.at != null ? Math.abs(row.fd.at - d) : 0;
    const fl = tool?.flutes && t.flutes ? Math.abs(t.flutes - tool.flutes) : 5;
    const sub = tool && t.sub === tool.sub ? 0 : 2;
    const series = tool && t.series === tool.series ? 0 : 1;
    const cutPen = cut === 'Slot' && row.row.cut === 'Slot' ? 0 : 0.2;
    return { t, row, score: (step === 3 ? series * 100 : 0) + dia * 20 + fl + sub * 3 + cutPen };
  };
  if (tool) {
    let best = null;
    for (const t of pool) { const s = scoreTool(t, 3); if (s && (!best || s.score < best.score)) best = s; }
    if (best) return packHit(3, { ...hitOf(best.t, best.row.row, best.row.fd, cut), sameSeries: best.t.series === tool.series }, target);
  }
  if (maxStep < 4 || !tool) {
    // step 4 needs a tool type to match; without one, go to the baseline
  } else {
    let best = null;
    for (const t of pool) { const s = scoreTool(t, 4); if (s && (!best || s.score < best.score)) best = s; }
    if (best) return packHit(4, hitOf(best.t, best.row.row, best.row.fd, cut), target);
  }
  if (maxStep < 5 || !baseline) return null;
  const q = { mode: tool?.mode || mode, kind: tool?.kind || 'End mill', sub: tool?.sub || 'unspecified', coat: 'uncoated', iso: iso || mat?.iso, d, feedKind: (tool?.mode || mode) === 'mill' ? 'fz' : 'ipr' };
  const cell = strictMetal ? lookupSameMetal(baseline, q) : lookupBaseline(baseline, q, true);
  if (!cell) return null;
  const h = { brand: cell.c.brand, series: cell.c.series, page: cell.c.page, url: cell.c.url, catalog: cell.c.catalog, sfm: cell.c.sfm, fpt: cell.c.feed, factor: cut === 'Slot' ? SLOT_FACTOR : 1, derived: cell.derived, feedKind: cell.c.feedKind, row: null, sub: cell.c.sub };
  if (h.factor === SLOT_FACTOR) h.fpt *= SLOT_FACTOR;
  return packHit(5, h, target);
}

// ---- step 5 baseline, built from catalog rows already in data/ ----
// Cell shape: { mode, kind, sub, coat, iso, dia, feedKind, op?, mat?, tier?, hb?, sfm, feed, at, brand, series, page, url, catalog, row }.
// No mat = ISO-group cell (median of every row in the group). mat = cell for one app material, built only from rows that
// match it (tier: see matTier). Numbers are the row's printed low end.
const CELLS = new Map();
export const allCells = () => [...CELLS.values()];
const SPECIALTY = /micro|miniature|long.?reach|reduced.?neck|extra.?long|barrel|deep.?hole|high.?feed|hi.?feed/i; // ball-nose tools are kept, as Ball nose cells only (see noteBaseline)
// Combination and form tools (drill/end mills, chamfer, countersink, dovetail, keyseat, engraving) and chamfer/countersink rows stay out of no-brand numbers.
const COMBO = /drill\s*\/\s*end\s*mill|drill[- ]?mill|chamfer|countersink|dovetail|keyseat|engrav|slitting.?saw|slitting cutter/i;
const COMBO_ROW = /chamfer|countersink/i;
const SUPERHARD = /\bCBN\b|\bPCD\b|ceramic|cermet|diamond|SUMIBORON|SUMIDIA|\bBNC?\d/i;
const HT_WORDS = /harden|heat.?treated|pre.?hard|quench|\btempered\b|Verg[uü]t/i;
let MATS = [];
export function resetBaseline() { CELLS.clear(); }
export function setBaselineMaterials(list) { MATS = list || []; }
// Low end of the printed range: the safe end of the maker's own numbers. A printed start is used only when no minimum is printed.
// Middle of a printed range (a single printed value is used as printed).
const midNum = (spec, k) => { if (spec == null) return null; const v = typeof spec === 'number' ? spec : spec.min != null && spec.max != null ? (spec.min + spec.max) / 2 : spec.value ?? spec.start ?? spec.min ?? spec.max; return v > 0 ? v * k : null; };
const span = (spec, k) => spec && typeof spec === 'object' && spec.min != null && spec.max != null && spec.max > spec.min ? [spec.min * k, spec.max * k] : null;
const minNum = (spec, k) => { if (spec == null) return null; const v = typeof spec === 'number' ? spec : spec.min ?? spec.value ?? spec.start ?? spec.max; return v > 0 ? v * k : null; };
// Rows printed for a light radial cut (finishing, HEM, ae/D under 25%) do not serve the default 25% stepover.
export function lightRow(c) {
  const s = `${c?.operation ?? ''} ${c?.label ?? ''}`;
  if (/\bfinish|[-–]\s*Fin\b/i.test(s) || cutOf(c) === 'HEM') return true; // Helical prints finishing rows as "… - Fin"
  const m = s.match(/a[er]\s*\/\s*Dc?\s*=\s*(\d*\.?\d+)/i) || s.match(/\ba[er]\s*=\s*(\d*\.?\d+)\s*[x×]?\s*D\b/i);
  if (m && +m[1] < 0.25) return true;
  const r = radialLimit(c); return !!r && r.maxFrac != null && r.maxFrac < 0.25;
}
// A row printed for a diameter span in its label ("dia 1/4"-1/2"", "dia 1/8""). Inches. null when the label names none.
const frac = x => { const [a, b] = x.split('/'); return b ? +a / +b : +a; };
const bandBase = label => String(label ?? '').replace(/\s*[—–-]?\s*\bdia\.?\s*\d.*$/i, '');
export function diaSpan(label) {
  const m = String(label ?? '').match(/\bdia\.?\s*(\d+(?:\/\d+)?(?:\.\d+)?)\s*(?:"|in)?(?:\s*(?:-|–|to)\s*(\d+(?:\/\d+)?(?:\.\d+)?)\s*(?:"|in)?)?/i);
  if (!m) return null; const a = frac(m[1]), b = m[2] ? frac(m[2]) : a; return a > 0 && b >= a ? [a, b] : null;
}
// Printed hardness band in HB. Adds "Rc over 32" / "HRC under 32" wording, which hardnessBand does not read.
const rowBand = s => { const b = hardnessBand(s); if (b) return b; const m = String(s).match(/\b(?:Rc|HRc|HRC)\s*(over|above|under|below)\s*(\d+)/i);
  if (!m) return null; const hb = hrcToHb(+m[2]); return /over|above/i.test(m[1]) ? [hb, 9999] : [0, hb]; };
// How well a printed row fits an app material, lower is better: 0-1 names the grade, 2-3 names its class, 4-5 matches only by
// printed hardness (odd = hardness window broader than the pick). null = it does not serve this material.
// Near match (no-brand numbers only): no row names the grade or its class, so a row from the closest printed class
// (materials.json "near", minus "nearBad", printed hardness overlapping) stands in, labeled. Beats the whole-ISO-group number.
const NEAR_TIER = 6;
const nearTier = (m, c) => { if (!m?.near) return null; const s = rowBits(c), band = rowBand(s);
  if (!new RegExp(m.near, 'i').test(s)) return null;
  if (m.nearBad && new RegExp(m.nearBad, 'i').test(s)) {
    // Dormer p.7 P4.1: "Tool steel (special alloy steel for tools, dies and molds), annealed < 26 HRC". nearBad would refuse it for "molds" and "HRC", but that row is the annealed tool-steel class D2 belongs to (ME, Dec 1).
    if (/\bH13\b|\bP20\b|hot.?work|harden/i.test(s) || !(/^d2-ann/.test(m.id) && /tool steel/i.test(s) && /annealed/i.test(s))) return null;
  }
  return m.hb && band && !(band[0] <= m.hb[1] && band[1] >= m.hb[0]) ? null : NEAR_TIER; };
export function matTier(m, c) { const t = matTier0(m, c); return t != null ? t : nearTier(m, c); }
function matTier0(m, c) {
  // Seco SMG rows are mapped by Seco's own table (calc.js SECO_SMG, Turning Navigator p.770-772): a class match (tier 2), like other makers' class rows.
  const smg = secoSmg(c); if (smg && SECO_SMG[smg]) return SECO_SMG[smg][0].includes(m?.id) ? 2 : null;
  if (!m || !matchMat(m, c) || matBad(m, c)) return null;
  const s = rowBits(c), band = rowBand(s);
  if (m.hb && band && !(band[0] <= m.hb[1] && band[1] >= m.hb[0])) return null;
  if (m.id === 'p-mild' && carbonBand(s) === 'med') return null; // 1045/1050 rows are not mild steel
  if (m.id === 'p-med' && carbonBand(s) === 'low' && !/\b10(?:30|35|40|45|50|55)\b|medium[- ]carbon/i.test(s)) return null; // pure low-carbon rows are not medium carbon
  // D2 never takes an H13/P20 or generic tool-steel row; no named D2/high-chrome line means the ISO-group fallback later.
  if (/^d2-/.test(m.id) && matchMat(m, c) !== 'named') return null;
  if (m.hb && m.hb[0] >= 250 && !band && !HT_WORDS.test(s)) return null; // heat-treated pick: the row must print a hardness or say hardened
  if (m.hb && m.hb[1] <= 240 && !band && HT_WORDS.test(s)) return null; // annealed pick: never a hardened row
  // A heat-treated pick prefers rows printed for a closed window above annealed (an open "over Rc 32" is broad); an annealed pick prefers rows that stop near annealed.
  const broad = !m.hb ? 0 : m.hb[0] >= 250 ? (band && band[0] >= 200 && band[1] <= 1000 ? 0 : 1) : m.hb[1] <= 240 ? (band && band[1] <= 310 ? 0 : 1) : 0;
  // C360 is free-cutting (short-chip) brass: alloyed/hard/long-chip brass rows sit behind short-chip and free-cutting rows.
  if (m.id === 'brass-c360' && /alloyed|Cu\s*\+\s*Al|hard brass|long.?chip/i.test(s) && !/short.?chip|free.?cut/i.test(s)) return 3 + broad;
  if (m.id === 'p-med' && carbonBand(s) === 'low') return 2 + broad; // mixed 1018+1045 row: behind a dedicated medium-carbon line
  if (matchMat(m, c) === 'named') return broad;
  if (matPref(m.id, c, m) === 0) return 2 + broad;
  return m.hb && band ? 4 + broad : null;
}
// One printed row per cell. Odd count: the middle row. Even count: the lower of the two middle rows. Not an average.
// The one printed row closest to both the middle speed and the middle chip load of the matched rows (no blending).
// Each maker counts once: its own middle row stands for it, then the middle of those makers' rows is the pick. Still one real printed row.
export function makerMiddle(rows) {
  if (!rows?.length) return null;
  const by = new Map(); for (const r of rows) { const k = String(r.brand || ''); (by.get(k) ?? by.set(k, []).get(k)).push(r); }
  return middleRow([...by.values()].map(r => middleRow(r)), true);
}
export function middleRow(rows, heavyTie = false) {
  if (!rows?.length) return null;
  const med = xs => { const s = xs.slice().sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
  const ms = med(rows.map(x => x.sfm)), mf = med(rows.map(x => x.feed).filter(x => x > 0));
  const dist = x => Math.abs(x.sfm / ms - 1) + (mf && x.feed > 0 ? Math.abs(x.feed / mf - 1) : 0);
  // Ties: the lower speed (one maker's own rows). Across makers (heavyTie, always tied with two makers) the heavier printed chip load wins, so the pick cuts instead of rubbing (ME).
  const d = x => Math.round(dist(x) * 1e6);
  return rows.slice().sort((a, b) => d(a) - d(b) || (heavyTie ? (b.feed ?? 0) - (a.feed ?? 0) : 0) || a.sfm - b.sfm || (a.feed ?? 0) - (b.feed ?? 0) || String(a.brand).localeCompare(String(b.brand)) || String(a.series).localeCompare(String(b.series)))[0];
}
export function medianRow(rows) {
  if (!rows?.length) return null;
  const s = rows.slice().sort((a, b) => a.sfm - b.sfm || (a.feed ?? 0) - (b.feed ?? 0) || String(a.brand).localeCompare(String(b.brand)) || String(a.series).localeCompare(String(b.series)));
  return s[Math.floor((s.length - 1) / 2)];
}
function consider(cell, rowId) {
  const k = [cell.mode, cell.kind, cell.sub, cell.coat, cell.iso, cell.dia, cell.feedKind, cell.op ?? '', cell.mat ?? ''].join('|');
  const list = CELLS.get(k) ?? [];
  const prev = list.find(x => x.rowId === rowId);
  // Drills: a row's printed column at or below the band beats a larger one (never feed a smaller drill from a bigger column).
  const fit = x => (cell.mode === 'drill' && x.at > x.dia * 1.01 + 1e-9 ? 10 : 0) + Math.abs(x.at - x.dia);
  if (!prev || fit(cell) < fit(prev)) {
    if (prev) list[list.indexOf(prev)] = { ...cell, rowId };
    else list.push({ ...cell, rowId });
    CELLS.set(k, list);
  }
}
// Printed blade / insert width (mm) of a parting or grooving row.
// Seco stores it as insertWidth (mm, or inch on the grooving table). Tungaloy Swiss lines are small-part tools: DuoForceCut p.1 "Ideal for machining
// small parts of 12 mm or smaller diameters", its JVPN parting inserts are CW 0.5-1 mm (p.10); DuoJustCut "Perfect for machining bar stock of ø20 mm or smaller".
const SWISS_SMALL = /duoforcecut|duojustcut|tetraforce-cut|tinymini|tinyinternal|faceminicut|addinternalcut|miniv-lockgroove/i;
const FACE_INT_GROOVE = /face[\s-]*groov|internal[\s-]*groov|\bGFQR\b|\bMIFR\b|S-SL5N|PICCO|addinternalcut/i;
const EXT_GROOVE = /external|\bOD\b/i;
const REF_BLADE = 3; // mm, the blade ME's shop test used (Dec 8)
function bladeWidth(t, c) {
  const w = c.insertWidth;
  if (w) {
    const k = w.unit === 'in' ? 25.4 : 1, raw = w.value ?? w.label;
    const nums = String(raw ?? '').match(/\d+(?:\.\d+)?/g)?.map(Number).filter(x => x > 0) ?? [];
    if (nums.length) return { lo: +(Math.min(...nums) * k).toFixed(2), hi: +(Math.max(...nums) * k).toFixed(2), src: 'printed' };
  }
  if (SWISS_SMALL.test(`${t.series ?? ''}`)) return { lo: null, hi: /duojustcut/i.test(t.series ?? '') ? 1.5 : 1, src: 'swiss' };
  return null;
}
export function noteBaseline(t) {
  if (!t?.conditions) return;
  const nm = `${t.series ?? ''} ${t.type ?? ''}`, ball = t.mode === 'mill' && isBallNose(t);
  const held = SPECIALTY.test(nm) || COMBO.test(nm);
  if (held && !ball) return;
  const sub = substrateOf(t), tap = t.mode === 'tap';
  // End mill cells exactly as before (tools the old SPECIALTY list held out, ball.?nose among them, stay out). Ball-end tools add Ball nose cells.
  const kinds = held || /ball.?nose/i.test(nm) ? [] : [kindOf(t)];
  if (ball && !held) kinds.push('Ball nose');
  if (!kinds.length) return;
  for (const c of t.conditions) {
    if (!c?.sfm || (!c.feed && !tap) || c.status === 'shop-proven' || c.status === 'derived' || c.paired || c.iso === '*' || !c.source || !['catalog', 'label'].includes(c.source.kind)) continue;
    // Printed HEM/HSM rows are light-cut rows for the End mill baseline (still out of it) but become HEM cells for Cut = HEM.
    const hem = t.mode === 'mill' && !ball && !held && kinds.includes('End mill') && hemRow(c, t);
    if (!pageNum(c.source.page) || (lightRow(c) && !hem) || COMBO_ROW.test(`${c.label ?? ''} ${c.operation ?? ''}`)) continue; // every baseline number cites a page; light-cut rows stay out
    const rowKinds = hem ? (lightRow(c) ? ['HEM'] : [...kinds, 'HEM']) : kinds;
    const sfm = minNum(c.sfm, SPK(c.sfm.unit));
    const feed = tap ? null : packFeed(c.feed, midNum); // speed at the low end, chip load at the middle of the printed range
    const fk = c.feed?.unit ? toIn(1, c.feed.unit) : 1, fSpan = tap ? null : span(c.feed?.range, fk), sSpan = span(c.sfm, SPK(c.sfm.unit));
    const apIn = d => { const a = c.ap; if (!a) return null; const v = a.max ?? a.value ?? a.min; if (!(v > 0)) return null; return /xD|D$/.test(a.unit || '') ? v * d : toIn(v, a.unit); };
    if (!(sfm > 0) || (!tap && !feed)) continue;
    const coat = coatOf(t, c), cite = { brand: brandName(t.brand), series: t.series || '', page: c.source.page || '', url: c.source.url || '', catalog: c.source.catalog || '', row: String(c.sourceGroup || c.label || '').slice(0, 140) };
    const hb = hardnessBand(rowBits(c)), extra = hb ? { hb: hb.map(Math.round) } : {};
    // A printed "~35 HRC" column is a point, not a band (ME, Dec 1): it never feeds the ISO-group number (generic hardened cards also cover 40+ HRC and keep the slower 35-45 HRC row).
    // The 35-45 HRC row of the same tool carries what OSG prints for ~35 HRC so the generic card can say so.
    const pointRow = /~\s*\d+\s*HRC/i.test(c.label ?? '');
    if (tap && !pointRow && /35\s*-\s*45\s*HRC/i.test(c.label ?? '')) { const p35 = t.conditions.find(x => x?.iso === c.iso && x.sfm && /~\s*35\s*HRC/i.test(x.label ?? '')); if (p35) extra.alt = `OSG prints ${p35.sfm.min}${p35.sfm.max > p35.sfm.min ? `–${p35.sfm.max}` : ''} SFM for ~35 HRC (p. ${pageNum(p35.source?.page) || ''}).`; }
    if (sSpan) extra.sfmHi = Math.round(sSpan[1]); if (fSpan) extra.fRange = fSpan.map(x => +x.toFixed(5));
    if (hem) { const ae = c.aex ?? c.woc ?? hemRadialLimit(c); if (ae > 0) extra.hemAe = ae; if (c.apx > 0) extra.hemAp = c.apx; if (thinIncluded(c)) extra.thinIn = 1;
      const fl = +(t.flutes || t.specs?.flutes) || 0; if (fl > 0) extra.hemFl = fl; // printed flute count of the HEM tool, to say when a generic card's flute count differs
      if (/AT 2% RADIAL ENGAGEMENT/i.test(`${c.source?.notes ?? ''}`) && ae === 0.02) extra.hemAeOnly = 1; // Garr TMS/TMR p.304: chip load printed at 2% radial engagement only
    }
    if (t.mode === 'mill') { const pAe = printedAe(c, t); if (pAe > 0) extra.aePrinted = pAe; }
    if (t.mode === 'turn') extra.op = SUPERHARD.test(`${t.series ?? ''} ${t.type ?? ''} ${t.grade ?? ''} ${c.grade ?? ''} ${c.label ?? ''}`) ? 'Superhard' : turnOpOf(t, c);
    // Blade / insert width printed on parting and grooving rows (Seco "ap = insert width", Tungaloy insert CW). Used to keep Swiss small-part rows off generic parting cards (ME, Dec 8).
    const bw = t.mode === 'turn' && /^(Part|Groove)$/.test(extra.op) ? bladeWidth(t, c) : null;
    if (bw) extra.bw = bw;
    // Same ISO group. Plastics (app group O) also take rows that name them under another group (ISCAR files "fiber plastics" under N).
    // Dormer WMG code-only rows (label "WMG P3.2" etc.): p.7 class text is for the known Dormer-tool path only. Do not build per-material generic cells from them, so the generic pick does not follow one maker (ME, Dec 1).
    const dormerWmg = !!c.wmgKnownPath;
    const mats = dormerWmg ? [] : MATS.map(m => [m.id, m.iso === c.iso ? matTier(m, c) : m.iso === 'O' && matchMat(m, c) === 'named' ? matTier(m, c) : null]).filter(([, k]) => k != null);
    const rowId = `${cite.brand}|${cite.series}|${c.label || ''}|${c.iso}|${sfm}`;
    // A Seco series named "Cut-off" is a parting series and one named "Grooving" is a grooving series, even though both carry the type "grooving / cut-off".
    // Other series that name both operations serve both cells. Swiss / small-part lines and printed insert widths under 2 mm never feed a generic
    // Part/Groove cell; they stay on the known-tool path (ME, Dec 8).
    const secoCut = /^cut.?off/i.test(t.series ?? ''), secoGrv = /^grooving/i.test(t.series ?? '');
    const ops = !(t.mode === 'turn' && /^(Part|Groove)$/.test(extra.op ?? '')) ? [extra.op]
      : secoCut ? ['Part'] : secoGrv ? ['Groove'] : turnOpsOf(t, c).length === 2 ? ['Part', 'Groove'] : [extra.op];
    const cbnPg = SUPERHARD.test(`${t.series ?? ''}`) && ops.some(o => /^(Part|Groove)$/.test(o ?? ''));
    const smallBlade = cbnPg || t.mode === 'turn' && /^(Part|Groove)$/.test(extra.op ?? '') && (SWISS_SMALL.test(nm) || bw?.src === 'printed' && bw.hi < 2 - 1e-9);
    // Generic OD Groove card (ME, Dec 23): face-grooving and internal-grooving rows (Tungaloy TCF18L face grooving, tinymini-turn internal grooving,
    // Iscar GFQR / MIFR face grooving, Mitsubishi S-SL5N internal grooving ...) stay out unless the row is also printed for external / OD grooving.
    const faceInt = t.mode === 'turn' && FACE_INT_GROOVE.test(nm + ' ' + (c.label ?? '')) && !EXT_GROOVE.test(nm + ' ' + (c.label ?? ''));
    const putK = cell => { for (const kind of rowKinds) for (const o of ops) { const cc = o !== cell.op ? { ...cell, op: o } : cell;
      if (smallBlade && /^(Part|Groove)$/.test(cc.op ?? '')) continue;
      if (faceInt && cc.op === 'Groove') continue;
      if (!pointRow) consider({ ...cc, kind }, rowId); for (const [mat, tier] of mats) consider({ ...cc, kind, mat, tier }, rowId); } };
    if (tap) { putK({ mode: t.mode, sub, coat, iso: c.iso, dia: 0.5, sfm, feed: null, feedKind: 'pitch', at: 0.5, ...extra, ...cite }); continue; }
    // Drills keep every printed diameter column of the row, so the quote can use the column for the drill asked for.
    const cols = t.mode === 'drill' && feed.points?.length > 1 ? feed.points.map(([x, v]) => [+x.toFixed(4), +v.toFixed(5)]).sort((p, q) => p[0] - q[0]) : null;
    const add = (dia, fpt, band = bandOf(dia), one = false) => {
      if (!(dia >= 1 / 16) || !(fpt > 0)) return; // under 1/16 in stays out of general cells
      if (Math.max(dia, band) / Math.min(dia, band) > 2) return; // same kind and substrate already; diameter within about 2x
      const ap = apIn(dia); if (ap != null && ap <= 0.1 * dia + 1e-9) return; // printed depth of cut 0.1xD or less: a light-cut row
      putK({ mode: t.mode, sub, coat, iso: c.iso, dia: band, sfm, feed: fpt, feedKind: feed.kind, at: dia, ...(ap != null ? { ap: +ap.toFixed(4) } : {}), ...(cols ? { cols } : {}), ...(one ? { one: 1 } : {}), ...extra, ...cite });
    };
    if (feed.range != null) {
      const span = diaSpan(c.label), dias = (t.diameters_in?.length ? t.diameters_in : t.diameters_mm?.map(x => x / 25.4)) || [];
      // A size on the boundary of two printed size bands (Kodiak 1/4-1/2 and 1/2-1) takes the band that starts there, for every hardness (ME).
      const nextBand = span && span[1] > span[0] && t.conditions.some(o => o !== c && bandBase(o.label) === bandBase(c.label) && Math.abs((diaSpan(o.label)?.[0] ?? -1) - span[1]) < 1e-6 && diaSpan(o.label)[1] > span[1]);
      if (span) { const inSpan = DIA_BANDS.filter(x => x >= span[0] - 1e-6 && (nextBand ? x < span[1] - 1e-6 : x <= span[1] + 1e-6)); (inSpan.length ? inSpan : [(span[0] + span[1]) / 2]).forEach(x => add(x, feed.range)); }
      // No size band on the row: the maker prints one chip load for every size it lists (one: 1 lets the quote flag it on small tools).
      else if (dias.length) dias.forEach(x => add(x, feed.range, bandOf(x), dias.length > 1));
      else add(0.5, feed.range, bandOf(0.5), true);
    }
    // Drill rows with printed columns: each drill size takes the column printed for it (within 1%), else the nearest printed column below it.
    if (cols) for (const B of DRILL_BANDS) { const col = cols.find(([x]) => Math.abs(x - B) <= 0.01 * B) || cols.filter(([x]) => x < B).at(-1); if (col) add(col[0], col[1], B); }
    else for (const [dia, v] of feed.points ?? []) add(dia, v);
    for (const [a, b, v] of feed.bands ?? []) add((a + b) / 2, v);
  }
}
export function baselineDoc() {
  const cells = [...CELLS.values()].map(list => {
    const best = Math.min(...list.map(x => x.tier ?? 0)), rows = list.filter(x => (x.tier ?? 0) === best);
    let row = makerMiddle(rows);
    // Generic Part/Groove (ME, Dec 8): Swiss / small-part rows and printed insert widths under 2 mm are kept out (noteBaseline). When the cell has a
    // row with a printed blade/insert width, use one whose printed width is at or nearest the 3 mm shop-test blade; material fit (tier) comes first.
    if (row && row.mode === 'turn' && /^(Part|Groove)$/.test(row.op ?? '')) {
      const dist = x => x.bw && x.bw.src === 'printed' ? (REF_BLADE < x.bw.lo ? x.bw.lo - REF_BLADE : REF_BLADE > x.bw.hi ? REF_BLADE - x.bw.hi : 0) : Infinity;
      const printed = list.filter(x => dist(x) < Infinity);
      if (printed.length) {
        const bt = Math.min(...printed.map(x => x.tier ?? 0)), t2 = printed.filter(x => (x.tier ?? 0) === bt);
        const bd = Math.min(...t2.map(dist)), t3 = t2.filter(x => Math.abs(dist(x) - bd) < 1e-9);
        row = makerMiddle(t3) || row;
      }
    }
    if (!row) return null; const { rowId, ...cell } = row; return cell; }).filter(Boolean);
  const coats = [...new Set(cells.map(c => c.coat))].filter(c => c && c !== 'unspecified').sort();
  const kinds = {};
  for (const c of cells) (kinds[c.mode] ??= new Set()).add(c.kind);
  return {
    note: 'GENERATED from published catalog rows by scripts/build-index.mjs. Each cell is one printed row: each maker counts once (its own middle row), then the row closest to the middle speed and middle chip load of those: speed at the low end of that printed range, chip load at the middle of it. Cells with "mat" hold only rows matched to that material (most specific rows only). Do not hand-edit.',
    coats, kinds: Object.fromEntries([...Object.entries(kinds)].map(([m, s]) => [m, [...s].sort()])),
    cells,
  };
}
function cellScore(c, q, relax) {
  if (c.mat || c.mode !== q.mode) return null;
  if (q.feedKind && c.feedKind !== q.feedKind) return null;
  if (!relax) {
    if (c.kind !== q.kind || c.iso !== q.iso || c.coat !== q.coat) return null;
    if (c.sub !== q.sub && c.sub !== 'unspecified' && q.sub !== 'unspecified') return null;
  }
  const derived = [];
  let score = Math.abs(c.dia - q.d);
  if (c.kind !== q.kind) { score += 30; derived.push('type'); }
  if (c.iso !== q.iso) { score += 20; derived.push('material group'); }
  if (c.coat !== q.coat) { score += 8; derived.push('coating'); }
  if (c.sub !== q.sub) { score += c.sub === 'unspecified' || q.sub === 'unspecified' ? 3 : 12; derived.push('tool material'); }
  return { score, derived };
}
export function lookupSameMetal(base, q) {
  let best = null;
  for (const c of base?.cells || []) {
    if (c.mat || c.mode !== q.mode || c.kind !== q.kind || c.iso !== q.iso) continue;
    if (q.feedKind && c.feedKind !== q.feedKind) continue;
    if (!sameMetal(q.sub || 'unspecified', c.sub || 'unspecified')) continue;
    let score = Math.abs(c.dia - q.d);
    const derived = [];
    if (c.coat !== q.coat) { score += 5; derived.push('coating'); }
    if (!best || score < best.score - 1e-9 || (Math.abs(score - best.score) < 1e-9 && c.sfm < best.c.sfm)) best = { c, score, derived };
  }
  return best;
}
export function lookupBaseline(base, q, relax = true) {
  const cells = base?.cells || [];
  let best = null;
  for (const c of cells) {
    const s = cellScore(c, q, false);
    if (!s) continue;
    if (!best || s.score < best.score - 1e-9 || (Math.abs(s.score - best.score) < 1e-9 && c.sfm < best.c.sfm)) best = { c, ...s };
  }
  if (best || !relax) return best;
  for (const c of cells) {
    const s = cellScore(c, q, true);
    if (!s) continue;
    if (!best || s.score < best.score - 1e-9 || (Math.abs(s.score - best.score) < 1e-9 && c.sfm < best.c.sfm)) best = { c, ...s };
  }
  return best;
}
export function hasTinRow(base, q) {
  return !!(base?.cells || []).some(c => !c.mat && c.coat === 'tin' && c.mode === q.mode && c.kind === q.kind && c.iso === q.iso && c.feedKind === q.feedKind
    && (c.sub === q.sub || c.sub === 'unspecified' || q.sub === 'unspecified'));
}
// Generic pick: the material's own cell first, then the ISO-group cell (labeled), never a row whose printed hardness misses the material's.
const COATED = c => !!c && c !== 'uncoated' && c !== 'unspecified';
const coatPen = (cell, want) => cell === want ? 0 : cell === 'unspecified' ? 1 : want === 'uncoated' || cell === 'uncoated' ? 5 : 3;
export function genericCell(base, q, mat) {
  const ok = c => c.mode === q.mode && c.kind === q.kind && c.feedKind === q.feedKind && q.subs.includes(c.sub || 'unspecified') && (q.mode !== 'turn' || c.op === (q.op || 'Turn'));
  const printed = c => c.at || c.dia;
  const diaPen = c => q.mode !== 'drill' ? Math.abs(printed(c) - q.d) : c.dia <= q.d * 1.01 + 1e-9 ? q.d - c.dia : 2 + c.dia - q.d; // drills: nearest size at or below
  // Mills: a printed column more than about 2× the tool stays out (same 2× cap used when the cell is built). YG-1 E2F64 p.5 starts at 3/4 in; its .0025 slotting load is not a 1/8 in number (ME, Dec 1).
  const diaOk = c => q.mode !== 'mill' || !(printed(c) > 0) || !(q.d > 0) || Math.max(printed(c), q.d) / Math.min(printed(c), q.d) <= 2 + 1e-9;
  const tierW = mat?.sharedRow ? 2 : 0; // grade-named rows (tier 0) beat shared wrought-aluminum rows (tier 2) for 7075/7050 unless the tool material or coating fits far worse
  const score = c => diaPen(c) + coatPen(c.coat, q.coat) + q.subs.indexOf(c.sub || 'unspecified') * 10 + tierW * (c.tier ?? 0);
  const pick = (b, c) => { const s = score(c); return !b || s < b.s - 1e-9 || (Math.abs(s - b.s) < 1e-9 && c.sfm < b.c.sfm) ? { c, s } : b; };
  const best = list => list.filter(diaOk).reduce(pick, null) || list.reduce(pick, null); // prefer a column within ~2x; keep the only printed row if every column is farther (D2 Hertel is a 1/2 in cell)
  const cells = base?.cells || [];
  if (mat) { const mine = cells.filter(c => c.mat === mat.id && ok(c)), hit = best(mine.filter(c => (c.tier ?? 0) < NEAR_TIER)) || best(mine); if (hit) return { c: hit.c, group: false }; }
  const hbOk = c => !mat?.hb || !c.hb || (c.hb[0] <= mat.hb[1] && c.hb[1] >= mat.hb[0]);
  const groupCells = cells.filter(c => !c.mat && c.iso === q.iso && ok(c));
  const hit = best(groupCells.filter(hbOk)) || best(groupCells);
  return hit ? { c: hit.c, group: true } : null;
}
const fmt = (x, d) => d ? (+x).toFixed(d).replace(/^0(?=\.)/, '') : String(Math.round(x));
const HT_PAIR = { '4140-ann': '4140-ht', '4140-ht': '4140-ann', '4340-ann': '4340-ht', '4340-ht': '4340-ann', 'p20-ann': 'p20-pre', 'p20-pre': 'p20-ann', 'd2-ann': 'd2-hard', 'd2-hard': 'd2-ann' };
const HARD = m => !!m && (m.iso === 'H' || (m.hb && m.hb[0] >= 371)); // about 40 HRC and up
const inchMm = x => `${x.toFixed(3)} in (${(x * 25.4).toFixed(1)} mm)`;
const INCH_SIZES = [[0.0625, '1/16"'], [0.125, '1/8"'], [0.1875, '3/16"'], [0.25, '1/4"'], [0.3125, '5/16"'], [0.375, '3/8"'], [0.4375, '7/16"'], [0.5, '1/2"'], [0.625, '5/8"'], [0.75, '3/4"'], [1, '1"'], [1.25, '1-1/4"'], [1.5, '1-1/2"'], [2, '2"']];
const inchSize = x => { const hit = INCH_SIZES.find(([v]) => Math.abs(v - x) < 0.02); if (hit) return hit[1]; const mm = x * 25.4, r = Math.round(mm); return Math.abs(mm - r) < 0.15 ? `${r} mm` : `${+x.toFixed(3)}"`; };
// Generic / unknown tool: step-5 baseline only. "Not sure" is HSS. Coating unknown uses TiN, else uncoated.
export function genericQuote({ baseline, mode, kind, sub = 'hss', coat = 'uncoated', unsure = false, d, z = 4, iso, mat = null, ae, ap, pitch, maxRpm = 0, maxHp = 0, op = null, userWoc = false }) {
  iso = mat?.iso || iso;
  let useSub = mode === 'turn' ? 'carbide' : mode === 'tap' ? 'hss' : unsure ? 'hss' : (sub || 'hss'), warn = '', caution = '';
  if ((mode === 'mill' || mode === 'drill') && HARD(mat) && (useSub === 'hss' || useSub === 'cobalt')) { warn = 'No maker prints HSS above ~40 HRC — use carbide. Numbers shown are for a carbide tool.'; useSub = 'carbide'; }
  const feedKind = mode === 'mill' ? 'fz' : mode === 'tap' ? 'pitch' : 'ipr';
  let useCoat = coat === 'unknown' ? 'tin' : (coat || 'uncoated');
  let coatNote = '';
  if (coat === 'unknown') {
    if (hasTinRow(baseline, { mode, kind, sub: useSub, iso, feedKind })) coatNote = 'coating unknown, using TiN numbers';
    else { useCoat = 'uncoated'; coatNote = 'coating unknown, no TiN row for this combo, using uncoated numbers'; }
  }
  if (unsure && (coat === 'uncoated' || coat === '' || coat == null)) useCoat = 'uncoated';
  const subs = mode === 'turn' ? ['carbide', 'unspecified'] : mode === 'tap' ? ['hss', 'cobalt', 'unspecified'] : [useSub];
  const q = { mode, kind, iso, d, feedKind, coat: useCoat, subs, op };
  let hit = genericCell(baseline, q, mat), subNote = '';
  // Part/Groove never reuse the turning chip load (ME shop test, Dec 8: 304 parting showed .0138 IPR). No printed parting/grooving row: no feed, warn.
  const parting = mode === 'turn' && (op === 'Part' || op === 'Groove');
  // ISO N mixes aluminum and copper/brass: an aluminum Part/Groove card never takes an ISO N group cell (7075 Part fell to Seco N11 copper, Dec 23).
  if (parting && hit?.group && /^al/.test(mat?.id ?? '')) hit = null;
  // Never a blank card (standing rule): when no printed parting/grooving row fits, still show an RPM and IPM from the best printed row, labeled with what it is.
  let borrowNote = '';
  if (parting && !hit && op === 'Groove' && /^al/.test(mat?.id ?? '')) {
    // 7075/7050 Groove: no printed external grooving row fits (Iscar's are face grooving; Sandvik GC1125 p.26 CMC 30.11 is printed "non-aging", which 7075/7050 exclude).
    // Use the material's own printed aluminum cut-off row (Seco Cut-off HX SMG N1 p.559, 3 mm), the same row as its Part card.
    const ph = genericCell(baseline, { ...q, op: 'Part' }, mat);
    if (ph && !ph.group && !/copper|brass|bronze/i.test(ph.c.row || '') && !FACE_INT_GROOVE.test(ph.c.series + ' ' + ph.c.row)) { hit = ph; borrowNote = 'No printed external grooving row fits ' + String(mat.name || '').replace(/\s*\(.*$/, '') + '; this is its printed aluminum cut-off (parting) row, used for grooving'; }
  }
  if (parting && !hit && mat?.id === 'plastic') return plasticPartQuote({ d, maxRpm, op });
  if (parting && !hit) return { sfm: 0, fpt: 0, rpm: 0, ipm: 0, derive: [], text: '', noBaseline: true,
    partWarn: 'No printed parting/grooving row for this material. No feed shown. Check the blade width and the maker\'s parting table.' };
  // No row for the picked tool material: use the next one that runs no faster (HSS <-> cobalt; carbide -> cobalt/HSS), labeled.
  const ALT = { hss: [['cobalt', 'No plain HSS row printed; HSS-Co (cobalt) row used']], cobalt: [['hss', 'No cobalt row printed; plain HSS row used']],
    carbide: [['cobalt', 'No carbide row printed; cobalt row used (slower than carbide)'], ['hss', 'No carbide row printed; HSS row used (slower than carbide)']] };
  if (mode === 'mill' || mode === 'drill') for (const [alt, note] of ALT[useSub] || []) { if (hit) break; hit = genericCell(baseline, { ...q, subs: [alt] }, mat); if (hit) subNote = note; }
  // Cobalt -> plain HSS (never faster): when no cobalt row is printed for the material, the HSS row printed for it beats a cobalt row from the whole ISO group
  // (Inconel cobalt was a titanium row, 1045 cobalt a <0.25%C row, gray-iron cobalt a malleable-iron row). D2 (sibFirst) also swaps HSS -> cobalt.
  const SIB = { hss: ['cobalt', 'No plain HSS row printed for this material; HSS-Co (cobalt) row for it used'], cobalt: ['hss', 'No cobalt row printed for this material; plain HSS row for it used'] };
  if (hit?.group && mat && (mode === 'mill' || mode === 'drill') && (useSub === 'cobalt' || (mat.sibFirst && SIB[useSub]))) { const sib = genericCell(baseline, { ...q, subs: [SIB[useSub][0]] }, mat); if (sib && !sib.group) { hit = sib; subNote = SIB[useSub][1]; } }
  // Uncoated cobalt never takes a coated speed (ME test, Dec 1: 1/2 in uncoated cobalt drill in 304 got a TiN spade-insert row). When the only cobalt row is coated
  // and an uncoated plain-HSS row is printed for this material, use that (slower, labeled). Otherwise the coated row stays with the yellow caution.
  if (hit && !hit.group && mat && (mode === 'mill' || mode === 'drill') && useSub === 'cobalt' && useCoat === 'uncoated' && hit.c.sub === 'cobalt' && COATED(hit.c.coat)) {
    const sib = genericCell(baseline, { ...q, subs: ['hss'] }, mat);
    if (sib && !sib.group && !COATED(sib.c.coat)) { hit = sib; subNote = 'No uncoated cobalt row printed for this material (only coated ones); uncoated HSS row for it used'; } }
  if (!hit) return null;
  const c = hit.c;
  let fpt = mode === 'tap' ? (pitch ?? null) : c.feed, at = c.at, colNote = '';
  // Parting/grooving feed follows the blade width, which the app doesn't know: use the low end of the printed feed range (ME shop test, Dec 8).
  const partLow = parting && c.feedKind === 'ipr' && c.fRange && c.fRange[0] > 0;
  if (partLow) fpt = c.fRange[0];
  // Drills: feed from the printed column for this size (same size within 1%), else the nearest printed size below it.
  if (mode === 'drill' && c.cols?.length) {
    const same = c.cols.filter(([x]) => Math.abs(x - d) <= 0.01 * d + 0.0005).sort((p, q) => Math.abs(p[0] - d) - Math.abs(q[0] - d))[0];
    const below = c.cols.filter(([x]) => x < d).at(-1), col = same || below || c.cols[0];
    fpt = col[1]; at = col[0];
    colNote = `feed from the printed ${inchMm(at)} column${same ? '' : below ? `, the nearest printed size below ${inchMm(d)}` : `, the smallest size printed (larger than ${inchMm(d)})`}`;
  }
  let sfm = c.sfm, capNote = '';
  // HSS in 4140 never runs faster than HSS in mild steel: cap at the generic HSS mild-steel speed (derived, not printed for 4140).
  if ((mode === 'mill' || mode === 'drill') && useSub === 'hss' && /^4140/.test(mat?.id || '')) {
    const mild = genericCell(baseline, { ...q, iso: 'P' }, { id: 'p-mild', iso: 'P' });
    if (mild && !mild.group && mild.c.sfm < sfm) { sfm = mild.c.sfm; capNote = `Capped at mild steel: ${fmt(sfm)} SFM from ${mild.c.brand} ${mild.c.series}${pageNum(mild.c.page) ? ' p. ' + pageNum(mild.c.page) : ''} (derived, not printed for 4140; 4140 row prints ${fmt(c.sfm)})`; }
  }
  // Cobalt card served by Hertel's HSS end-mill sheet: Hertel prints "Uncoated Cobalt End Mills: Increase speed by 25%" under that table (p.1).
  // Applied to speed only, labeled DERIVED (ME, App Build, Dec 1). Coated cobalt (AlTiN etc.) gets the same +25% number and no extra coating bump (ME, Dec 1; Nathaniel "Go").
  let sfmAdj = '';
  if (mode === 'mill' && useSub === 'cobalt' && c.sub === 'hss' && /^Hertel/.test(c.brand) && /High Speed Steel End Mills/.test(c.series)) {
    sfm = c.sfm * 1.25; sfmAdj = `Hertel +25% for cobalt (p. ${pageNum(c.page) || 1}: "Uncoated Cobalt End Mills: Increase speed by 25%"): ${fmt(c.sfm)} printed HSS × 1.25 = ${+sfm.toFixed(2)}${Number.isInteger(+sfm.toFixed(2)) ? '' : `, shown ${fmt(sfm)}`} SFM${useCoat !== 'uncoated' ? ' (no extra coating bump)' : ''}`; }
  const matWord = { hss: 'HSS', cobalt: 'cobalt', carbide: 'carbide' }[useSub] || useSub;
  // Stainless: the chip load shown is the floor (ME, App Build): rubbing work-hardens it.
  // HSS/cobalt end mill 3/8 in and up in steel on a printed chip load of .0010 or less (ME, App Build): say it's light; never a made-up number.
  const lightChip = mode === 'mill' && d >= 0.375 - 1e-9 && (useSub === 'hss' || useSub === 'cobalt') && (c.iso === 'P' || c.iso === 'H') && fpt > 0 && fpt <= 0.0010 + 1e-9;
  // One printed chip load for every size, on a tool 1/8 in or under (ME, App Build, Dec 1): keep the printed number, say it's heavy, give ME's half as shop advice.
  const smallNote = mode === 'mill' && c.one && d <= 0.125 + 1e-9 && fpt >= 0.008 * d - 1e-9 ? 'Maker prints one chip load for all sizes — heavy for small tools.' : '';
  const shopHalf = smallNote ? `Shop advice (ME): start about half — ${String(+(fpt / 2).toFixed(5)).replace(/^0/, '')} in/tooth. Not a catalog number.` : '';
  let note = c.iso === 'M' && mode !== 'tap' ? "Don't go lighter than this, rubbing work-hardens it."
    : lightChip ? (c.fRange ? 'Light printed chip load. If it rubs or squeals, step up toward the top of the printed range.' : 'Light printed chip load; watch for rubbing.') : '';
  // Annealed vs heat-treated picks from two makers' charts (ME): printed numbers kept, but say so on both cards.
  const twin = HT_PAIR[mat?.id], other = twin && !hit.group ? genericCell(baseline, { ...q, subs: [c.sub || useSub] }, { ...mat, id: twin }) : null;
  const mixNote = other && !other.group && other.c.brand !== c.brand ? "Annealed and heat-treated numbers come from different makers' charts." : '';
  if (mixNote) note = note ? `${note} ${mixNote}` : mixNote;
  // Hardened steel from a hard-milling row (shallow printed depth or a hard-milling series): say so on the card.
  let hardNote = '';
  const lightAp = c.ap != null && c.ap <= 0.25 * (c.at || d); // printed depth a quarter of D or less
  if (mode === 'mill' && HARD(mat) && (lightAp || /hard.?mill|high.?hard/i.test(`${c.series} ${c.row}`)))
    hardNote = `Hard-milling end mill, light cuts only${lightAp ? ` (about ${c.ap.toFixed(3).replace(/^0/, '')}" deep)` : ''}.`;
  if (useCoat === 'uncoated' && COATED(c.coat)) caution = `Coated-tool number. Uncoated ${matWord} needs a slower speed.`;
  // ISO N without a named material can land on a brass/copper row (ME soft flag: 1/4 in HSS drill showed 130 SFM). That 130 is printed for brass on Guhring 235/245 p.1, not aluminum. Guhring 549/550 p.1 prints 260 SFM for Al wrought alloys — used when Aluminum 6061 is picked.
  if (!caution && mode === 'drill' && iso === 'N' && hit.group && /brass|bronze|copper/i.test(c.row || '') && !/alumin|al wrought|al-alloy/i.test(c.row || ''))
    caution = `ISO N group number from a ${(c.row || '').split('(')[0].trim() || 'brass/copper'} row, not aluminum. For Aluminum 6061, pick that material — Guhring 549/550 p.1 prints 260 SFM for Al wrought alloys.`;
  // Hardened D2 taps: no catalog prints 58+ HRC / 50–62 HRC tap speeds (ME, Dec 1). Keep the nearest printed row (OSG List 13014 p.515, Hardened Steel 35–45 HRC) and say so plainly.
  if (mode === 'tap' && c.alt) caution = (caution ? caution + ' ' : '') + `${c.alt} The number shown is for 35–45 HRC (generic hardened steel also covers 40 HRC and up).`;
  if (mode === 'tap' && mat?.id === 'd2-hard')
    caution = (caution ? caution + ' ' : '') + 'No maker prints a tap speed for D2 at 50–62 HRC (nothing at 58+ HRC). Number shown is the nearest printed row, labeled on the source line.';
  // Ductile HSS end mills: no maker prints a ductile-specific HSS end-mill row (ME, Dec 1). Keep the ISO K group number (Hertel gray iron, etc.) and say so plainly. Never invent a ductile HSS speed.
  if (mode === 'mill' && useSub === 'hss' && mat?.id === 'ductile-iron' && hit.group)
    caution = (caution ? caution + ' ' : '') + 'No maker prints an HSS end-mill row for ductile iron. Number shown is an ISO K (cast iron) group number, not a ductile-specific row.';
  let text;
  if (mode === 'turn' && unsure) text = `Generic carbide insert, turning baseline${COATED(c.coat) ? ' (source row is a coated carbide grade)' : ''}`;
  else if (unsure && useCoat === 'uncoated' && !coatNote && !warn) text = 'Generic HSS uncoated (tool material unknown)';
  else if (mode === 'mill') text = `Generic ${matWord} ${z}-fl baseline`;
  else if (mode === 'turn') text = 'Generic carbide insert, turning baseline';
  else if (mode === 'tap') text = 'Generic tap baseline';
  else text = `Generic ${matWord} baseline`;
  if (coatNote) text += '. ' + coatNote;
  const short = String(mat?.name || '').replace(/\s*\(.*$/, '');
  text += '. ' + (hit.group ? `Group number (ISO ${iso})${short ? `, not ${short}-specific` : ''}` : c.tier >= NEAR_TIER ? `Nearest printed class (${mat.nearName}), not a ${short} row` : c.tier >= 4 ? `Matched by printed hardness, not a ${short} row` : c.tier === 2 && mat.sharedRow ? `Shared ${mat.sharedRow} row (it names no ${short.replace(/^Aluminum /, '')}), not ${short}-specific` : `${short} row`);
  if (subNote) text += '. ' + subNote;
  if (borrowNote) text += '. ' + borrowNote;
  const pg = pageNum(c.page);
  const rng = (a, b, d) => `${fmt(a, d)}–${fmt(b, d)}`;
  text += `. Speed: ${c.sfmHi > c.sfm ? `low end of printed range ${rng(c.sfm, c.sfmHi)} SFM` : 'as printed'}`;
  if (mode !== 'tap' && fpt) text += `; chip load: ${partLow ? `low end of printed range ${rng(c.fRange[0], c.fRange[1], 4)}; parting/grooving feed depends on blade width, check the blade` : c.fRange ? `middle of printed range ${rng(c.fRange[0], c.fRange[1], 4)}` : 'as printed'}`;
  text += `. Source: ${c.brand} ${c.series}${pg ? ' p. ' + pg : ''}${c.row ? `, row “${c.row}”` : ''}.`;
  // Parting/grooving: say which blade / insert width the printed row assumes (ME, Dec 8).
  if (parting && c.bw?.src === 'printed') text += ` Blade width: this row is printed for a ${c.bw.lo === c.bw.hi ? `${c.bw.lo} mm` : `${c.bw.lo}–${c.bw.hi} mm`} insert width; check your blade.`;
  else if (parting && c.bw?.src === 'swiss') text += ` Blade width: Swiss small-part tool line (inserts about ${c.bw.hi} mm and under); check your blade.`;
  else if (parting && fpt) text += ' Blade width: not printed for this row; check your blade.';
  if (capNote) text += ' ' + capNote + '.';
  if (sfmAdj) text += ` DERIVED speed: ${sfmAdj}.`;
  if (colNote) text += ` Drill ${colNote}.`;
  else if ((mode === 'mill' || mode === 'drill') && at > 0 && inchSize(at) !== inchSize(d) && Math.abs(at - d) > 0.01) text += ` Nearest printed size ${inchSize(at)}.`;
  const runAe = ae != null ? ae : (mode === 'mill' ? (kind === 'HEM' ? (c.hemAe ?? 0.10) : 0.25) * d : d);
  const runAp = ap != null ? ap : (kind === 'HEM' ? (c.hemAp ?? 2) * d : d);
  let rpm = 0, ipm = 0, thin = null;
  if (mode === 'mill') { const own = c.feedKind === 'fz' && c.aePrinted > 0, rs0 = own ? wocRescale(runAe / d, c.aePrinted) : null, rescale = rs0 && (rs0.state === 'rescaled' || (userWoc && rs0.state === 'capped')) ? rs0 : null;
    const o = compute({ sfm, d, fpt, z: z || 1, ae: runAe, ap: runAp, stickout: 0, maxRpm, maxHp, iso, thin: !own && !(kind === 'HEM' && c.thinIn), rescale }); rpm = o.rpm; ipm = o.ipm; thin = o.thin; }
  else if (mode === 'turn') { const o = turn({ sfm, d, ipr: fpt, ap: ap != null ? ap : 0.04, maxRpm }); rpm = o.rpm; ipm = o.ipm; }
  else { const o = drill({ sfm, d, ipr: fpt ?? 0, maxRpm }); rpm = o.rpm; ipm = o.ipm; }
  return {
    step: 5, estimate: true, sfm, fpt, feedKind, rpm, ipm, thin, text, warn, caution, note, hardNote, capped: !!capNote, sfmAdj, smallNote, shopHalf, group: hit.group, coatUsed: useCoat, coatNote, unsure,
    url: c.url, page: c.page, brand: c.brand, series: c.series, catalog: c.catalog, derived: [],
    ...(mode === 'mill' && c.aePrinted > 0 && c.feedKind === 'fz' ? { aePrinted: c.aePrinted } : {}),
    ...(kind === 'HEM' ? { hemAe: c.hemAe ?? null, hemAp: c.hemAp ?? null, thinIn: !!c.thinIn, hemFl: c.hemFl ?? null, hemAeOnly: !!c.hemAeOnly } : {}),
  };
}
// Plastics: no maker in the data prints a plastic parting/grooving row with a feed (Iscar prints plastic parting speeds only).
// Speed: Iscar "Parting cutting speeds" p.613, "ISCAR 29: Non-metallic, duroplastics, fiber plastics", grade IC908/808, 40-165 m/min (low end).
// Feed: Iscar DGN parting/grooving inserts p.539, column "f groove (mm/rev)", DGN 3102C (3.1 mm), 0.10-0.25 mm/rev; the table prints no workpiece material (low end).
function plasticPartQuote({ d, maxRpm = 0, op }) {
  const sfm = 40 * 3.280839895, fpt = 0.10 / 25.4;
  const o = turn({ sfm, d, ipr: fpt, ap: 0.04, maxRpm });
  const text = 'Generic carbide insert, turning baseline. Plastics row: printed plastic parting speed, with a printed parting/grooving feed that Iscar prints for all materials.'
    + ' Speed: low end of printed range ' + Math.round(sfm) + '–' + Math.round(165 * 3.280839895) + ' SFM (40–165 m/min); chip load: low end of printed range .0039–.0098 (0.10–0.25 mm/rev); parting/grooving feed depends on blade width, check the blade.'
    + ' Source: Iscar Parting cutting speeds p. 613, row “ISCAR 29: Non-metallic, duroplastics, fiber plastics”, grade IC908/808.'
    + ' Feed source: Iscar DGN inserts p. 539, DGN 3102C, column “f groove (mm/rev)”; that table prints no workpiece material, so the feed is not plastic-specific.'
    + ' Blade width: DGN 3102C is a 3.1 mm insert; check your blade.'
    + (op === 'Groove' ? ' Iscar prints this speed for parting; used for grooving.' : '');
  return { step: 5, estimate: true, sfm, fpt, feedKind: 'ipr', rpm: o.rpm, ipm: o.ipm, thin: null, text, warn: '', caution: 'No maker prints a plastic parting/grooving feed. Feed shown is Iscar DGN p. 539, printed for all materials. Check the blade width and the maker\'s parting table.',
    note: '', hardNote: '', capped: false, sfmAdj: '', smallNote: '', shopHalf: '', group: false, coatUsed: null, coatNote: '', unsure: false,
    url: '', page: '613', brand: 'Iscar', series: 'Parting cutting speeds', catalog: '', derived: [] };
}

// Cut = HEM on the generic path: a printed HEM/HSM cell for this pick, else the normal end-mill quote labeled DERIVED.
export function hemQuote(args) {
  const q = genericQuote({ ...args, kind: 'HEM' });
  if (q) return { ...q, hem: true };
  const e = genericQuote({ ...args, kind: 'End mill' });
  return e ? { ...e, hemNote: 'DERIVED: no printed HEM/HSM row for this pick; the normal end-mill row is used' } : e;
}
// Ball nose with no printed ball-nose cell for this pick: the square end-mill generic quote stands in, with its own substrate/coating rules, labeled DERIVED.
// Printed HEM / HSM rows: the row label or operation says HEM/HSM, or the catalog title says High Efficiency Milling / Side Cutting HSM.
// Seco "Jabro HSM" is a product name on slotting/roughing rows, not an HEM process row, so it stays out.
export const hemRow = (c, t) => {
  if (/jabro/i.test(`${t?.series ?? ''}`)) return false;
  const s = `${c?.label ?? ''} ${c?.operation ?? ''}`, cat = c?.source?.catalog ?? '';
  return /(?:^|[\s·\-–(,])(?:HEM|HSM)(?:$|[\s·\-–),\d])/i.test(s) || /high efficiency milling/i.test(cat) || /side cutting hsm/i.test(cat);
};
// Maker prints that its listed feeds already include the radial chip-thinning adjustment (Garr TMS/TMR p.304, SGS footnote on its HSM pages).
export const thinIncluded = c => /chip thinning (already applied|adjustments included)/i.test(`${c?.source?.notes ?? ''}`);
export const thinIncludedNote = brand => `${brand || 'The maker'} prints that its listed feed rates already include the chip-thinning adjustment, so no radial chip thinning is added.`;
// Helical HEM sheet DOC table (verbatim in the row notes): "HEM (High Efficiency Milling) | Up to Max LOC | Up to 10% Diameter".
// The printed radial limit is stored as the WOC; ADOC "Up to Max LOC" is not a number, so no DOC is stored.
// Radial engagement the row itself prints (fraction of D). Helical's HEM limit applies only to its HEM rows; its Rgh and Fin rows copy the same DOC table into their notes.
export function printedAe(c, t) {
  if (!c) return null;
  const ae = c.woc ?? c.aex ?? (hemRow(c, t) ? hemRadialLimit(c) : null);
  if (+ae > 0) return +ae;
  // Absolute radial width (FRAISA, Union Tool): divide by the single diameter printed for that row.
  if (c.ae && (c.ae.unit === 'mm' || c.ae.unit === 'in') && !c.paired) {
    const width = +(c.ae.value ?? c.ae.max);
    let dPrinted = 0;
    const bd = c.feed?.byDiameter ? Object.keys(c.feed.byDiameter) : [];
    if (bd.length === 1 && (c.feed.unit === 'mm' || c.feed.unit === 'in')) dPrinted = +bd[0] * toIn(1, c.feed.unit);
    else if (!bd.length && t?.diameters_mm?.length === 1) dPrinted = +t.diameters_mm[0] / 25.4;
    else if (!bd.length && t?.diameters_in?.length === 1) dPrinted = +t.diameters_in[0];
    if (width > 0 && dPrinted > 0) return Math.min(1, +(width * toIn(1, c.ae.unit) / dPrinted).toFixed(6));
  }
  return null;
}
// ME, Dec 29 2026: a chip load printed together with its own WOC already fits that WOC. This is the app's rule.
export const printedWocNote = hem => hem ? "Maker's HEM chip load is printed for its own WOC; no extra thinning" : "Maker's chip load is printed for its own WOC; no extra thinning";
export function hemRadialLimit(c) {
  const m = String(c?.source?.notes ?? '').match(/HEM \(High Efficiency Milling\) \| Up to Max LOC \| Up to (\d+)% Diameter/);
  return m ? +m[1] / 100 : null;
}
export function ballQuote(args) {
  // Only a Mill pick with Tool type Ball nose uses ball-nose cells. Drill, tap, turn and flat end mills get the plain generic quote (ME shop test, Dec 8).
  if (args.mode !== 'mill' || args.kind !== 'Ball nose') return genericQuote(args);
  const q = genericQuote(args);
  if (q || args.mode !== 'mill') return q;
  const e = genericQuote({ ...args, kind: 'End mill' });
  return e ? { ...e, ballNote: 'DERIVED: no ball-nose row printed for this pick; square end-mill row used' } : e;
}

// HSM / roughing marker printed in a row label (Nathaniel, Dec 10: Helical prints "- Rgh", which the old "· Rough"/"· HSM" end-match missed).
// Returns 'hsm' (HSM / HEM row: flag unless Cut = HEM), 'rough' (roughing row: flag unless Pass = Rough) or null.
// Seco's series names "Jabro HSM" / "Jabro HSM/TORNADO" are product names, not a cut condition, so they are ignored.
export function rowCutTag(label) {
  const segs = String(label ?? '').replace(/Jabro\s+HSM(\/TORNADO)?/ig, ' ').split(/\s*[·—–]\s*|\s+-\s+/).map(s => s.trim()).filter(Boolean);
  if (segs.some(s => /^(HSM|HEM)\b/i.test(s))) return 'hsm';
  if (segs.some(s => /\b(rough(ing)?|rgh|optirough)\b/i.test(s))) return 'rough';
  return null;
}
