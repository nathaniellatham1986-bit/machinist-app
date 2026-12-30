// Pure math. Inputs in inch units.
export const rpm = (sfm, d) => sfm * 3.82 / d;
export const ipm = (r, fpt, z) => r * fpt * z;
// Radial chip thinning: when ae < D/2, raise fpt so actual chip = target. Uncapped formula (display of "would have been" only).
export const thinFactor = (ae, d) => (ae >= d / 2 ? 1 : d / (2 * Math.sqrt(d * ae - ae * ae)));
// APP LIMIT, not a manufacturer number: adjusted chip load stays at or under this multiple of the chip load being thinned.
export const THIN_CAP = 2;
export function appliedThin(ae, d, cap = THIN_CAP) {
  const raw0 = thinFactor(ae, d), raw = Number.isFinite(raw0) && raw0 > 0 ? raw0 : 1;
  const limit = cap > 0 ? cap : Infinity, factor = Math.min(raw, limit);
  return { factor, raw, capped: raw > limit + 1e-9, cap: Number.isFinite(limit) ? limit : null };
}
// DERIVED shop rule (not manufacturer): reduce feed for stickout over 3xD, 10% per extra D, floor 50%.
export const stickoutFactor = (so, d) => Math.max(0.5, 1 - Math.max(0, so / d - 3) * 0.1);
// Display helper: which DERIVED factors (not 1) turn the catalog fpt into the fpt used for IPM. Same cap as compute().
export const usedFzParts = (ae, d, so, cap = THIN_CAP) => [['thinning', appliedThin(ae, d, cap).factor], ['stickout', stickoutFactor(so, d)]]
  .filter(([, f]) => Math.abs(f - 1) > 1e-9).map(([n, f]) => `${n} ${f > 1 ? '+' : '-'}${Math.round(Math.abs(f - 1) * 100)}%`);
// DERIVED: feed per spindle rev for a milling tool = chip load × flutes.
export const iprFromFz = (fz, z) => (fz > 0 && z > 0 ? fz * z : 0);
// DERIVED: spindle torque needed for a power at an RPM. N·m = 9549 × kW / RPM (kW = HP × 0.7457).
export const torqueNeedNm = (hp, rpm) => (hp > 0 && rpm > 0 ? 9549 * hp * 0.7457 / rpm : 0);
// DERIVED power estimate: MRR x handbook-style unit power per ISO group (not manufacturer data).
export const UNIT_HP = { P: 1.0, M: 1.2, K: 0.6, N: 0.3, S: 1.8, H: 1.6 };
const cap = (r, max) => (max && r > max ? [max, true] : [r, false]);
// A maker printed its chip load at a stated radial engagement (fractions of D). At a wider WOC, rescale to keep the same chip thickness:
// fz_user = fz_printed x thin(ae_user) / thin(ae_printed). Below the printed WOC, keep the printed chip load (never raise it). DERIVED.
export function wocRescale(aeUser, aePrinted) {
  if (!(aePrinted > 0) || !(aeUser > 0)) return null;
  if (Math.abs(aeUser - aePrinted) <= 1e-4) return { state: 'same', factor: 1, aeUser, aePrinted };
  if (aeUser < aePrinted) return { state: 'capped', factor: 1, aeUser, aePrinted };
  const f = thinFactor(aeUser, 1) / thinFactor(aePrinted, 1);
  return { state: 'rescaled', factor: Math.min(1, f), aeUser, aePrinted };
}
export function compute({ sfm, d, fpt, z, ae, ap, stickout, maxRpm, maxHp, iso, thinCap = THIN_CAP, thin = true, rpmD = 0, rescale = null }) {
  const th = rescale ? { factor: rescale.factor, raw: rescale.factor, capped: false, cap: null, rescale: rescale.state }
    : thin ? appliedThin(ae, d, thinCap) : { factor: 1, raw: appliedThin(ae, d, thinCap).raw, capped: false, cap: thinCap > 0 ? thinCap : null };
  const f = fpt * th.factor * stickoutFactor(stickout, d);
  const [r, capped] = cap(rpm(sfm, rpmD > 0 ? rpmD : d), maxRpm); // rpmD: ball-nose effective diameter (Deff)
  let feed = ipm(r, f, z);
  let hp = feed * ae * ap * (UNIT_HP[iso] ?? 1), hpCapped = false;
  if (maxHp && hp > maxHp) { feed *= maxHp / hp; hp = maxHp; hpCapped = true; }
  return { rpm: r, fpt: f, ipm: feed, hp, mrr: feed * ae * ap, capped, hpCapped, thin: th };
}
// Drilling: IPM = RPM x IPR.
export function drill({ sfm, d, ipr, maxRpm }) { const [r, capped] = cap(rpm(sfm, d), maxRpm); return { rpm: r, capped, ipm: r * ipr }; }
// Turning: RPM from SFM at workpiece D (capped); MRR in^3/min = vc(ft/min)*12 * ap(in) * f(in/rev).
export function turn({ sfm, d, ipr, ap, maxRpm }) {
  const [r, capped] = cap(rpm(sfm, d), maxRpm);
  const vAct = capped ? r * d / 3.82 : sfm;
  return { rpm: r, capped, ipm: r * ipr, mrr: vAct * 12 * ap * ipr, sfmActual: vAct };
}
// Tapping: feed = RPM x pitch.
export function tap({ sfm, d, pitch, maxRpm }) { const [r, capped] = cap(rpm(sfm, d), maxRpm); return { rpm: r, capped, ipm: r * pitch }; }
// Manufacturer range -> {min,max,def,basis} in inch units. Never invents: midpoint only when min&max given and no start, and is labeled.
export function pick(spec, k = 1) {
  if (!spec) return null;
  const s = v => (v == null ? null : v * k);
  if (spec.value != null) return { min: null, max: null, def: s(spec.value), basis: 'manufacturer value' };
  const min = s(spec.min), max = s(spec.max), start = s(spec.start);
  if (start != null) return { min, max, def: start, basis: 'manufacturer start value' };
  if (min != null && max != null) return { min, max, def: (min + max) / 2, basis: 'MIDPOINT of manufacturer range (no stated start)' };
  if (min != null && max == null) return { min, max: null, def: min, minOnly: true, basis: 'manufacturer MINIMUM ONLY (no start or max printed)' };
  return null;
}

// Classify a source's stated coolant text. Through-tool only when the source says through/internal coolant. Never converted between modes.
export const COOL_NAMES = { flood: 'Flood', through: 'Through-tool', air: 'Air blast', dry: 'Dry' };
export function coolModes(s) { if (!s) return []; const m = [];
  if (/through|internal|\bTSC\b|\bIK\b|coolant[- ]fed|high[- ]pressure coolant|axial concentric entry/i.test(s)) m.push('through'); // 'axial concentric entry' = Sandvik CNSC coolant entry through the tool
  // Internal/through delivery is not flood, even with emulsion fluid; only an explicit flood/external statement adds flood then.
  if (/flood|external/i.test(s) || !/internal|through|axial concentric entry/i.test(s) && /cutting fluid|emulsion|wet|soluble|\boil\b|coolant/i.test(s)) m.push('flood');
  if (/\bair\b|mist|MQL/i.test(s)) m.push('air'); if (/\bdry\b/i.test(s)) m.push('dry'); return [...new Set(m)]; }

// A source row printed as e.g. "303/304/316/316L/321" names 303 together with other austenitic grades: shown as printed, ranked after 303-specific data.
// A row printed for sulphured / free-machining stainless (303 type). Shown for 304 only with a NOT-304 label.
export const sulph303 = c => /sulph|sulfur|free.?(machin|cut)|\b303\b/i.test(`${c?.label ?? ''} ${c?.sourceGroup ?? ''}`) && !/\b304|\b316|austenitic(?!.*sulph)/i.test(`${c?.label ?? ''} ${c?.sourceGroup ?? ''}`.replace(/sulph\w*/i, 'sulph'));
export const shared303 = c => !!c?.materials?.includes('ss303') && /\b30[124]L?\b|\b316|\b321\b|\b347\b|austenitic/i.test(c.sourceGroup ?? c.label ?? '');

