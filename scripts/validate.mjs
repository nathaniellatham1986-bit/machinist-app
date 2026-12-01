// Validate brand data files against data/SCHEMA.md (schema 1).
// Usage: node scripts/validate.mjs [file ...]   (no args = every brand file in data/)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const NON_BRAND = new Set(['index.json', 'threads.json', 'materials.json']);
export const MATERIALS = JSON.parse(fs.readFileSync(new URL('../data/materials.json', import.meta.url))).materials;
const MAT = Object.fromEntries(MATERIALS.map(m => [m.id, m]));
const MODES = ['mill', 'drill', 'turn', 'tap', 'bore'];
const ISO = ['P', 'M', 'K', 'N', 'S', 'H', 'O', '*'];
const STATUS = ['verified', 'derived', 'shop-proven'];
const KINDS = ['catalog', 'label', 'calculator', 'shop'];
const SPEED_UNITS = ['ft/min', 'm/min'];
const LEN_UNITS = ['in', 'mm'];
const FEED_KINDS = ['fz', 'ipr', 'pitch'];
const TOOL_KEYS = new Set(['mode', 'brand', 'series', 'type', 'flutes', 'coating', 'grade', 'diameters_in', 'diameters_mm', 'notes', 'conditions', 'specs', 'bodies']);
// specs: tool attributes copied from the maker's own page/catalog (cited). A field is absent when not printed; never guessed.
export const SPEC_SUBSTRATE = ['carbide', 'hss'], SPEC_COAT = ['uncoated', 'tin', 'ticn', 'al-based', 'diamond', 'nonferrous', 'other'], SPEC_END = ['square', 'ball', 'bull'];
const SPEC_KEYS = new Set(['substrate', 'flutes', 'coating', 'coatingClass', 'endShape', 'cutOrForm', 'fluteStyle', 'holeType', 'source']);
export const SPEC_CUTFORM = ['cut', 'form'], SPEC_FLUTESTYLE = ['spiral point', 'spiral flute', 'straight flute'], SPEC_HOLE = ['through', 'blind'];
function specs(sp, w, err) { if (!sp || typeof sp !== 'object') return err(w, 'specs must be an object');
  for (const k of Object.keys(sp)) if (!SPEC_KEYS.has(k)) err(w, `unknown specs key "${k}"`);
  if ('substrate' in sp && !SPEC_SUBSTRATE.includes(sp.substrate)) err(w, `specs.substrate must be ${SPEC_SUBSTRATE.join('|')}`);
  if ('flutes' in sp && !(Number.isInteger(sp.flutes) && sp.flutes >= 1 && sp.flutes <= 16)) err(w, 'specs.flutes must be an integer 1-16');
  if ('coatingClass' in sp && !SPEC_COAT.includes(sp.coatingClass)) err(w, `specs.coatingClass must be ${SPEC_COAT.join('|')}`);
  if ('coatingClass' in sp && !isStr(sp.coating)) err(w, 'specs.coatingClass needs the printed specs.coating');
  if ('endShape' in sp && !SPEC_END.includes(sp.endShape)) err(w, `specs.endShape must be ${SPEC_END.join('|')}`);
  for (const [k, ok] of [['cutOrForm', SPEC_CUTFORM], ['fluteStyle', SPEC_FLUTESTYLE], ['holeType', SPEC_HOLE]]) if (k in sp && !ok.includes(sp[k])) err(w, `specs.${k} must be ${ok.join('|')}`);
  if ('fluteStyle' in sp && sp.cutOrForm === 'form') err(w, 'specs.fluteStyle is for cut taps');
  if (!sp.source || !isStr(sp.source.url) || !isStr(sp.source.retrieved)) err(w, 'specs.source needs url and retrieved'); }
const COND_KEYS = new Set(['fzPerD', 'label', 'iso', 'subgroup', 'material', 'status', 'coolant', 'sfm', 'feed', 'ap', 'ae', 'apx', 'aex', 'source', 'materials', 'sourceGroup', 'strictMaterials', 'excludeMaterials', 'wmgKnownPath',
  'noseRadius', 'leadAngle', 'toolLife', 'insertWidth', 'chipbreaker', 'geometry', 'kind', 'table', 'woc', 'operation', 'insert', 'grade', 'note', 'coolantNote', 'altSources', 'printed', 'review']);