// Printed per-diameter RPM/table feed ("printed" block). Exact diameter match only (no interpolation).
const IN = { in: 1, mm: 1 / 25.4 };
export function printedAt(c, dIn) {
  const p = c?.printed; if (!p?.byDiameter || !dIn) return null;
  for (const [k, e] of Object.entries(p.byDiameter)) if (Math.abs(+k * IN[p.unit] - dIn) < 0.0006) return { ...e, key: k, unit: p.unit };
  return null;
}
// Manufacturer RPM and table feed, scaled together only when the machine RPM cap is below the printed RPM (keeps chip load).
export function printedRun(e, { dIn, z, maxRpm }) {
  const capped = !!(maxRpm && e.rpm > maxRpm), s = capped ? maxRpm / e.rpm : 1, rpm = e.rpm * s;
  const tf = e.tableFeed ? e.tableFeed.value * (e.tableFeed.unit === 'mm/min' ? 1 / 25.4 : 1) : null, ipm = tf == null ? null : tf * s;
  return { rpm, ipm, capped, printedRpm: e.rpm, printedIpm: tf, sfm: rpm * dIn * Math.PI / 12, fz: ipm != null && z ? ipm / (rpm * z) : null };
}

// ---- Review #1 helpers (pure) ----
// Printed hardness -> [lo, hi] in HB (HRC converted by a standard table; DERIVED for matching only).
const HRC_HB = [[20, 226], [25, 253], [28, 271], [30, 286], [32, 301], [35, 327], [40, 371], [44, 409], [48, 451], [52, 500], [56, 560], [60, 615], [65, 690]];
export const hrcToHb = h => { const T = HRC_HB; if (h <= T[0][0]) return T[0][1] - (T[0][0] - h) * 5;
  for (let i = 1; i < T.length; i++) if (h <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (h - a) / (b - a); } return T.at(-1)[1]; };
export function hardnessHB(text) {
  const s = String(text ?? ''), U = '(HRC|Rc|HRc|HB\\w*|BHN|HB)';
  let m = s.match(new RegExp(`(≤|<=|<|up to|under|max\\.?)?\\s*(\\d+(?:\\.\\d+)?)(?:\\s*[-–~]\\s*(\\d+(?:\\.\\d+)?))?\\s*${U}\\b`, 'i'));
  let le, a, b, u; if (m) [, le, a, b, u] = m; else { m = s.match(new RegExp(`${U}\\s*(≤|<=|<)?\\s*(\\d+)(?:\\s*[-–~]\\s*(\\d+))?`, 'i')); if (!m) return null; [, u, le, a, b] = m; }
  const hrc = /r/i.test(u) && !/bhn/i.test(u), f = x => hrc ? hrcToHb(+x) : +x;
  return le && !b ? [0, f(a)] : [f(a), f(b ?? a)]; }
// Seco material groups (SMG v2), Seco Turning Navigator SMG table p.770-772: each code's printed reference material.
// Seco's codes collide with other makers' codes (Seco M1 = 303 free-cutting; Sandvik MC M1 = austenitic), so a Seco row is
// mapped by Seco's own table, never by the bare code. Values: [app material ids the code serves, 'named' if the reference is that grade].
export const SECO_SMG = {
  P1: [['p-mild'], false],            // Free-cutting steels, 1213
  P2: [['p-mild'], false],            // Low alloy ferritic steels, C < 0.25%
  P3: [['p-mild'], false],            // Ferritic & ferritic/pearlitic steels, C < 0.25%
  P4: [['p-med'], true],              // 1045
  P5: [['4140-ann', 'p-alloy', '4340-ann'], false], // Low-alloy structural steels, 0.25-0.67% C, 4140 (no hardness printed)
  P6: [[], false], P7: [[], false],   // 1095, 52100
  P8: [['h13-ann'], true],            // Tool steels, H13
  P11: [['ss400'], true],             // Ferritic & martensitic stainless, 420
  M1: [['ss303'], true],              // Free-cutting austenitic stainless, 303
  M2: [['ss304'], true],              // Low alloy austenitic stainless, 304
  M3: [['ss316'], true],              // Medium alloy austenitic stainless, 316 L
  M4: [[], false], M5: [[], false],   // Duplex
  K1: [['gray-iron'], false],
  K4: [['ductile-iron'], false], K5: [['ductile-iron'], false],
  N1: [['al6061', 'al7075', 'al7050'], false], // Aluminum alloys, Si < 9%, reference 7075-T6 (p.771): the wrought aluminum group
  N2: [[], false], N3: [[], false],   // Aluminum alloys 9-16% Si (413.2) and Si > 16%: cast high-silicon, not a wrought 6xxx/7xxx row
  N11: [['brass-c360'], false],
  S3: [['in718'], true],              // Nickel based superalloys, Inconel 718
  S12: [['ti64'], true],              // Titanium (a+b), TiAl6V4
  H5: [['4140-ht'], true],            // Quenched & tempered steels 38-56 HRC, 4140
  H8: [['h13-hard'], true],           // Tool steels 38-64 HRC, H13
  H11: [['ss400'], true],             // Martensitic stainless 38-50 HRC, 420
  H12: [['ss17-4ph'], true],          // PH stainless, 17-4PH
};
// The Seco SMG code on a row ("SMG M2" / "SMG v2 M2"), or null when the row is not a Seco SMG row.
// Only on Seco parting / grooving (cut-off) rows, where the cleanup maps them (a Seco row names its series in the label: "Cut-off TGP45 · SMG M2", "Grooving CP500 · SMG M2").
// Other Seco SMG rows (turning, drilling, milling) keep the matching they had, so this cleanup moves no drill, mill or plain turning card.
export function secoSmg(c) { const s = [c?.subgroup, c?.label, c?.sourceGroup].filter(Boolean).join(' '); if (!/cut.?off|grooving|parting/i.test(s)) return null; const m = s.match(/\bSMG(?:\s+v2)?\s+([A-Z]{1,2}\d+)\b/); return m ? m[1] : null; }
// Material match: 'named' when the record names the alloy, 'group' when its printed group/hardness fits, else null.
export function matchMat(m, c) {
  if (c.excludeMaterials?.includes(m.id)) return null; // explicit refusal: a printed row that must not match this material even when its text names the alloy
  const smg = secoSmg(c);
  if (smg && SECO_SMG[smg]) { const [ids, named] = SECO_SMG[smg]; return ids.includes(m.id) ? 'group' : null; }
  const text = [c.label, c.sourceGroup, c.subgroup, c.material].filter(Boolean).join(' ');
  if (c.materials?.includes(m.id) || (m.named && new RegExp(m.named, 'i').test(text) && (!m.context || new RegExp(m.context, 'i').test(text)))) {
    if (!m.hb) return 'named'; const h = hardnessBand(text); return !h || (h[0] <= m.hb[1] && h[1] >= m.hb[0]) ? 'named' : null; }
  if (c.materials && !m.named || c.strictMaterials) return null; // strictMaterials: the row matches only its own materials list or a printed grade name, never an ISO-group fallback
  if (c.iso !== '*' && c.iso !== m.iso) return null;
  if (m.group && !new RegExp(m.group, 'i').test(text)) return null;
  if (m.groupNot && new RegExp(m.groupNot, 'i').test(text)) return null; // group fallback only: a row printed for another grade, cast, or non-aging aluminum never stands in
  if (m.hb) { const h = hardnessBand(text); if (h && !(h[0] <= m.hb[1] && h[1] >= m.hb[0])) return null; }
  if (m.groupHb) { const h = hardnessBand(text); if (h && !(h[0] <= m.groupHb[1] && h[1] >= m.groupHb[0])) return null; }
  return 'group'; }
// Picker aliases only. Choosing one sets an existing material id. matchMat does not read this, so no speed or feed changes.
// 'table' = a loaded maker table prints that grade in this material's group. 'standard' = well-known class membership, labeled as such.
export const GRADE_ALIASES = [
  ['1020', 'p-mild'], ['12L14', 'p-mild'], ['1215', 'p-mild'],
  ['1030', 'p-med'], ['1035', 'p-med'], ['1040', 'p-med'], ['1045', 'p-med'], ['1050', 'p-med'], ['1055', 'p-med'],
  ['304L', 'ss304'], ['316L', 'ss316'], ['321', 'ss304'], // 321 has no printed row of its own, so it stays on 304. The picker note says it is not a 321 number.
  ['410', 'ss400'], ['416', 'ss400'],
  ['13-8', 'ss17-4ph'], ['15-5', 'ss17-4ph'],
  ['2024', 'al6061'], ['6063', 'al6061'],
  ['4130', 'p-alloy'], ['4330', 'p-alloy'], ['8620', 'p-alloy'],
  ['D2', 'd2-ann'], ['D2', 'd2-hard'],
].map(([grade, id]) => ({ grade, id, how: 'table' })).concat([
  { grade: '4142', id: '4140-ann', how: 'standard' },
  { grade: '4142', id: '4140-ht', how: 'standard' },
  // Shop search aliases (ME, Dec 1). 'near' = no A2/O1-only row in the library; D2 is the printed cold-work class.
  { grade: 'A2', id: 'd2-ann', how: 'near' },
  { grade: 'A2', id: 'd2-hard', how: 'near' },
  { grade: 'O1', id: 'd2-ann', how: 'near' },
  { grade: 'O1', id: 'd2-hard', how: 'near' },
  { grade: '4140 ht', id: '4140-ht', how: 'alias' },
  { grade: '4340 ht', id: '4340-ht', how: 'alias' },
  { grade: 'ht', id: '4140-ht', how: 'alias' },
  { grade: 'ht', id: '4340-ht', how: 'alias' },
  { grade: 'heat treat', id: '4140-ht', how: 'alias' },
  { grade: 'heat treat', id: '4340-ht', how: 'alias' },
  { grade: 'delrin', id: 'plastic', how: 'alias' },
  { grade: 'acetal', id: 'plastic', how: 'alias' },
  { grade: 'POM', id: 'plastic', how: 'alias' },
  { grade: 'ss304', id: 'ss304', how: 'alias' },
  { grade: 'ss316', id: 'ss316', how: 'alias' },
  { grade: 'ss303', id: 'ss303', how: 'alias' },
]);
// The lumped austenitic picker id was ss304 ("304, 316"). That id is now 304.
// Favorites, recents, and ?mat=ss304 still open 304. 316 is ss316.
export const resolveMatId = id => id === 'ss304' ? 'ss304' : id;
// Plain condition choices mapped from the record's own label/operation text.
export const passOf = c => { const s = `${c.label} ${c.operation ?? ''} ${c.subgroup ?? ''}`; return /finish|light/i.test(s) ? 'Finish' : /rough|heavy/i.test(s) ? 'Rough' : 'Medium'; };
export const cutOf = c => { const s = `${c.label} ${c.operation ?? ''}`; return /\bHEM\b|dynamic|trochoid|high.?eff|adaptive|HPC/i.test(s) ? 'HEM' : /slot|full width|groov/i.test(s) ? 'Slot' : /side|profil|periph|contour|shoulder/i.test(s) ? 'Side' : ''; };
export const turnOpOf = (t, c) => { const s = `${c?.operation ?? ''} ${t.series} ${t.type ?? ''}`; return /thread/i.test(s) ? 'Thread' : /part|cut.?off/i.test(s) ? 'Part' : /groov/i.test(s) ? 'Groove' : /fac/i.test(s) ? 'Face' : 'Turn'; };
// All operations a record names ("parting / grooving insert" → Part and Groove); used by the Operation filter.
export const turnOpsOf = (t, c) => { const o = turnOpOf(t, c), s = `${c?.operation ?? ''} ${t.series} ${t.type ?? ''}`; return o === 'Part' && /groov/i.test(s) ? ['Part', 'Groove'] : [o]; };
// Type by phrase, not substring: 'SUMIBORON', 'counterbore', 'small bore', 'bore and shank type' are not boring tools.
export const COUNTERBORE = /counter.?bor/i, REAMER = /\bream(er|ing)?s?\b|ReamMeister|\bH-?REAM/i;
const BORING = /\bboring\b|\bboring bars?\b/i, NOT_BORING = /\bsmall.?bore\b.*\bgrade\b|thread|groov|counter.?bor/i;
// Ball-end tools by the maker's own name ("Ball Nose", "Ball End", "End Mills - Ball"). Corner-radius and full-radius tools are not ball ends.
export const BALL_NAME = /ball.?nose|ball end|(?:^|[\s\-–(,])ball(?:$|[\s\-–),])/i;
export const isBallNose = t => BALL_NAME.test(`${t?.type ?? ''} ${t?.series ?? ''}`);
// Ball-nose effective cutting diameter from the axial DOC (geometry). Deff = 2·√(ap·(D − ap)) for ap < D/2; Deff = D at ap ≥ D/2.
export const ballEffDia = (d, ap) => !(d > 0) || !(ap > 0) || ap >= d / 2 ? d : 2 * Math.sqrt(ap * (d - ap));
// Scallop (cusp) height left between passes of a ball nose at stepover ae (geometry): h = R − √(R² − (ae/2)²), R = D/2.
export const scallopHeight = (d, ae) => { const r = d / 2; return !(r > 0) || !(ae > 0) || ae >= d ? 0 : r - Math.sqrt(r * r - (ae / 2) ** 2); };
export const kindOf = t => { const s = `${t.type ?? ''} ${t.series}`, m = t.mode;
  return /thread mill/i.test(s) ? 'Thread mill' : /slitting.?saw/i.test(s) ? 'Slitting saw' : m === 'tap' ? 'Tap' : m === 'bore' ? 'Boring' : m !== 'turn' && COUNTERBORE.test(s) ? 'Counterbore' : m === 'drill' && REAMER.test(s) && !/\bdrills\b/i.test(s) ? 'Reamer'
    : m === 'turn' && BORING.test(s) && !NOT_BORING.test(s) ? 'Boring' : /insert|indexable/i.test(s) || m === 'turn' ? 'Insert' : m === 'drill' ? 'Drill' : 'End mill'; };
// Form (roll) tap only when the name says so. 'form B/C lead' (DIN 2197) is a chamfer style on cutting taps; form B = spiral point.
export const tapTypeOf = t => { const s = `${t.type ?? ''} ${t.series}`; return /\broll|\bform tap|\bforming\b|fluteless|flutel|thread.?form/i.test(s) ? 'form'
  : /spiral flute|flute hand\/angle [RL]\d|helix/i.test(s) ? 'flute' : /spiral point|gun|\bform B\b|straight/i.test(s) ? 'point' : /spiral/i.test(s) ? 'flute' : ''; };
// General shop guidance (NOT manufacturer data).
export const boreLimit = shank => shank === 'carbide' ? 6 : 4;
export const css = ({ sfm, d0, d1, maxRpm }) => { const r = d => (sfm * 12) / (Math.PI * d), at = d => maxRpm ? Math.min(r(d), maxRpm) : r(d);
  return { rpm0: at(d0), rpm1: at(d1), clampDia: maxRpm ? (sfm * 12) / (Math.PI * maxRpm) : null }; };
// Grade/coating split (pure). Order = record order; never our own ranking.
export const REC = /first.?choice|recommended grade|preferred grade/i;
// Turning inserts named '<ISO insert code> <grade>' (e.g. Seco 'CNMG432-MF4 TM2000') carry the grade only in the series; read it from there.
export const seriesGrade = t => t.mode === 'turn' && !t.grade && !t.coating ? (String(t.series).match(/^[A-Z]{4}\s?\d{3,6}\S*\s+([A-Z]{1,3}\d{3,4}[A-Z]?)$/) ?? [])[1] ?? null : null;
export const gradesOf = (t, c) => String(c.grade ?? t.grade ?? t.coating ?? seriesGrade(t) ?? '').split(/,\s*/).map(x => x.trim()).filter(Boolean);
// members: [{ key, tool }]; ok(c): condition matches material & has data. Returns grades with data first, then no-data ones.
export const gradeList = (members, ok) => { const opts = new Map();
  for (const { key, tool } of members) for (const c of tool.conditions) for (const g of gradesOf(tool, c)) {
    const o = opts.get(g) ?? { g, id: key + '|' + g, has: false, rec: false }; opts.set(g, o);
    if (ok(c)) { if (!o.has) o.id = key + '|' + g; o.has = true; if (REC.test(`${c.label ?? ''} ${c.note ?? ''}`)) o.rec = true; } }
  const L = [...opts.values()]; return [...L.filter(o => o.has), ...L.filter(o => !o.has)]; };
// cur: previously chosen id (kept if it still has data). why: 'kept' | 'rec' | 'auto' | null
export const pickGrade = (list, cur) => { const has = list.filter(o => o.has);
  const k = has.find(o => o.id === cur); if (k) return { pick: k, why: k.rec ? 'rec' : 'kept' };
  const r = has.find(o => o.rec); if (r) return { pick: r, why: 'rec' };
  return has[0] ? { pick: has[0], why: 'auto' } : { pick: null, why: null }; };