const SRC_KEYS = new Set(['kind', 'manufacturer', 'catalog', 'edition', 'url', 'page', 'notes', 'derivation', 'retrieved']);

const isNum = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isStr = v => typeof v === 'string' && v.trim().length > 0;

function range(r, where, err, { allowStart = true } = {}) {
  if (!r || typeof r !== 'object') return err(where, 'must be an object');
  const keys = Object.keys(r).filter(k => !['unit'].includes(k));
  for (const k of keys) if (!['value', 'min', 'max', 'start'].includes(k)) err(where, `unknown key "${k}"`);
  for (const k of ['value', 'min', 'max', 'start']) if (k in r && !isNum(r[k])) err(where, `${k} must be a non-negative number`);
  if ('value' in r) { if (['min', 'max', 'start'].some(k => k in r)) err(where, 'use either value or min/max/start, not both'); return; }
  // min alone = the source prints only a minimum (e.g. Kodiak '500 min.'); no start or max is invented.
  if (!('max' in r) && !('start' in r) && !('min' in r)) err(where, 'needs value, start, max, or min (min alone = source prints a minimum only)');
  if ('start' in r && !allowStart) err(where, 'start not allowed here');
  if (isNum(r.min) && isNum(r.max) && r.min > r.max) err(where, `min ${r.min} > max ${r.max}`);
  if (isNum(r.start) && ((isNum(r.min) && r.start < r.min) || (isNum(r.max) && r.start > r.max))) err(where, 'start outside min..max');
}

function source(s, c, where, err) {
  if (!s || typeof s !== 'object') return err(where, 'source is required');
  for (const k of Object.keys(s)) if (!SRC_KEYS.has(k)) err(where, `unknown source key "${k}"`);
  if (!KINDS.includes(s.kind)) err(where, `source.kind must be one of ${KINDS.join('|')}`);
  for (const k of ['manufacturer', 'catalog', 'edition']) if (!isStr(s[k])) err(where, `source.${k} is required`);
  if (['catalog', 'calculator'].includes(s.kind) && !(isStr(s.url) && /^https?:\/\//.test(s.url))) err(where, 'source.url (http/https) is required for catalog and calculator sources');
  if (s.url != null && !(isStr(s.url) && /^https?:\/\//.test(s.url))) err(where, 'source.url must be http(s) or null');
  if (s.page != null && !isStr(String(s.page))) err(where, 'source.page must be a string');
  if (c.status === 'derived' && !isStr(s.derivation)) err(where, 'status "derived" requires source.derivation (how the value was derived)');
  if (c.status !== 'derived' && 'derivation' in s) err(where, 'source.derivation is only for status "derived"');
  if ((s.kind === 'shop') !== (c.status === 'shop-proven')) err(where, 'source.kind "shop" and status "shop-proven" go together');
  if (/generic|handbook/i.test(s.manufacturer)) err(where, 'source.manufacturer must be a tool manufacturer (no generic/handbook data)');
}

// Per-tool-type diameter sanity (inches). Face/shell mills, boring heads and spade drills are legitimately large.
const CAP_IN = { mill: 14, drill: 7, bore: 24, tap: 4, thread: 14, turn: 14 };
const SOLID = t => /solid|end ?mill|micro|miniature|carbide drill/i.test(t?.type ?? '') && !/indexable|insert|face|shell|head|spade|modular/i.test((t?.type ?? '') + ' ' + (t?.series ?? ''));
export function diaProblem(d, unit, t) {
  const inch = unit === 'mm' ? d / 25.4 : d, cap = SOLID(t) ? 2.05 : CAP_IN[t?.mode] ?? 14;
  if (inch > cap) return `is ${inch.toFixed(2)} in, over the ${cap} in limit for ${SOLID(t) ? 'solid tools' : (t?.mode ?? 'this') + ' tools'}`;
  // Outlier vs the tool's own published size list (either unit), with 2x slack.
  const sizes = [...(t?.diameters_in ?? []), ...(t?.diameters_mm ?? []).map(x => x / 25.4)].filter(x => typeof x === 'number' && x > 0);
  if (sizes.length && (inch > Math.max(...sizes) * 2 || inch < Math.min(...sizes) / 2))
    return `(${inch.toFixed(3)} in) is outside the tool's published range ${Math.min(...sizes).toFixed(3)}-${Math.max(...sizes).toFixed(3)} in`;
  return null;
}
// Optional per-diameter printed block: { unit: 'in'|'mm', byDiameter: { "6": { rpm, tableFeed: {value, unit: 'ipm'|'mm/min'}, ap: {value, unit}, ae: {value, unit} } } }
function printed(p, where, err, tool) {
  if (!['in', 'mm'].includes(p?.unit)) return err(where, "printed.unit must be 'in' or 'mm'");
  const e = Object.entries(p.byDiameter ?? {}); if (!e.length) return err(where, 'printed.byDiameter is empty');
  for (const [d, x] of e) { const w = `${where}.byDiameter.${d}`;
    if (!isNum(+d) || +d === 0) { err(w, 'key must be a diameter number'); continue; }
    const why = diaProblem(+d, p.unit, tool); if (why) err(w, `${why}: likely a lost decimal point`);
    if (!isNum(x?.rpm) || !x.rpm) err(w, 'rpm must be a positive number');
    if (x.tableFeed && (!isNum(x.tableFeed.value) || !['ipm', 'mm/min'].includes(x.tableFeed.unit))) err(w, "tableFeed needs {value, unit: 'ipm'|'mm/min'}");
    for (const k of ['ap', 'ae']) if (x[k] && (!isNum(x[k].value) || !['in', 'mm', 'xD'].includes(x[k].unit))) err(w, `${k} needs {value, unit: 'in'|'mm'|'xD'}`);
    for (const k of Object.keys(x)) if (!['rpm', 'tableFeed', 'ap', 'ae'].includes(k)) err(w, `unknown printed key "${k}"`); }
}
function feed(f, where, err, tool) {
  if (f === null) return;
  if (!f || typeof f !== 'object') return err(where, 'feed must be an object or null');
  if (!FEED_KINDS.includes(f.kind)) err(where, `feed.kind must be one of ${FEED_KINDS.join('|')}`);
  if (!LEN_UNITS.includes(f.unit)) err(where, `feed.unit must be one of ${LEN_UNITS.join('|')}`);
  const forms = ['range', 'bands', 'byDiameter', 'byWoc'].filter(k => k in f);
  if (forms.length !== 1) return err(where, 'feed needs exactly one of range | bands | byDiameter | byWoc');
  if (f.range) range(f.range, where + '.range', err);
  if (f.bands) {
    if (!Array.isArray(f.bands) || !f.bands.length) err(where, 'feed.bands must be a non-empty array');
    else f.bands.forEach((b, i) => { if (!Array.isArray(b) || b.length !== 3 || !b.every(isNum) || b[0] > b[1]) err(`${where}.bands[${i}]`, 'must be [dMin, dMax, feed] with dMin <= dMax'); });
  }
  if (f.byWoc) { const e = Object.entries(f.byWoc); if (!e.length) err(where, 'feed.byWoc is empty');
    for (const [k, v] of e) { if (!(+k > 0 && +k <= 1)) err(`${where}.byWoc`, `key "${k}" must be ae/D as a fraction 0-1`);
      if (typeof v === 'number') { if (!isNum(v)) err(`${where}.byWoc.${k}`, 'must be a number'); } else range(v, `${where}.byWoc.${k}`, err); } }
  if (f.byDiameter) {
    const e = Object.entries(f.byDiameter); if (!e.length) err(where, 'feed.byDiameter is empty');
    for (const [d, v] of e) { if (!isNum(+d) || +d === 0) err(`${where}.byDiameter`, `key "${d}" must be a diameter number`);
      else { const why = diaProblem(+d, f.unit, tool); if (why) err(`${where}.byDiameter`, `key "${d}" ${why}: likely a lost decimal point`); }
      if (typeof v === 'number') { if (!isNum(v)) err(`${where}.byDiameter.${d}`, 'must be a non-negative number'); } else range(v, `${where}.byDiameter.${d}`, err); }
  }
}

function depth(a, where, err) {
  if (!a || typeof a !== 'object') return err(where, 'must be an object');
  if (!LEN_UNITS.includes(a.unit)) err(where, `unit must be one of ${LEN_UNITS.join('|')}`);
  if ('value' in a) { if (!isNum(a.value) || 'max' in a || 'min' in a) err(where, 'value is a single stated depth; use it alone'); }
  else if (!isNum(a.max)) err(where, 'max (or value) is required');
  if ('min' in a && !isNum(a.min)) err(where, 'min must be a number');
  if (isNum(a.min) && isNum(a.max) && a.min > a.max) err(where, 'min > max');
  for (const k of Object.keys(a)) if (!['min', 'max', 'value', 'unit'].includes(k)) err(where, `unknown key "${k}"`);
}

// bodies: indexable cutter bodies exactly as printed in the maker's body table (one entry per part number). Optional; tools without it are unchanged.
export const BODY_TYPES = ['face', 'shoulder', 'high-feed', 'round', 'drill'];
const BODY_KEYS = new Set(['part', 'type', 'dc', 'z', 'apMax', 'kapr', 'maxRpm', 'maxDepth', 'insert', 'source']);
function bodies(b, t, w, err) { if (!Array.isArray(b) || !b.length) return err(w, 'bodies must be a non-empty array');
  if (!['mill', 'drill'].includes(t.mode)) err(w, 'bodies are for mill and drill tools');
  const codes = t.conditions?.flatMap(c => [c.insert, c.geometry].filter(Boolean)) ?? [];
  b.forEach((x, i) => { const bw = `${w}[${i}]`; if (!x || typeof x !== 'object') return err(bw, 'must be an object');
    for (const k of Object.keys(x)) if (!BODY_KEYS.has(k)) err(bw, `unknown body key "${k}"`);
    if (!isStr(x.part)) err(bw, 'part (printed part number) is required');
    if (!BODY_TYPES.includes(x.type)) err(bw, `type must be ${BODY_TYPES.join('|')}`);
    if ((x.type === 'drill') !== (t.mode === 'drill')) err(bw, 'type "drill" goes with mode drill only');
    for (const k of ['dc', 'apMax']) if (k in x || k === 'dc') { const v = x[k]; if (!v || !(isNum(v.value) && v.value > 0) || !LEN_UNITS.includes(v.unit)) err(bw, `${k} must be {value > 0, unit: in|mm}`);
      else if (k === 'dc') { const why = diaProblem(v.value, v.unit, t); if (why) err(bw, `dc ${why}`); } }
    if (!(Number.isInteger(x.z) && x.z >= 1 && x.z <= 60)) err(bw, 'z (printed pocket count) must be an integer 1-60');
    if ('kapr' in x && !(isNum(x.kapr?.deg) && x.kapr.deg >= 10 && x.kapr.deg <= 90 && isStr(String(x.kapr.page ?? '')))) err(bw, 'kapr must be {deg 10-90, page}');
    if ('maxRpm' in x && !(isNum(x.maxRpm) && x.maxRpm > 0)) err(bw, 'maxRpm must be a positive number');
    if ('maxDepth' in x && !(isNum(x.maxDepth?.value) && x.maxDepth.value > 0 && x.maxDepth.unit === 'xD')) err(bw, "maxDepth must be {value > 0, unit: 'xD'}");
    if (!isStr(x.insert)) err(bw, 'insert (printed insert designation, e.g. OF..07) is required');
    else { const re = new RegExp('^' + x.insert.split('..').map(p => p.replace(/[^A-Za-z0-9]/g, '')).join('[A-Z]{2}')); if (!codes.some(c => re.test(c))) err(bw, `insert ${x.insert} matches no condition insert/geometry`); }
    if (!x.source?.page) err(bw, 'source.page (printed page) is required');
    source(x.source, { status: 'verified' }, bw + '.source', err); }); }
export function validate(doc, name = 'file') {
  const errors = []; const err = (where, msg) => errors.push(`${name}: ${where}: ${msg}`);
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) { err('$', 'top level must be an object'); return errors; }
  if (doc.schema !== 1) err('$', 'schema must be 1');
  if (!isStr(doc.brand)) err('$', 'brand is required');
  if (/generic/i.test(doc.brand ?? '')) err('$', 'generic brands are not allowed');
  if (!Array.isArray(doc.tools) || !doc.tools.length) { err('$', 'tools must be a non-empty array'); return errors; }
  doc.tools.forEach((t, ti) => {
    const tw = `tools[${ti}]`;
    for (const k of Object.keys(t)) if (!TOOL_KEYS.has(k)) err(tw, `unknown tool key "${k}"`);
    if ('specs' in t) specs(t.specs, tw + '.specs', err);
    if ('bodies' in t) bodies(t.bodies, t, tw + '.bodies', err);
    if (!MODES.includes(t.mode)) err(tw, `mode must be one of ${MODES.join('|')}`);
    if (!isStr(t.brand)) err(tw, 'brand is required');
    if (!isStr(t.series)) err(tw, 'series is required');
    if (/generic/i.test(t.brand ?? '')) err(tw, 'generic brands are not allowed');
    if (!Array.isArray(t.conditions)) return err(tw, 'conditions must be an array');
    if (!t.conditions.length && !isStr(t.notes)) err(tw, 'a tool with no conditions needs notes explaining the gap');
    t.conditions.forEach((c, ci) => {
      const w = `${tw}.conditions[${ci}]`;
      for (const k of Object.keys(c)) if (!COND_KEYS.has(k)) err(w, `unknown condition key "${k}"`);
      if (!isStr(c.label)) err(w, 'label is required');
      if (!ISO.includes(c.iso)) err(w, `iso must be one of ${ISO.join('|')}`);
      if (!STATUS.includes(c.status)) err(w, `status must be one of ${STATUS.join('|')}`);
      if (!('coolant' in c)) err(w, 'coolant is required (string as stated by the source, or null if not stated)');
      else if (c.coolant !== null && !isStr(c.coolant)) err(w, 'coolant must be a string or null');
      if (!('sfm' in c)) err(w, 'sfm is required (speed object, or null when the source gives none)');
      else if (c.sfm !== null) { range(c.sfm, w + '.sfm', err); if (!SPEED_UNITS.includes(c.sfm?.unit)) err(w + '.sfm', `unit must be one of ${SPEED_UNITS.join('|')}`); }
      if ('feed' in c) feed(c.feed, w + '.feed', err, t);
      if ('fzPerD' in c) { const p = c.fzPerD, ks = ['min', 'start', 'max'];
        if (!p || typeof p !== 'object' || !Object.keys(p).length || Object.keys(p).some(k => !ks.includes(k)) || !Object.values(p).every(x => isNum(x) && x > 0 && x < 0.2)) err(w + '.fzPerD', 'must be {min?, start?, max?} with positive multipliers < 0.2');
        else { if (p.min != null && p.max != null && p.min > p.max) err(w + '.fzPerD', 'min > max'); if (p.start != null && ((p.min != null && p.start < p.min) || (p.max != null && p.start > p.max))) err(w + '.fzPerD', 'start outside min–max');
          if (p.start == null && (p.min == null || p.max == null)) err(w + '.fzPerD', 'needs start, or both min and max'); }
        if (!['mill', 'bore'].includes(t.mode)) err(w + '.fzPerD', 'fzPerD is for mill and bore tools'); }
      if (c.printed) printed(c.printed, w + '.printed', err, t);
      if (c.sfm === null && c.feed == null && !c.fzPerD && !c.ap && !c.coolant && !c.printed) err(w, 'condition carries no data (no speed, feed, depth or coolant)');
      if (c.feed?.kind === 'fz' && !['mill', 'bore'].includes(t.mode) && !(t.mode === 'drill' && t.flutes > 0)) err(w, 'feed.kind "fz" is for mill and bore tools (drill only with printed flutes)');
      if (c.feed?.kind === 'ipr' && t.mode === 'mill') err(w, 'mill tools use feed.kind "fz"');
      if (c.ap) depth(c.ap, w + '.ap', err); if (c.ae) depth(c.ae, w + '.ae', err);
      for (const k of ['apx', 'aex']) if (k in c && !(isNum(c[k]) && c[k] > 0)) err(w, `${k} must be a positive number (multiple of D)`);
      if ('materials' in c) {
        if (!Array.isArray(c.materials) || !c.materials.length) err(w, 'materials must be a non-empty array of ids from data/materials.json');
        else for (const m of c.materials) { if (!MAT[m]) err(w, `unknown material "${m}" (see data/materials.json)`); else if (c.iso !== '*' && MAT[m].iso !== c.iso) err(w, `material ${m} is ISO ${MAT[m].iso}, condition is ISO ${c.iso}`); }
        if (!isStr(c.sourceGroup)) err(w, "materials requires sourceGroup: the source's own wording for the material group");
        if (c.materials?.includes('ss303') && !/303|free.?machin|sulph|sulfur|austenitic/i.test(c.sourceGroup ?? '')) err(w, 'ss303 only when the source names 303, free-machining stainless, or austenitic stainless as a group');
        if (c.materials?.includes('ss304') && !/304|316|austenitic|300\s*series/i.test(c.sourceGroup ?? '')) err(w, 'ss304 only when the source names 304, austenitic stainless, or a 300-series group');
        if (c.materials?.includes('ss316') && !/316|austenitic|300\s*series/i.test(c.sourceGroup ?? '')) err(w, 'ss316 only when the source names 316, austenitic stainless, or a 300-series group');
        if (c.materials?.includes('ss304') && /\b316/.test(c.sourceGroup ?? '') && !/304|austenitic|300\s*series/i.test(c.sourceGroup ?? '')) err(w, 'a 316-only source group does not map to ss304');
        if (c.materials?.includes('ss316') && /\b304/.test(c.sourceGroup ?? '') && !/316|austenitic|300\s*series/i.test(c.sourceGroup ?? '')) err(w, 'a 304-only source group does not map to ss316');
      }
      if (c.iso === 'M' && /free.?machin/i.test(c.label) && /30[4]|316/.test(c.label) && !/303/.test(c.label)) err(w, '304/316 are not free-machining; keep 303 separate');
      if (c.materials?.includes('ss304') && /free.?machin|sulph|sulfur/i.test(c.sourceGroup ?? '') && !/304|316|austenitic/i.test(c.sourceGroup)) err(w, 'free-machining source group maps to ss303, not ss304');
      if (c.materials?.includes('ss316') && /free.?machin|sulph|sulfur/i.test(c.sourceGroup ?? '') && !/304|316|austenitic/i.test(c.sourceGroup)) err(w, 'free-machining source group maps to ss303, not ss316');
      for (const k of ['noseRadius', 'insertWidth']) if (k in c) { const v = c[k]; if (!v || !LEN_UNITS.includes(v.unit) || !(isNum(v.value) || isStr(v.label))) err(w, `${k} must be {value|label, unit: in|mm}`); }
      if ('leadAngle' in c && !(isNum(c.leadAngle?.deg) && isStr(c.leadAngle?.convention))) err(w, 'leadAngle must be {deg, convention} (e.g. convention "entering angle kr")');
      if ('toolLife' in c && !(isNum(c.toolLife) && c.toolLife > 0)) err(w, 'toolLife must be minutes (number)');
      if ('woc' in c && !(isNum(c.woc) && c.woc > 0 && c.woc <= 1)) err(w, 'woc must be ae/D as a fraction 0-1');
      for (const k of ['chipbreaker', 'geometry', 'kind', 'table', 'operation', 'insert', 'grade', 'note', 'coolantNote']) if (k in c && !isStr(c[k])) err(w, `${k} must be a non-empty string`);
      source(c.source, c, w + '.source', err);
      if ('altSources' in c) { if (!Array.isArray(c.altSources) || !c.altSources.length) err(w, 'altSources must be a non-empty array');
        else c.altSources.forEach((a, j) => { const aw = `${w}.altSources[${j}]`; source(a?.source, c, aw + '.source', err);
          if (a?.sfm) range(a.sfm, aw + '.sfm', err); if (a?.feed) feed(a.feed, aw + '.feed', err, t);
          for (const k of Object.keys(a || {})) if (!['source', 'label', 'sfm', 'feed'].includes(k)) err(aw, `unknown altSources key "${k}"`); }); }
    });
  });
  return errors;
}

export function validateFile(p) {
  let doc; try { doc = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return [`${path.basename(p)}: not valid JSON: ${e.message}`]; }
  return validate(doc, path.basename(p));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
  const files = process.argv.slice(2).length ? process.argv.slice(2)
    : fs.readdirSync(dataDir).filter(f => f.endsWith('.json') && !NON_BRAND.has(f) && !f.startsWith('_')).map(f => path.join(dataDir, f));
  let bad = 0;
  for (const f of files) { const e = validateFile(f); if (e.length) { bad++; e.forEach(x => console.error(x)); } else console.log(`ok ${path.basename(f)}`); }
  process.exit(bad ? 1 : 0);
}