// Display name for a tool with the grade stripped; grade-only records fall back to the record's own series qualifier / type.
// Iscar tap records print fields as 'X; color code M; surface TI; flute hand/angle R40°; lead DIN 2197 form C'. Build a readable name from them; '-' = empty, skipped.
export const tapName = t => { const s = t.type ?? '', f = k => { const m = s.match(new RegExp(k + '\\s+([^;]+)')); const v = m?.[1].trim(); return v && v !== '-' ? v : null; };
  if (!/color code/i.test(s)) return null; const mat = s.match(/^\s*(HSS-E-PM|HSS-E|HSS|carbide|VHM)/i)?.[1], fl = f('flute hand/angle'), ld = f('lead DIN 2197 form'), sf = f('surface'), cc = f('color code');
  return [[mat, fl ? `spiral flute ${fl}` : null, ld ? `form ${ld} lead` : null].filter(Boolean).join(' '), sf, cc ? `color code ${cc}` : null /* ISCAR p.408: 'tap color code' is a ring colour, not an ISO material group */].filter(Boolean).join(', '); };
// Iscar XCMT-MF is the PICCO-MF multi-function drill insert, not a lathe groove/turn insert.
export const isMFDrill = t => t.mode === 'turn' && /^XCMT-MF/i.test(String(t.series));
// Review3 #12: display-only label map for catalog jargon (data and source citations unchanged).
export const NICE = [[/\s*[–—-]\s*Standard cutting conditions( for)?/i, (m, f) => f ? ' ·' : ''], [/^standard cutting conditions \(web\)$/i, 'manufacturer web table'],
  [/\s*·\s*(\d{4} catalogue, (inch|metric)|Supplement [\d.]+) start values/i, ''], [/^(Turning|Parting and grooving) insert grades$/i, '$1 inserts (pick grade below)'], [/^Grades$/, 'Inserts (pick grade below)'],
  [/^BTAH$/, 'BTAH back-turning holder (Swiss/gang, BTAT insert)'], [/^List 16250$/, 'List 16250 forming tap, HSS-Co'], [/\s*·\s*Grades:\s*([\w-]+(?:,\s*[\w-]+)*)/, (m, g) => ' · grade ' + g.split(/,\s*/).join(' / ')]];
export const nice = s => NICE.reduce((a, [r, w]) => a.replace(r, w), String(s ?? '')).trim();
export const geoName = t => nice(geoName0(t));
const geoName0 = t => { if (isMFDrill(t)) return 'XCMT-MF (multi-function drill insert)'; const tn = t.mode === 'tap' && tapName(t); if (tn) return tn; const short = s => s.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().slice(0, 48);
  let s = nice(t.series); if (t.grade) for (const g of t.grade.split(/[,/]\s*/)) s = s.split(g).join(' ');
  const n0 = short(s.replace(/\b(turning|parting|grooving|threading|milling|drilling|insert)?\s*grade\b/gi, ' ').replace(/\s*[—–-]\s*$/, '').replace(/^\s*[—–-]\s*/, ''));
  const n = n0.replace(/[\s,;:/]+$/, '');
  if (n && !/(&|,|\band|\bor)$/i.test(n)) return n; const q = (t.series.match(/\(([^)]*)\)/) ?? [])[1], ty = (t.type ?? '').split(/\s+[—–-]\s+/)[0];
  return [ty ? ty.replace(/grade$/i, 'grades') : 'Grades', q].filter(Boolean).join(' · ').slice(0, 70); };
// Printed feed-per-tooth as a multiple of tool diameter (fzPerD). fz = multiplier × D, in the record's (= D's) length unit.
export const fzFromPerD = (p, d) => { const m = pick(p, 1); if (!m || !(d > 0)) return null; const f = x => +x.toPrecision(3);
  const lo = p.start == null && p.value == null && m.min != null, r = pick(p, d); if (lo) r.def = r.min; r.basis = `MFR FORMULA (${f(lo ? m.min : m.def)}×D)` + (lo ? `, LOW END of printed ${f(m.min)}–${f(m.max)}×D` : '') + (m.min != null && p.start != null ? ` · printed ${f(m.min)}–${f(m.max)}×D` : ''); r.formula = true; return r; };
// Row preference for a picked material (default selection only; printed text only, no judgment of values).
// 0 = row text names the material class, 1 = neutral, 2 = row text names a different class.
const ALLOY_IDS = /^(p-alloy|4140|4340)/, ALLOY = /alloy|\b4[13]\d\d\b|CrMo|CrNiMo|\bSCM|\bSNCM/i, NONALLOY = /non.?alloy|unalloy|free.?(machin|cut)|\bmild\b|carbon steel|structural/i;
const AUST = /austenit|\b05\.2|\bM1\b|\bM1\.|\b30[1-9]L?\b|\b31[0-9]L?\b/i, NONAUST = /ferrit|martensit|duplex|precipitation|\b05\.[13]|\b4[0-4]\d\b(?!\s*(HB|HV|HRC|N))/i;
// Thread turning: feed per rev = thread pitch (inches). TPI or metric pitch in mm.
export const threadPitchIn = (v, u) => !(v > 0) ? null : u === 'mm' ? v / 25.4 : 1 / v;
// Material class table (data-driven): row text that names the right class (good) or a different class (bad) for a picked material.
const STEEL_OTHER = 'stainless|cast iron|alumin|titan|nickel';
export const MAT_CLASS = [
  [/^(p-alloy|4140|4340)/, /\b4xxx\b|\b4[13]xx\b|alloy|\b4[13]\d\d\b|CrMo|CrNiMo|\bSCM|\bSNCM/i, new RegExp(`non.?alloy|unalloy|free.?(machin|cut)|\\bmild\\b|carbon steel|tool steel|die steel|mou?ld steel|${STEEL_OTHER}`, 'i'), /heat.?treat|quench|temper|Verg[uü]t/i],
  [/^(p20|h13)/, /tool steel|die steel|mou?ld|\bP20\b|\bH13\b|1\.23\d\d|SKD/i, new RegExp(`carbon steel|\\bmild\\b|non.?alloy|unalloy|free.?(machin|cut)|structural|${STEEL_OTHER}`, 'i')],
  [/^d2/, /\bD2\b|1\.2379|SKD ?11|X153CrMoV12|high[- ]chrom|D2\s*[-–]\s*D7|12\s*%\s*Cr/i, new RegExp(`carbon steel|\\bmild\\b|non.?alloy|unalloy|free.?(machin|cut)|structural|tool steel|die steel|mou?ld|\\bH13\\b|\\bP20\\b|\\bA2\\b|${STEEL_OTHER}`, 'i')],
  // Preference for 1030/1040/1045/1050 and "medium carbon" is carbonBand() in matPref, not this regex.
  // The 10xx token stays so matBad's strip-and-retest does not newly reject a row whose only class token is a grade number in an insert code.
  [/^p-med/, /medium[- ]carbon|med\.?\s*carbon|\b10(?:30|35|40|45|50|55)\b|\b10L50\b|\bS45C\b|\bCk45\b|\bC45\b/i, new RegExp(`tool steel|die steel|mou?ld|\\bmild\\b|low.?carbon|${STEEL_OTHER}`, 'i')],
  [/^p-mild/, /\bmild\b|low.?carbon|non.?alloy|unalloy|carbon steel|structural|\b10[1-4]\d\b|A36/i, new RegExp(`tool steel|die steel|mou?ld|hardened|${STEEL_OTHER}`, 'i')],
  [/^ti64/, /Ti-?6Al|titanium alloy|\balloy|α.?β|alpha.?beta|grade 5/i, /pure titan|commercially pure|\bCP\b|unalloy|\bgrade [1-4]\b/i],
  [/^in718/, /nickel alloy|inconel|\b718\b|Ni.?based|super ?alloy/i, /titan|cobalt|pure nickel|nickel 20[01]/i],
  [/^ss400/, /ferrit|martensit|\b4[0-4]\d\b/i, /austenit|\b30\d|\b31\d|duplex/i],
  [/^ss17-4/, /precipitation|17-?4|\bPH\b/i, /austenit|ferrit/i],
  [/^al6061/, /wrought|\b6061\b|\b6xxx\b/i, /(?!)/],
  [/^al70(75|50)/, /wrought|\b7xxx\b/i, /(?!)/], // a row naming 7075/7050 is 'named' (tier 0); a wrought-aluminum row is the shared class row (tier 2)
  [/^brass/, /brass|free.?cutting copper|Cu-?Zn|copper[- ]zinc/i, /(?!)/]]; // brass rows (and free-cutting copper alloy rows) are C360's class rows; bronze/copper-only rows are a near match in no-brand numbers only // 6061 is a wrought alloy: rows naming wrought aluminum are its class rows; nothing is rejected
// HRB -> HB (standard table, DERIVED for matching only).
const HRB_HB = [[60, 107], [70, 125], [75, 137], [80, 150], [85, 163], [90, 185], [95, 210], [100, 240]];
const hrbToHb = b => { const T = HRB_HB; if (b <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (b <= T[i][0]) { const [a, x] = T[i - 1], [c, y] = T[i]; return x + (y - x) * (b - a) / (c - a); } return T.at(-1)[1]; };
export const hardnessBand = text => { const s = String(text ?? ''), m = s.match(/(≤|<=|<|up to|max\.?)?\s*(\d+)(?:\s*[-–~]\s*(\d+))?\s*HRB\b/i);
  if (m) return m[1] && !m[3] ? [0, hrbToHb(+m[2])] : [hrbToHb(+m[2]), hrbToHb(+(m[3] ?? m[2]))]; return hardnessHB(s); };
// 2 when the row's printed hardness band cannot be the picked material's (HB/HRC/HRB).
const hbOff = (m, s) => { if (!m?.hb) return false; const h = hardnessBand(s); return !!h && !(h[0] <= m.hb[1] && h[1] >= m.hb[0]); };
export const matPrefOld = (id, c) => { const s = [c.label, c.sourceGroup, c.subgroup, c.material].filter(Boolean).join(' ');
  if (ALLOY_IDS.test(id ?? '')) return NONALLOY.test(s) ? 2 : ALLOY.test(s) ? 0 : 1;
  if (id === 'ss304' || id === 'ss316') return AUST.test(s) && !NONAUST.test(s) ? 0 : NONAUST.test(s) ? 2 : 1;
  return 1; };
export const matBad = (m, c) => { const s = [c.label, c.sourceGroup, c.subgroup, c.material].filter(Boolean).join(' ').replace(/\([^)]*not transcribed[^)]*\)/gi, ''), k = MAT_CLASS.find(([r]) => r.test(m?.id ?? ''));
  return hbOff(m, s) || !!k && k[2].test(s) && !k[1].test(s.replace(k[2], '')) && !k[3]?.test(s) || (m?.id === 'ss304' || m?.id === 'ss316') && NONAUST.test(s) && !AUST.test(s)
  // 316 is not a PH grade: Sandvik "Austenitic, cast: PH-hardened — CMC 15.22, 330 HB" is never a generic 316 parting/turning row (ME, Dec 8).
  || m?.id === 'ss316' && /PH[- ]hardened|\b15\.22\b/i.test(s); };
// Printed row text. Decimal commas (0,25) and dashes are normalized so carbon windows compare as 0.25.
export const rowBits = c => [c?.label, c?.sourceGroup, c?.subgroup, c?.material].filter(Boolean).join(' ');
const normCarbon = s => String(s ?? '').replace(/(\d),(\d)/g, '$1.$2').replace(/[–—−]/g, '-').replace(/…/g, '...').replace(/[\u2009\u202f\u00a0]/g, ' ');
// 'low' = the maker printed this row for low-carbon / mild / 1018 / A36 / ≤0.25% C (a combined "low & medium" row still counts: it names low-carbon).
// 'med' = medium- or high-carbon only (1030/1040/1045/1050, "medium carbon", "high carbon", 0.25–0.55% C, >0.55% C). Not a mild row.
// '' = no carbon split named. Strength numbers (Rm 1050, 1050 HB) are not grades.
export function carbonBand(text) {
  const s = normCarbon(text);
  // Dormer WMG p.7: P2.2 is "containing <0.55%C" (1026–1055); P2.1 is "<0.25%C". Treat the 0.55 window as medium when the 0.25 window is not also printed.
  if (/containing\s*<\s*0\.55\s*%\s*C/i.test(s) && !/containing\s*<\s*0\.25/.test(s)) return 'med';
  const low = /\blow[- ]carbon|\blow\s*&\s*medium\s+carbon|\blow\s+and\s+medium\s+carbon|\bmild\b|\b1018\b|\bA36\b|(?:≤|<=|<)\s*0\.25\b|(?:≤|<=|<)\s*0\.30?\b(?!\d)|0\.1\d?\s*(?:-|\.{3}|to)+\s*0\.25\b/i.test(s);
  if (low) return 'low';
  const bare = s.replace(/\b(?:hb|hrc|hrb|hv|rm)\s*\d+(?:\.\d+)?/gi, ' ').replace(/\b\d+(?:\.\d+)?\s*(?:hb|hrc|hrb|hv|rm|mpa|n\/mm²?)\b/gi, ' ');
  const words = /medium[- ]carbon|med\.?\s*carbon|meduim\s*carbon|high[- ]carbon|(?:≥|>=|>)\s*0\.25\b|(?:≥|>=|>)\s*0\.30?\b(?!\d)|0\.25\s*(?:-|\.{3}|to)+\s*0\.55\b|0\.55\s*(?:-|\.{3}|to)+\s*0\.8\d?\b|(?:≥|>=|>)\s*0\.55\b|about\s*0\.45\s*%\s*c/i.test(bare);
  // A bare 1045/1050 counts only in steel wording. "320 | 1080" on a cast row is a strength, not AISI 1080.
  const grades = /steel|carbon|\baisi\b/i.test(s) && /(?<![\w.])10(?:30|35|40|45|50|55|60|65|70|75|80|84|95)\b|\b10l50\b|\bS45C\b|\bCk45\b|\bC45\b/i.test(bare);
  const range = /\b1030\s*-\s*1095\b/i.test(bare);
  return words || grades || range ? 'med' : '';
}
// A medium/high-carbon row used for mild steel. Shown only with mildCarbonNote (same warn style as a 303 row on 304).
export const medForMild = c => carbonBand(rowBits(c)) === 'med';
export function mildCarbonNote(m, c, tool) {
  if (m?.id !== 'p-mild' || !c || !medForMild(c)) return '';
  const maker = c.source?.manufacturer || 'The maker';
  const named = String(c.sourceGroup || c.label || '').replace(/\s+/g, ' ').trim();
  const hasLow = !!tool?.conditions?.some(x => x !== c && carbonBand(rowBits(x)) === 'low' && (x.sfm || x.feed || x.printed) && x.status !== 'shop-proven');
  const tail = hasLow ? 'A low-carbon / 1018 / A36 row is on this tool; pick it under Conditions.' : `${maker} prints no low-carbon / 1018 / A36 row for this tool here.`;
  return `${maker} prints this for medium- or high-carbon steel, not 1018/A36. Row: “${named}”. ${tail}`;
}
// Alloy-steel ids: a non-alloy row is a fallback only (1), never preferred over an alloy row (0).
// Mild steel: a printed low-carbon / 1018 / A36 / ≤0.25% C row is 0. A medium/high-carbon row keeps its other score (often 0, because the words "carbon steel" match) so it is not replaced by an unrelated class. dropMedWhenLow() is what makes the low-carbon row win.
export const matPref = (id, c, m = { id }) => { const s = [c.label, c.sourceGroup, c.subgroup, c.material].filter(Boolean).join(' ');
  if (id === 'ss304' || id === 'ss316') return AUST.test(s) && !NONAUST.test(s) ? 0 : NONAUST.test(s) ? 2 : 1;
  if (matBad(m, c)) return 2;
  if (id === 'p-mild' && carbonBand(s) === 'low') return 0;
  if (id === 'p-med' && carbonBand(s) === 'low') return 2;
  if (id === 'p-med' && (carbonBand(s) === 'med' || /\b10(?:30|35|40|45|50|55)\b|medium[- ]carbon/i.test(s))) return 0;
  if (ALLOY_IDS.test(id ?? '') && NONALLOY.test(s) && !ALLOY.test(s.replace(new RegExp(NONALLOY.source, 'gi'), ''))) return 1; const k = MAT_CLASS.find(([r]) => r.test(id ?? '')); return k && k[1].test(s) ? 0 : 1; };
// When this material is mild steel and the candidate rows include one the maker printed for low-carbon / 1018 / A36 / ≤0.25% C, drop medium- and high-carbon rows. If none of those low-carbon rows are in the set, the medium/high row stays and the card warns.
export const dropMedWhenLow = (rows, id) => {
  if (id !== 'p-mild' || !rows?.some(c => carbonBand(rowBits(c)) === 'low')) return rows ?? [];
  const kept = rows.filter(c => carbonBand(rowBits(c)) !== 'med');
  return kept.length ? kept : rows;
};
// Published diameter range of a tool in inches: [min, max] from diameters_in/mm, feed.byDiameter keys or feed.bands. null if none printed.
export const sizeRange = t => { const v = [];
  (t.diameters_in ?? []).forEach(x => v.push(+x)); (t.diameters_mm ?? []).forEach(x => v.push(x / 25.4));
  for (const c of t.conditions ?? []) { const f = c.feed, k = f?.unit === 'mm' ? 1 / 25.4 : 1; if (!f) continue;
    if (f.byDiameter) Object.keys(f.byDiameter).forEach(x => v.push(parseFloat(x) * k));
    if (f.bands) f.bands.forEach(([a, b]) => v.push(a * k, b * k)); }
  const ok = v.filter(x => x > 0 && isFinite(x)); return ok.length ? [Math.min(...ok), Math.max(...ok)] : null; };
export const inRange = (r, d) => !r || !(d > 0) ? null : d >= r[0] - 1e-6 && d <= r[1] + 1e-6;
// Tapered pipe threads (NPT/NPTF/BSPT/Rc). A taper tap only cuts a taper thread and vice versa.
export const isTaperThread = s => /\bNPTF?\b|\bBSPT\b|\bRc ?\d|\bpipe taper/i.test(s ?? '');
// One picker name per brand. Kyocera SGS (solid carbide, ex-SGS Tool) stays separate from Kyocera (indexable inserts).
const BRAND_ALIAS = { iscar: 'Iscar', 'sumitomo': 'Sumitomo Electric Hardmetal', 'sumitomo electric': 'Sumitomo Electric Hardmetal', 'sumitomo electric hardmetal': 'Sumitomo Electric Hardmetal',
  sgs: 'Kyocera SGS', 'kyocera sgs': 'Kyocera SGS', mitsubishi: 'Mitsubishi Materials', 'mitsubishi materials': 'Mitsubishi Materials', korloy: 'Korloy', fraisa: 'Fraisa' };
export const brandName = b => BRAND_ALIAS[String(b ?? '').trim().toLowerCase()] ?? b;
// Threading feed = RPM × lead (in/rev). A machine max threading feed (IPM) caps RPM at max/lead. 200 IPM is a shop rule of thumb, not manufacturer data.
export const threadFeed = ({ rpm, lead, maxIpm }) => { const ipm = rpm * lead;
  if (maxIpm > 0 && ipm > maxIpm) return { rpm: maxIpm / lead, ipm: maxIpm, capped: true, high: false };
  return { rpm, ipm, capped: false, high: !(maxIpm > 0) && ipm > 200 }; };
// Printed thread pitch range in a row label, e.g. 'pitch 1,5–5,0 mm' -> [1.5, 5] (mm). null if none printed.
export const pitchRangeOf = c => { const m = `${c.label ?? ''} ${c.operation ?? ''}`.match(/pitch\s*(\d+(?:[.,]\d+)?)\s*[–-]\s*(\d+(?:[.,]\d+)?)\s*mm/i);
  return m ? [parseFloat(m[1].replace(',', '.')), parseFloat(m[2].replace(',', '.'))] : null; };
export const pitchCovers = (c, pIn) => { const r = pitchRangeOf(c); if (!r || !(pIn > 0)) return null; const mm = pIn * 25.4; return mm >= r[0] - 1e-6 && mm <= r[1] + 1e-6; };
// When two picker lines would read the same, add the printed page and the first insert designation (+count) so each line is distinct.
export const distinctName = (name, t, dup) => { if (!dup) return name; const pg = (String(t.series).match(/\((p\.\s*\d+)\)/) ?? [])[1];
  const ins = t.ins ? `${String(t.ins[0]).replace(/^\S+\s+(?=\S)/, m => String(t.series).startsWith(m.trim()) ? '' : m)}${t.ins[1] > 1 ? ` +${t.ins[1] - 1}` : ''}` : null;
  return [name, pg, ins].filter(Boolean).join(' · '); };
// Records that print only a range (no start): every mode starts at the LOW end (labeled 'using low end').
export const lowEnd = r => r && /^MIDPOINT/.test(r.basis ?? '') && r.min != null ? { ...r, def: r.min, basis: 'LOW END of manufacturer range (no stated start)' } : r;
// Drill ranking: stated coolant matches the selected one first, unstated next, other coolant after; specials (flat bottom, spade, counterbore) after standard twist drills.
export const GUN = /gun.?drill|SUMOGUN/i, isGun = t => t.mode === 'drill' && GUN.test(`${t.series} ${t.type ?? ''}`);
export const DRILL_SPECIAL = /\bT-A\b|gun.?drill|SUMOGUN|flat.?bottom|\bFBD|spade|counterbor|chamfer|step drill/i;
export const drillRank = (t, cool) => (!t.cl?.length ? .1 : t.cl.includes(cool) ? 0 : cool === 'flood' && t.cl.includes('through') ? .3 : .2) /* through-only drill under Flood ranks behind flood-OK and no-coolant-stated drills */ + (DRILL_SPECIAL.test(`${t.series} ${t.type ?? ''}`) ? 3 : 0) /* specials tier: behind every twist drill in the same data-at-size tier (tiers are 20 apart) */;
// Range text: when the app filled the start (low end / midpoint), print 'min–max · using …' instead of a fake 'min – start – max'.
export const rangeText = (p, dp) => !p ? '' : p.min == null ? p.def.toFixed(dp) : p.max == null ? `min ${p.min.toFixed(dp)} (mfr gives minimum only)` : /^LOW END/.test(p.basis ?? '') ? `${p.min.toFixed(dp)}–${p.max.toFixed(dp)} · using low end` : /^MIDPOINT/.test(p.basis ?? '') ? `${p.min.toFixed(dp)}–${p.max.toFixed(dp)} · using midpoint` : `${p.min.toFixed(dp)} – ${p.def.toFixed(dp)} – ${p.max.toFixed(dp)}`;
// Drill: diameter spans (inches) where a record prints SFM + feed, per ISO group: [[iso, lo, hi], ...]. Range/formula feeds cover the tool's stated size range.
// A printed row diameter in the label, e.g. 'DC ø13~ø15.5' (mm), in inches with a small tolerance.
export const labelDia = c => { const m = String(c.label ?? '').match(/ø\s*([\d.]+)\s*[~–-]\s*ø?\s*([\d.]+)/); return m ? [m[1] / 25.4 - 1e-4, m[2] / 25.4 + 1e-4] : null; };
export function drillSpans(t) { const out = new Set(), sr = sizeRange(t), toIn = (v, u) => (u === 'mm' ? v / 25.4 : v), r4 = x => Math.round(x * 1e4) / 1e4;
  for (const c of t.conditions) { const f = c.feed; if (c.status === 'shop-proven' || (!c.sfm && !c.printed?.byDiameter)) continue; const u = f?.unit ? toIn(1, f.unit) : 1, add = (a, b) => out.add(JSON.stringify([c.iso, r4(a), r4(b)]));
    if (f?.bands) f.bands.forEach(([a, z]) => add(a * u - 1e-4, z * u + 1e-4));
    else if (f?.byDiameter) Object.keys(f.byDiameter).forEach(k => add(toIn(+k, f.unit) - 0.02, toIn(+k, f.unit) + 0.02));
    else if (c.printed?.byDiameter) Object.keys(c.printed.byDiameter).forEach(k => add(toIn(+k, c.printed.unit) - 0.02, toIn(+k, c.printed.unit) + 0.02));
    else if (f?.range && labelDia(c)) add(...labelDia(c));
    else if ((f?.range || c.fzPerD) && sr) add(sr[0] - 1e-4, sr[1] + 1e-4);
    else if (c.fzPerD) add(0, 99); } // a plain range with no printed diameter does not count as data at a size
  return [...out].map(s => JSON.parse(s)); }
export const dataAt = (t, d, iso) => !!t.dd?.some(([i, a, b]) => (!iso || i === iso || i === '*') && d >= a && d <= b);
// Tier: 0 data at the entered Ø, 1 published size range covers it, 2 the rest (coolant/specials order stays inside a tier).
export const drillTier = (t, d, iso) => !d ? 0 : dataAt(t, d, iso) ? 0 : inRange(t.dr, d) ? 1 : 2;
// Printed row diameter (field diameterRange {min,max,unit} or label 'DC ø13~ø15.5' mm), inches. A row that excludes the entered Ø is never auto-picked.
export const rowDia = c => {
  if (c.diameterRange) return [c.diameterRange.min, c.diameterRange.max].map(x => c.diameterRange.unit === 'mm' ? x / 25.4 : x);
  const r = labelDia(c); if (r) return r;
  const L = String(c.label || ''), up = L.match(/ø\s*([\d.]+)\s*[~–-](?!\s*ø?\s*\d)/), dn = L.match(/(?:^|[^\d.])[~–]\s*ø\s*([\d.]+)/); // open-ended 'ø50~' / '~ø12' (mm)
  return up ? [up[1] / 25.4 - 1e-4, 99] : dn ? [0, dn[1] / 25.4 + 1e-4] : null;
};
export const rowExcludes = (c, d) => { const r = rowDia(c); return !!r && d > 0 && !(d >= r[0] - 1e-4 && d <= r[1] + 1e-4); };
// Tool life the SOURCE states for a speed (field toolLife, or printed text like 'vc calculated for 15 min tool life'). null when not stated; never assumed.
export const toolLifeOf = c => { if (!c) return null; if (c.toolLife > 0) return +c.toolLife;
  const m = [c.note, c.coolantNote, c.source?.notes].filter(Boolean).join(' ').match(/(\d+(?:\.\d+)?)\s*min(?:utes?)?\.?\s*(?:of\s*)?tool\s*life|tool\s*life\s*(?:of\s*|T\s*=\s*|=\s*)?(\d+(?:\.\d+)?)\s*min/i);
  return m ? +(m[1] ?? m[2]) : null; };
// Override classification for a tapped SFM / feed box. p = picked spec {min,max,def}; eps = "same value" tolerance; dp = display decimals.
// 'mfr' = unchanged; 'within' = inside manufacturer's published range (amber); 'out' = YOUR VALUE, NOT MANUFACTURER (red).
export function classifyOverride(v, p, eps = 0, dp = 0) {
  // eps only decides "same as the mfr default". Range limits are compared exactly (unrounded), never widened by eps,
  // and printed rounded INWARD (min up, max down) so every value inside the printed range really is inside the maker's range.
  const f = x => x.toFixed(dp), k = 10 ** dp, up = x => f(Math.ceil(x * k - 1e-9) / k), dn = x => f(Math.floor(x * k + 1e-9) / k), t = 1e-9;
  const r = (state, side, label, note = '') => ({ state, side, label, note });
  if (!p || v == null || !isFinite(v) || Math.abs(v - p.def) <= eps) return r('mfr', null, '');
  if (p.min != null && p.max == null) { // min-only
    if (v < p.min - t) return r('out', 'below', 'YOUR VALUE, NOT MANUFACTURER', `below mfr minimum (${up(p.min)})`);
    return r('within', null, `Adjusted, at/above mfr minimum ${up(p.min)}`, v > p.min * 1.25 ? 'mfr minimum only, no upper limit published' : ''); }
  if (p.min != null && p.max != null && p.max > p.min) { const rg = `${up(p.min)}–${dn(p.max)}`;
    if (v >= p.min - t && v <= p.max + t) return r('within', null, `Adjusted, within mfr range ${rg}`);
    const side = v > p.max ? 'above' : 'below'; return r('out', side, 'YOUR VALUE, NOT MANUFACTURER', `${side} mfr range (${rg})`); }
  const n = p.def, side = v > n ? 'above' : 'below'; // single number
  if (Math.abs(v - n) <= Math.abs(n) * 0.2 + eps) return r('within', null, `Adjusted from mfr value ${f(n)}`);
  return r('out', side, 'YOUR VALUE, NOT MANUFACTURER', `${side} mfr value (${f(n)}) by more than 20% (20% is a rule of thumb, not a manufacturer limit)`);
}
// DOC/WOC override classification. Makers print DOC/WOC mostly as a suggested MAXIMUM (p = {max}), sometimes a range (p = {min,max}).
// Compare in one unit (fraction of D, or ×D); fmt prints the mfr number in the unit the app shows. p null = not manufacturer-published.
export const engFrac = (v, unit, d) => unit === 'pct' ? v / 100 : unit === 'in' ? (d ? v / d : NaN) : v; // pct | in | xd -> fraction of D
export function classifyEng(v, p, eps = 1e-4, fmt = x => String(x)) {
  const r = (state, side, label, note = '') => ({ state, side, label, note });
  if (!p || p.max == null || v == null || !isFinite(v)) return null;
  const def = p.def ?? p.max; if (Math.abs(v - def) <= eps) return r('mfr', null, '');
  if (p.min != null && p.max > p.min) { const rg = `${fmt(p.min)}–${fmt(p.max)}`;
    if (v >= p.min - eps && v <= p.max + eps) return r('within', null, `Adjusted, within mfr range ${rg}`);
    const side = v > p.max ? 'above' : 'below'; return r('out', side, 'YOUR VALUE, NOT MANUFACTURER', `${side} mfr range (${rg})`); }
  if (v <= p.max + eps) return r('within', null, `Adjusted, within mfr max ${fmt(p.max)}`);
  return r('out', 'above', 'YOUR VALUE, NOT MANUFACTURER', `above mfr max (${fmt(p.max)})`);
}

// End geometry of a milling tool from printed series/type text: 'ball' | 'bull' (corner radius) | 'square' | null (unknown or more than one named).
export const endGeom = t => { const s = `${t?.series ?? ''} ${t?.type ?? ''}`, g = [/ball/i.test(s) && 'ball', /corner.?rad|bull.?nose|\bradius\b|toroid/i.test(s) && 'bull', /square|flat.?end/i.test(s) && 'square'].filter(Boolean); return g.length === 1 ? g[0] : null; };
// The tool's own records must name this material (same ISO group or the material by name) before any estimate is offered.
// Materials with a class rule (alloy steel, tool steel, Ti alloy, nickel alloy, ...) need a row naming that class (e.g. Ti rows never qualify Inconel 718); others need a row in the same ISO group.
export const ownNames = (t, m) => { const k = MAT_CLASS.find(([r]) => r.test(m?.id ?? ''));
  return !!t?.conditions?.some(c => { if (m?.id === 'p-mild' && medForMild(c)) return false; if (matchMat(m, c) === 'named') return true; if (!c.iso || c.iso === '*' || c.iso !== m.iso || matBad(m, c)) return false;
    const s = [c.label, c.sourceGroup, c.subgroup, c.material].filter(Boolean).join(' '); return !k || k[1].test(s) || !!k[3]?.test(s); }); };
// A tool counts as "has data" for a material only when one manufacturer record carries both SFM and feed (tap: SFM) for its ISO group —
// the same test the series list ranks by (fullIsos). Rows with only a speed table or only a feed table are not usable on their own.
export const brandUsable = (t, m, onlyData = true) => { if (m && !(t.mats.includes(m.id) || t.isos.includes(m.iso) || t.isos.includes('*'))) return false;
  if (onlyData && m?.id && t.nm?.includes(m.id)) return false; // ISO group has data, but no row fits this material
  return !onlyData || !m?.iso || (t.fullIsos ?? []).some(x => { x = x.replace('~', ''); return x === '*' || x === m.iso; }); };
// Turning: a tool whose record holds a speed-only table (by material group) and a feed-only insert table ('all materials')
// from DIFFERENT catalog pages gets paired rows. Each paired row keeps both sources (source = speed page, feedSource = feed page)
// and is flagged paired, so the UI never shows it as one manufacturer row. Same tool record only; never across tools or brands.
// Rows tagged `review` (printed columns not yet confirmed against the page) are held back: the loaded copy keeps the row's
// label/material/page so the card can say "Check catalog", but drops every number, so no speed or feed is ever read from it.
// Row positions stay the same, so saved condition indices still point at the same rows.
const REVIEW_DROP = ['sfm', 'feed', 'printed', 'ap', 'ae', 'apx', 'aex', 'fzPerD'];
export const holdReview = t => !t?.conditions?.some(c => c.review) ? t
  : { ...t, conditions: t.conditions.map(c => c.review ? Object.fromEntries(Object.entries(c).filter(([k]) => !REVIEW_DROP.includes(k))) : c) };
const pageOf = s => `${s?.url ?? ''}|${s?.page ?? ''}`;
export const withPairs = t => { const cs = t.conditions ?? []; if (t.mode !== 'turn' || cs.some(c => c.paired)) return t;
  const S = cs.filter(c => c.sfm && !c.feed && c.iso && c.iso !== '*' && c.status !== 'shop-proven' && turnOpOf(t, c) !== 'Thread'),
    F = cs.filter(c => c.feed && !c.sfm && c.status !== 'shop-proven' && turnOpOf(t, c) !== 'Thread'); if (!S.length || !F.length) return t;
  const add = []; for (const s of S) for (const f of F) { if ((f.iso !== '*' && f.iso !== s.iso) || pageOf(s.source) === pageOf(f.source)) continue;
    add.push({ ...f, label: `${s.label} · speed table + feed ${f.insert ?? f.label.replace(/\s*\(.*$/, '')}`, iso: s.iso, subgroup: s.subgroup, sourceGroup: s.sourceGroup, materials: s.materials, material: s.material,
      sfm: s.sfm, coolant: s.coolant ?? f.coolant, operation: s.operation ?? f.operation, status: s.status === f.status ? s.status : 'derived', source: s.source, feedSource: f.source, feedLabel: f.label, paired: true }); }
  return add.length ? { ...t, conditions: [...cs, ...add] } : t; };
// Picker's data rank for one tool (the tool list greys rank 2 as 'no data for this material'). Shared by app.js and the audit.
// Why a tool has no usable row for this material: the honest label for the tool list.
export const noDataWhy = (t, mid, iso) => { const has = a => !(mid && t.nm?.includes(mid)) && (a ?? []).some(i => !iso || i === iso || i === '*');
  const sp = has(t.speedIsos), fd = has(t.feedIsos);
  return sp && !fd ? 'speed only, no feed printed' : fd && !sp ? 'feed only, no speed printed' : sp && fd ? 'speed and feed on separate rows' : 'no data for this material'; };
const PARTIAL_WHY = ['feed only, no speed printed', 'speed only, no feed printed'];
// Brand or tool-list label when every reason is the same partial-data phrase. '' when any tool has a full row, or the reasons differ, or one is a real gap.
export const sharedPartial = whys => { const u = [...new Set(whys)]; return u.length === 1 && PARTIAL_WHY.includes(u[0]) ? u[0] : ''; };
// Placeholder when the listed tools are partial-data only (one phrase, or both phrases when the list mixes them).
export const partialListNote = whys => { const u = [...new Set(whys)]; if (!u.length || u.some(w => !PARTIAL_WHY.includes(w))) return ''; return u.length === 1 ? u[0] : 'feed only, no speed printed, or speed only, no feed printed'; };
export const dataRank = (t, mid, iso) => { if (mid && t.nm?.includes(mid)) return 2; const f = t.fullIsos || [], ok = i => !iso || i === iso || i === '*';
  return f.some(x => !x.includes('~') && ok(x)) ? 0 : f.some(x => ok(x.replace('~', ''))) ? 1 : 2; };
// Nearest standard metric twist-drill size (DIN 338 steps: 0.05 mm ≤3 mm, 0.1 mm ≤13 mm, 0.5 mm above). DERIVED common size, not manufacturer data.
export const commonDrillMm = mm => { if (!(mm > 0)) return null; const st = mm <= 3 ? 0.05 : mm <= 13 ? 0.1 : 0.5; return +(Math.round(mm / st) * st).toFixed(2); };
// Row has manufacturer numbers usable on their own (same rule as index fullIsos), and matches this material (not a wrong class / hardness).
export const rowUsable = (t, c) => (c.printed || c.sfm && (c.feed || t.mode === 'tap' || t.mode === 'turn' && turnOpOf(t, c) === 'Thread')) && c.status !== 'shop-proven';
export const matRowOk = (m, c) => !!matchMat(m, c) && !matBad(m, c);
// ---- Indexable cutter bodies (INDEXABLE-DESIGN.md). Kill switch: set INDEXABLE_ON = false (or open the app with ?indexable=0).
// Only tools that carry printed `bodies` and only when a printed body diameter is chosen take this path; every other tool is untouched.
export const INDEXABLE_ON = true;
export const INDEXABLE_DRILL_FAMILIES = []; // indexable-drill hard stop is built but enabled for no family until the max depth is cited (Sandvik 880 stays off)
const inchOf = v => v ? (v.unit === 'mm' ? v.value / 25.4 : v.value) : null;
export const bodyDc = b => inchOf(b.dc);
export const bodyDias = t => (t?.bodies ?? []).map(b => +bodyDc(b).toFixed(4));
export const bodyAt = (t, dIn) => !(dIn > 0) ? null : (t?.bodies ?? []).find(b => Math.abs(bodyDc(b) - dIn) < 5e-3) ?? null;
const wocKey = (o, woc) => Object.keys(o ?? {}).find(k => Math.abs(+k - woc) < 1e-6);
// Pair one printed speed row (vc-by-grade) with one printed feed row (insert-selection): same SMG subgroup, the SAME grade, the exact ae/D column.
// Nothing is borrowed: fz is printed only for the insert's own grade, so any other grade gets fz = null ("No data").
export function indexablePair(t, feedRow, grade, woc) {
  const vc = (t?.conditions ?? []).find(c => c.kind === 'vc-by-grade' && c.subgroup === feedRow.subgroup && c.grade === grade && Math.abs(c.woc - woc) < 1e-6 && c.sfm) ?? null;
  const k = grade === feedRow.grade ? wocKey(feedRow.feed?.byWoc, woc) : null, raw = k != null ? feedRow.feed.byWoc[k] : null;
  const fz0 = raw == null ? null : typeof raw === 'number' ? raw : pick(raw)?.def ?? null, fz = fz0 == null ? null : feedRow.feed.unit === 'mm' ? fz0 / 25.4 : fz0;
  return { vc, sfm: vc ? pick(vc.sfm)?.def ?? null : null, fz, fzWhy: fz != null ? null : grade !== feedRow.grade ? 'grade' : 'woc' };
}
export const indexableWocs = feedRow => Object.keys(feedRow?.feed?.byWoc ?? {}).map(Number).sort((a, b) => b - a);
// RPM = SFM x 3.82 / Dc, hard-capped by the printed cutter max rpm and the machine max; IPM = RPM x inserts installed x fz (fz unchanged when fewer are installed).
export function millIndexable({ sfm, body, inserts, fz, woc, ap, maxRpm, maxHp, iso }) {
  const dc = bodyDc(body), want = rpm(sfm, dc); let r = want, cappedBy = null;
  for (const [v, by] of [[body.maxRpm, 'cutter'], [maxRpm, 'machine']]) if (v > 0 && r > v) { r = v; cappedBy = by; }
  const n = Math.min(Math.max(1, Math.floor(inserts || body.z)), body.z), ae = woc * dc;
  let feed = fz != null ? r * n * fz : null, hp = feed != null ? feed * ae * ap * (UNIT_HP[iso] ?? 1) : null, hpCapped = false;
  if (maxHp && hp > maxHp) { feed *= maxHp / hp; hp = maxHp; hpCapped = true; }
  const apMax = inchOf(body.apMax);
  return { rpm: r, rpmWanted: want, cappedBy, sfmActual: r * dc / 3.82, inserts: n, fz, ipm: feed, hp, hpCapped, mrr: feed != null ? feed * ae * ap : null, ae, apMax, apWarn: apMax != null && ap > apMax + 1e-9 };
}
// Indexable drill depth hard stop: only for a family listed in INDEXABLE_DRILL_FAMILIES and a body with a printed maxDepth (xD).
export function drillDepthStop({ family, body, depth, d }) {
  if (!INDEXABLE_DRILL_FAMILIES.includes(family) || !body?.maxDepth || !(d > 0)) return { enabled: false, stop: false };
  const lim = body.maxDepth.value * d; return { enabled: true, stop: depth > lim + 1e-9, limit: lim };
}
