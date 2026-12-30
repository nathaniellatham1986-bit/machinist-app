import { MODES, migrate, forMode, upsertMachine, dedupeMachines, removeMachine, liveFrom, LATHE_TYPES, showMach, machLimits } from './recall.js';
import { enhance } from './combo.js';
import { estimate, borrowOther, ESTIMATES_ON, EST_MODES, RUNG3_ON, sizeTxt } from './estimate.js';
import { packTool, resolveFeed, genericQuote, ballQuote, hemQuote, hemRow, hemRadialLimit, printedAe, printedWocNote, thinIncluded, thinIncludedNote, preferFinish, radialCovers, thinNote, COAT_LABEL, substrateOf, noRowLine, matchPart, rowCutTag } from './fallback.js';
import { matBad, brandUsable, commonDrillMm, nice, compute, wocRescale, UNIT_HP, sulph303, medForMild, mildCarbonNote, dropMedWhenLow, dataAt, dataRank, withPairs, holdReview, noDataWhy, sharedPartial, partialListNote, drill, turn, tap, pick, coolModes, COOL_NAMES, shared303, printedAt, printedRun, matchMat, passOf, cutOf, turnOpOf, turnOpsOf, kindOf as kindOf0, isBallNose, ballEffDia, scallopHeight, INDEXABLE_ON, bodyAt, bodyDc, indexablePair, indexableWocs, millIndexable, tapTypeOf, boreLimit, gradeList, pickGrade, gradesOf, geoName, css, stickoutFactor, usedFzParts, torqueNeedNm, iprFromFz, fzFromPerD, matPref, threadPitchIn, inRange, isTaperThread, threadFeed, pitchCovers, distinctName, lowEnd, drillRank, isGun, isMFDrill, rangeText, classifyOverride, classifyEng, engFrac, drillTier, rowDia, rowExcludes, toolLifeOf, GRADE_ALIASES, resolveMatId } from './calc.js';
let PASSNOTE = ''; // Review3 #4: set when the chosen Pass has no rows for this tool
const $ = id => document.getElementById(id);
const J = u => fetch(u).then(r => r.json());
['matPick', 'brand', 'kind', 'tool', 'grade', 'cond', 'thr', 'dPick', 'recall', 'pB', 'pM', 'pS'].forEach(k => enhance($(k)));
const idx = await J('data/index.json');
const MM = 25.4, toIn = (v, u) => (u === 'mm' ? v / MM : v);
const spdK = u => (u === 'm/min' ? 3.2808 : 1);
// Lazy data: index.json lists every tool; a brand file is fetched only when one of its tools is picked.
const SUM = idx.files.flatMap(f => f.tools.map(t => ({ ...t, file: f.file, key: f.file + '#' + t.i })));
// Indexable bodies (kill switch: INDEXABLE_ON in calc.js, or ?indexable=0). Only index entries with printed bodies (bd) change.
const IXON = INDEXABLE_ON && new URLSearchParams(location.search).get('indexable') !== '0';
const BODY_KIND = { face: 'Face mill', shoulder: 'Shoulder mill', 'high-feed': 'High-feed mill', round: 'Round-insert mill', drill: 'Indexable drill' };
const kindOf = t => { const b = IXON && (t?.bk ?? t?.bodies?.[0]?.type); return b ? BODY_KIND[b] ?? kindOf0(t) : kindOf0(t); };
// Tool type filter: 'Ball nose' matches tools the maker names as ball ends (they stay under End mill too).
const kindHit = (t, kd) => !kd || (kd === 'Ball nose' ? isBallNose(t) : kindOf(t) === kd);
if (IXON) for (const t of SUM) if (t.bd?.length) Object.assign(t, { ps: t.bd, dr: [Math.min(...t.bd) - 5e-3, Math.max(...t.bd) + 5e-3], dd: (t.bIsos ?? []).flatMap(i => t.bd.map(x => [i, x - 5e-3, x + 5e-3])), fullIsos: t.bIsos ?? [] });
const DOCS = {};
const ensure = async key => { const f = key?.split('#')[0]; if (f && !DOCS[f]) { const d = await J('data/' + f); d.tools = d.tools.map(t => withPairs(holdReview(t))); DOCS[f] = d; } };
const toolBy = key => { if (!key) return null; const [f, i] = key.split('#'); return DOCS[f]?.tools[+i] ?? null; };
const realKey = () => $('grade').value.split('|')[0] || $('tool').value, curTool = () => toolBy(realKey());
const BASE = await J('data/_baseline.json').catch(() => ({ cells: [], coats: [], kinds: {} }));
const threads = await J('data/threads.json');
threads.threads.forEach((t, i) => $('thr').add(new Option(t.name, i)));
const q = new URLSearchParams(location.search), LIVE = q.get('live') !== '0'; // kill switch: ?live=0 hides and ignores live tooling
const R3ON = RUNG3_ON && q.get('r3') !== '0'; // kill switch: ?r3=0 disables other-maker fallback
// Units: values are kept in inches internally; metric only changes what is shown/typed.
let metric = false; const LEN = ['d', 'fD', 'so', 'apT', 'hd', 'bd', 'len'];
const UF = k => !metric ? 1 : LEN.includes(k) || k === 'fpt' ? 25.4 : k === 'sfm' ? 0.3048 : 1;
// Diameter accepts fractions typed as text: 3/4, 1-1/2, 1 1/2 (ME shop test, Dec 8).
const fracNum = s => { s = String(s ?? '').trim().replace(',', '.'); let m;
  if ((m = s.match(/^(\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)$/))) return +m[3] ? +m[1] + +m[2] / +m[3] : NaN;
  if ((m = s.match(/^(\d+)\s*\/\s*(\d+)$/))) return +m[2] ? +m[1] / +m[2] : NaN;
  return +s; };
const inV = k => (k === 'd' ? (fracNum($(k).value) || 0) : (+$(k).value || 0)) / UF(k);
const setIn = (k, x) => { $(k).value = x === '' || x == null ? '' : +(x * UF(k)).toFixed(k === 'sfm' ? 0 : k === 'fpt' ? (metric ? 4 : 5) : metric ? 3 : 4); };
const UL = () => metric ? 'mm' : 'in', uLen = (x, dp = 4) => metric ? (x * 25.4).toFixed(Math.max(dp - 2, 1)) + ' mm' : x.toFixed(dp) + ' in';
const uSp = x => metric ? Math.round(x * 0.3048) : Math.round(x), uFeed = (x, dp = 4) => metric ? (x * 25.4).toFixed(Math.max(dp - 1, 2)) : x.toFixed(dp), uIpm = (x, dp = 1) => metric ? Math.round(x * 25.4) : x.toFixed(dp);
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('fs.' + k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem('fs.' + k, JSON.stringify(v)) };
let mode = q.get('mode') || 'mill', defs = {};
const MATS = idx.materials, matSel = () => MATS.find(m => m.id === resolveMatId($('mat').value));
const austGrade = () => matSel()?.id === 'ss316' ? '316' : matSel()?.id === 'ss304' ? '304' : '';
$('matPick').add(new Option('Pick a material', ''));
for (const [k, n] of idx.materialGroups) { $('matPick').add(new Option(`${n}, any · ISO ${k}`, k));
  MATS.filter(m => m.iso === k).forEach(m => { $('matPick').add(new Option(`\u00a0\u00a0${m.name} · ISO ${k}`, k + ':' + m.id));
    for (const g of GRADE_ALIASES.filter(x => x.id === m.id)) { const o = new Option(`${g.grade} → ${m.name} · ${g.how === 'standard' ? 'standard class' : g.how === 'near' ? 'nearest printed class: cold-work tool steel (D2)' : g.how === 'alias' ? 'also called' : 'in maker tables'}`, `${k}:${m.id}#${g.grade}`); o.dataset.hideempty = '1'; $('matPick').add(o); } }); }
const syncPick = () => { $('matPick').value = $('iso').value + ($('mat').value ? ':' + $('mat').value : ''); };
const fillMat = () => { if (matSel() && matSel().iso !== $('iso').value) $('iso').value = matSel().iso; syncPick(); };
const isoOk = c => { const m = matSel(); if (m) return !!matchMat(m, c) && !matBad(m, c); // wrong class/hardness rows never match
  return !$('iso').value || c.iso === '*' || c.iso === $('iso').value; };
const hasData = c => c.sfm || c.feed || c.printed;
function feedAt(f, dIn) {
  if (!f) return null;
  if (f.range) return pick(f.range, toIn(1, f.unit));
  if (f.bands) { const u = toIn(1, f.unit), b = f.bands.find(([a, z]) => dIn >= a * u - 1e-4 && dIn <= z * u + 1e-4); return b ? pick({ value: b[2] }, u) : null; }
  if (f.byWoc) { const e = Object.entries(f.byWoc).find(([k]) => Math.abs(+k - frac.ae) < 0.005);
    return e ? pick(typeof e[1] === 'object' ? e[1] : { value: e[1] }, toIn(1, f.unit)) : null; }
  // nearest printed size within 0.02 in (micro drills print sizes closer than that: 0.7 mm and 1 mm are 0.012 in apart)
  let best = null, gap = 0.02; for (const [k, v] of Object.entries(f.byDiameter || {})) { const g = Math.abs(toIn(+k, f.unit) - dIn); if (g < gap) { gap = g; best = v; } }
  return best == null ? null : pick(typeof best === 'object' ? best : { value: best }, toIn(1, f.unit));
}
const fmt = rangeText;
// Machines
{ const d = dedupeMachines(LS.get('machines', [])); if (d.changed) { LS.set('machines', d.list);
  for (const md of MODES) { const v = LS.get('lastMachine:' + md, ''); if (v !== '' && d.map[+v] != null) LS.set('lastMachine:' + md, String(d.map[+v])); } } }
function machines() { const m = LS.get('machines', []); const sel = $('mach'); let cur = LS.get('lastMachine:' + mode, '');
  sel.length = 1; m.forEach((x, i) => { if (!showMach(x, mode, LIVE)) return; const L = machLimits(x, mode, LIVE); sel.add(new Option(L.live ? `${x.name} (${x.type}, live tooling, ${L.rpm || '?'} RPM, ${L.hp || '?'} HP, YOUR VALUES)` : `${x.name} (${x.type}, ${x.rpm || '?'} RPM, ${x.hp || '?'} HP${x.user ? ', YOUR VALUES' : x.preset ? ', builder spec' : ''})`, i)); }); if (![...sel.options].some(o => o.value !== '' && o.value === String(cur))) cur = sel.length === 2 ? sel.options[1].value : ''; sel.value = cur; if (sel.value === '') { MACHRPM = 0; setRpmLimit(); $('maxHp').value = ''; } else { const L = machLimits(m[sel.value], mode, LIVE); MACHRPM = +L.rpm || 0; setRpmLimit(); $('maxHp').value = L.hp || ''; } return m; }
const curLive = () => machLimits(LS.get('machines', [])[$('mach').value], mode, LIVE).live;
// Max RPM: the lower of the picked machine profile and the user's own Max RPM box (remembered on this phone).
var MACHRPM = 0; function MYRPM() { return +$('myRpm').value > 0 ? +$('myRpm').value : 0; }
function setRpmLimit() { const a = MACHRPM, b = MYRPM(); $('maxRpm').value = a && b ? Math.min(a, b) : (a || b || ''); }
function mineCaps() { return MYRPM() > 0 && (!MACHRPM || MYRPM() <= MACHRPM); }
const capLbl = (live) => mineCaps() ? `RPM capped at your max (${MYRPM()})` : live ? 'capped at live-tool max RPM (YOUR VALUE)' : 'capped at machine max RPM';
function noLimit() { return !$('mach').value && !MYRPM(); }
function applyMachine() { const m = LS.get('machines', [])[$('mach').value]; LS.set('lastMachine:' + mode, $('mach').value);
  const L = machLimits(m, mode, LIVE); MACHRPM = +L.rpm || 0; setRpmLimit(); $('maxHp').value = L.hp || ''; run(); }
$('mSave').onclick = () => { const n = $('mName').value.trim(); if (!n) return; const m = LS.get('machines', []);
  const r = { name: n, type: $('mType').value, rpm: +$('mRpm').value || null, hp: +$('mHp').value || null, thrIpm: +$('mThr').value || null };
  const lv = LIVE ? liveFrom({ type: r.type, on: $('mLive').checked, rpm: $('mLRpm').value, hp: $('mLHp').value, torque: $('mLTq').value, torqueU: $('mLTqU').value, holder: $('mLHold').value }) : null; if (lv) r.live = lv;
  if (PRE) { r.preset = PRE.ref; r.source = PRE.url; r.user = ['type', 'rpm', 'hp', 'thrIpm'].filter(k => r[k] !== PRE[k]); if (!r.user.length) delete r.user; }
  const u = upsertMachine(m, r); LS.set('machines', u.list); machines(); $('mach').value = u.index; applyMachine(); $('mAdd').open = false; };
$('mDel').onclick = () => { $('pB').value = ''; $('pB').onchange(); ['mName', 'mThr', 'mRpm', 'mHp', 'mLRpm', 'mLHp', 'mLTq', 'mLHold'].forEach(k => $(k).value = ''); $('mLive').checked = false; $('mType').value = 'mill'; liveUI(); };
function liveUI() { $('liveBox').hidden = !LIVE || !LATHE_TYPES.includes($('mType').value); $('liveF').hidden = $('liveBox').hidden || !$('mLive').checked; }
$('mType').addEventListener('change', liveUI); $('mLive').addEventListener('change', liveUI);
enhance($('mach'), { action: o => o.value === '' ? null : { label: '✕', title: 'Delete this saved machine', run: () => {
  const last = Object.fromEntries(MODES.map(md => [md, LS.get('lastMachine:' + md, '')])), r = removeMachine(LS.get('machines', []), +o.value, last);
  LS.set('machines', r.list); MODES.forEach(md => LS.set('lastMachine:' + md, r.last[md])); machines(); $('mach').value = r.last[mode]; applyMachine(); } } });
// Builder presets (data/machines): Builder -> Model -> spindle option, same select pattern as Brand -> Series
let MIDX = null, MDOC = null, PRE = null; const mTypeOf = t => ['mill', 'lathe', 'mill-turn', 'swiss', 'grinder'].includes(t) ? t : 'mill';
const preHp = s => s.hp_cont ?? s.hp_peak ?? (s.kw_cont ?? s.kw_peak ? +((s.kw_cont ?? s.kw_peak) * 1.341).toFixed(1) : null);
async function presetBuilders() { if (MIDX) return; MIDX = await J('data/machines/index.json'); MIDX.builders.forEach(b => $('pB').add(new Option(`${b.builder} (${b.models})`, b.file))); }
$('mSave').closest('details').ontoggle = presetBuilders;
$('pB').onchange = async () => { $('pM').length = 0; $('pS').length = 0; $('pSL').hidden = true; PRE = null; $('pNote').textContent = ''; if (!$('pB').value) return;
  MDOC = await J('data/machines/' + $('pB').value); $('pM').add(new Option('Pick model', '')); MDOC.models.forEach((m, i) => $('pM').add(new Option(`${m.model} · ${m.type}`, i))); };
$('pM').onchange = () => { const m = MDOC?.models[$('pM').value]; $('pS').length = 0; if (!m) return; m.spindles.forEach((s, i) => $('pS').add(new Option(`${s.option} · ${s.rpm || '?'} rpm`, i))); $('pSL').hidden = m.spindles.length < 2; $('pS').onchange(); };
$('pS').onchange = () => { const m = MDOC.models[$('pM').value], s = m.spindles[$('pS').value || 0], hp = preHp(s);
  const der = s.hp_cont == null && s.hp_peak == null && hp != null; const which = s.hp_cont != null || (s.hp_peak == null && s.kw_cont != null) ? 'continuous' : 'peak';
  PRE = { ref: `${MDOC.builder} ${m.model} · ${s.option}`, url: m.source.url, type: mTypeOf(m.type), rpm: s.rpm, hp, thrIpm: m.max_thread_ipm ?? null };
  $('mName').value = `${MDOC.builder} ${m.model}` + (m.spindles.length > 1 ? ` (${s.option})` : ''); $('mType').value = PRE.type; liveUI(); $('mRpm').value = s.rpm ?? ''; $('mHp').value = hp ?? ''; $('mThr').value = PRE.thrIpm ?? '';
  $('pNote').innerHTML = `BUILDER SPEC · ${s.rpm ?? '?'} rpm · ${hp ?? '?'} HP ${which}${der ? ' (DERIVED from kW × 1.341)' : ''}${s.taper ? ' · ' + s.taper : ''}${s.torque_nm ? ' · ' + s.torque_nm + ' Nm' : ''}${s.rating_note ? ' · ' + s.rating_note : ''}${m.type === 'grinder' ? ' · grinder: not used for feeds/speeds limits' : ''} · <a href="${m.source.url}" target="_blank" rel="noopener">source</a> (accessed ${m.source.accessed}). Fields stay editable; changed fields save as YOUR VALUE.`; };
// Selection chain: material -> brand -> tool -> condition
function setMode(m) {
  mode = m; TUSER = false; { const g = $('diaGrp'); if (m === 'bore') $('diaHome').after(g); else if (m === 'turn') $('topL').after(g); else if (m === 'tap') $('tapRow').after(g); else $('typeRow').after(g); if ($('lenRow')) (m === 'mill' || m === 'drill' ? $('ask') : g).after($('lenRow')); }
  Object.assign(ENG, { key: '', ae: 'default', ap: 'default' }); // YOUR VALUE tags belong to one tab
  recallList(); document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  document.querySelectorAll('[data-show]').forEach(e => e.hidden = !e.dataset.show.split(' ').includes(m));
  $('feedLbl').firstChild.textContent = m === 'mill' ? `Chip load (${UL()}/tooth)` : m === 'tap' ? `Pitch (${UL()})` : m === 'bore' ? `Feed (${UL()}, per tooth or per rev as printed)` : `Feed (${UL()}/rev)`;
  $('dName').textContent = m === 'turn' ? 'Start dia' : m === 'tap' ? 'Tap dia' : m === 'bore' ? 'Bore dia' : 'Diameter';
  $('dHint').textContent = m === 'bore' ? '(the hole being cut)' : '';
  $('dPickN').textContent = m === 'bore' ? 'Published bore sizes' : 'Published diameters';
  $('zName').textContent = m === 'bore' ? 'Cutting edges' : 'Flutes';
  $('zHint').textContent = m === 'bore' ? '(on the head)' : '';
  $('soName').textContent = m === 'bore' ? 'Bar stickout' : 'Stickout';
  $('soHint').textContent = m === 'bore' ? '(out of the holder)' : '';
  // Tab change (ME, Dec 1): nothing from the last tab carries over. Tool type, tool/grade pick, flutes/edges and the last tab's SFM/feed are reset,
  // so Turn's insert numbers or Bore's single edge never land on an end mill.
  if (m === 'bore') $('z').value = 1; else if (m === 'mill') $('z').value = 4;
  $('kind').length = 0; $('grade').length = 0; $('tn').textContent = ''; setIn('sfm', ''); setIn('fpt', ''); defs = {}; GENQ = null; SP = null; FD = null;
  machines();
  Object.assign(frac, { ae: 0.25, ap: 1 }); $('ae').value = 25; $('aeU').value = 'pct'; $('ap').value = 1; $('apU').value = 'xd'; TUSER_D = false; setIn('d', { mill: 0.5, drill: 0.5, bore: 1, tap: threads.threads[$('thr').value]?.d_in }[m] ?? ''); // diameter resets to the tab default (Turn asks for real stock Ø)
  // Review3 #8: engagement/pass/cut back to mode defaults; material, coolant, machine kept
  $('pass').value = ''; $('cut').value = ''; $('brand').length = 0; $('tool').length = 0; $('cq').value = ''; return fillBrand();
}
const toolOk = t => { if (mode === 'mill' || mode === 'drill') return true; const m = matSel(), iso = m?.iso || $('iso').value, base = brandUsable(t, m ?? (iso ? { id: '', iso } : null), $('onlyData').checked);
  return base || !!($('onlyData').checked && iso && partialListNote([noDataWhy(t, m?.id, iso)])); }; // mill/drill keep a series that has no row for this material; feed-only / speed-only stays listed too
const inMode0 = (np = false) => SUM.filter(t => t.mode === mode && toolOk(t) && (mode !== 'tap' || (!$('tapT').value || tapTypeOf(t) === $('tapT').value) && isTaperThread(`${t.series} ${t.type ?? ''}`) === isTaperThread(threads.threads[$('thr').value]?.name))
  && (mode !== 'turn' || (() => { const o = turnOpsOf(t); return $('top').value === 'Face' ? o.includes('Turn') || o.includes('Face') : o.includes($('top').value); })())
  && (np || mode !== 'turn' || !$('pass').value || (t.ps ?? []).includes($('pass').value))); // Turn: a set Pass lists only tools with data for it
// Turn: if the set Pass has no data for this brand/material, fall back to Any and say so (PASSFB).
let PASSFB = false; const inMode = () => { const a = inMode0(), b = $('brand')?.value; PASSFB = false;
  if (mode === 'turn' && $('pass').value && !a.some(t => !b || t.brand === b)) { PASSFB = true; return inMode0(true); } return a; };
let GROUPS = {}, GUSER = false, TUSER = false, KEEP = ''; // TUSER: user picked the tool by hand. KEEP: series to hold even if it has no row.
const geo = geoName;
// Part and Groove: depth of cut and MRR do not apply; Part runs to center (finish Ø 0).
const PG = () => mode === 'turn' && /Groove|Part/.test($('top').value), PART = () => mode === 'turn' && /Part/.test($('top').value);
const short = s => s.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().slice(0, 48);
const GENERIC = '__generic__';
const isGen = () => $('brand').value === GENERIC;
let CUTFALL = null;
function coatOptions() {
  const s = $('genCoat'), cur = s.value;
  const keep = new Set(['uncoated', 'unknown']);
  for (const id of ['tin', 'ticn', 'altin', 'zrn', 'dlc']) if ((BASE.coats || []).includes(id)) keep.add(id);
  [...s.options].forEach(o => { if (!keep.has(o.value)) o.remove(); });
  for (const id of ['tin', 'ticn', 'altin', 'zrn', 'dlc']) if (keep.has(id) && ![...s.options].some(o => o.value === id)) s.add(new Option(COAT_LABEL[id], id));
  s.value = [...s.options].some(o => o.value === cur) ? cur : 'uncoated';
}
function showGen(on) {
  $('genBox').hidden = !((on && mode !== 'turn' && mode !== 'tap') || mode === 'mill' || mode === 'drill'); $('seriesL').hidden = on;
  if (on || mode === 'mill' || mode === 'drill') coatOptions();
  if (on) { $('tn').textContent = 'n/a'; if ($('gradeL')) $('gradeL').hidden = true; }
  if ($('zLbl')) { const show = ($('zLbl').dataset.show || '').split(' '); $('zLbl').hidden = mode === 'mill' ? false : !show.includes(mode); }
  pathUI();
}
// Generic tool vs I have the label (mill/drill). Other tabs always need the label.
let PNWAIT = false; // part number matched, waiting on a material
let KNOWN = null; // known-tool entries kept while Generic is showing
let GENBACK = false; // Known tool fell back to generic
const PATH = () => (mode === 'mill' || mode === 'drill') ? LS.get('path', 'gen') : 'label';
function pathUI() { const mm = mode === 'mill' || mode === 'drill', p = PATH(), gen = p === 'gen';
  $('pathRow').hidden = !mm; $('pGen').classList.toggle('on', gen); $('pLbl').classList.toggle('on', !gen);
  ['pnL', 'bkRow'].forEach(k => $(k).hidden = gen); if (gen) $('seriesL').hidden = true;
  // Known tool: the tool's data sets HSS/carbide and coating, so hide those boxes unless the tool wasn't found (or Generic was picked as the brand).
  if (mm && !gen && !(isGen() && GENBACK)) $('genBox').hidden = true;
  // Label fields sit above the results on Mill/Drill; other tabs keep them in the tool section.
  const box = mm ? $('lblBox') : null; ['pnL', 'bkRow', 'seriesL'].forEach(k => box ? box.append($(k)) : $('thrL').before($(k)));
  $('refS').textContent = mm ? 'More options' : 'Brand and exact tool'; if (!mm) $('refine').open = true;
  $('setup').hidden = gen || isGen() || (mm && !$('tool').value); }
function seriesDesc(t) {
  const sub = { hss: 'HSS', cobalt: 'cobalt', carbide: 'carbide' }[t.sub] || '';
  const bits = [sub, t.coatName || '', t.type || kindOf(t)].filter(Boolean).join(' ');
  const name = String(t.series || '').replace(/^Series\s+/i, '').split(',')[0].trim();
  return bits ? `${name}: ${bits}` : name;
}
async function ensureFallback(t) {
  if (!t) return;
  const kind = kindOf(t), iso = matSel()?.iso || $('iso').value, d = inV('d') || 0.5, key = realKey();
  const dist = x => { const ps = x.ps?.length ? x.ps : [d]; return Math.min(...ps.map(p => Math.abs(p - d))); };
  const sub = t.sub || substrateOf(t), metal = x => (x.sub || 'unspecified') === (sub || 'unspecified');
  const same = SUM.filter(x => x.brand === t.brand && x.mode === mode && x.key !== key && kindOf(x) === kind && metal(x));
  const nearSame = same.filter(x => x.series === t.series).concat(same.filter(x => x.series !== t.series).sort((a, b) => dist(a) - dist(b)).slice(0, 8));
  const other = SUM.filter(x => x.brand !== t.brand && x.mode === mode && kindOf(x) === kind && metal(x) && (!iso || (x.dataIsos || []).includes(iso) || (x.isos || []).includes(iso))).sort((a, b) => dist(a) - dist(b)).slice(0, 12);
  await Promise.all([...nearSame, ...other].map(x => ensure(x.key)));
}
function fillBrand() { let cur = $('brand').value; $('brand').length = 0; $('brand').add(new Option('Pick a brand', '')); if (mode !== 'bore') $('brand').add(new Option('Generic / Unknown', GENERIC)); // Bore has no generic baseline (ME test, Dec 1)
  const ok = new Set(inMode().map(t => t.brand)), m = matSel(), iso = m?.iso || $('iso').value;
  const brandNote = b => { if (!iso) return ''; const ts = inMode().filter(t => t.brand === b); if (!ts.length || ts.some(t => dataRank(t, m?.id, iso) < 2)) return ''; return sharedPartial(ts.map(t => noDataWhy(t, m?.id, iso))); };
  [...ok].sort().forEach(b => { const n = brandNote(b); $('brand').add(new Option(n ? `${b} — ${n}` : b, b)); });
  if (m || $('iso').value) [...new Set(SUM.filter(t => t.mode === mode && !ok.has(t.brand)).map(t => t.brand))].sort().forEach(b => { const o = new Option(`${b} — no data for this material`, b); o.disabled = true; o.style.color = '#777'; $('brand').add(o); });
  if ((!cur || PATH() === 'gen') && (mode === 'mill' || mode === 'drill')) cur = GENERIC;
  if (!cur && (mode === 'turn' || mode === 'tap')) cur = GENERIC;
  $('brand').value = [...$('brand').options].some(o => o.value === cur) ? cur : ''; return fillKind(); }
function fillKind() { if (isGen()) { const cur = $('kind').value;
    const ks = (BASE.kinds?.[mode] || []).filter(k => k !== 'HEM'); // HEM cells serve Cut = HEM on End mill; not a tool type
    const fallback = { mill: 'End mill', drill: 'Drill', turn: 'Insert', tap: 'Tap', bore: 'Boring' }[mode];
    if (fallback && !ks.includes(fallback)) ks.unshift(fallback);
    $('kind').length = 0; (ks.length ? ks : [fallback || 'End mill']).forEach(k => $('kind').add(new Option(k, k)));
    $('kind').value = ks.includes(cur) ? cur : (fallback && [...$('kind').options].some(o => o.value === fallback) ? fallback : $('kind').options[0].value);
    showGen(true); return fillGeneric(); }
  showGen(false);
  const cur = $('kind').value, ks = [...new Set(inMode().filter(t => !$('brand').value || t.brand === $('brand').value).map(kindOf))].sort();
  if (mode === 'mill' && inMode().some(t => (!$('brand').value || t.brand === $('brand').value) && isBallNose(t)) && !ks.includes('Ball nose')) ks.push('Ball nose');
  $('kind').length = 0; if (ks.length > 1) $('kind').add(new Option('All types', '')); ks.forEach(k => $('kind').add(new Option(k, k)));
  $('kind').value = ks.includes(cur) ? cur : ks.length === 1 ? ks[0] : ''; return fillTool(); }
const MAXOPT = 300;
// No tool is picked until both a material and a brand are chosen; then the best match from THAT brand is the default.
const needMsg = () => !$('iso').value && !$('brand').value ? 'Pick a material and a brand' : !$('iso').value ? 'Pick a material' : !$('brand').value ? 'Pick a brand' : '';
function fillTool() { if (isGen()) return fillGeneric(); let cur = $('tool').value || KEEP; const b = $('brand').value, words = [];
  if (mode === 'bore' && !TUSER && cur && inV('d') > 0) { const ct = SUM.find(x => x.key === cur), m = `${ct?.series ?? ''}`.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*$/), mm = inV('d') * 25.4;
    if (m && !(mm >= +m[1] - 1e-6 && mm <= +m[2] + 1e-6)) cur = ''; }
  const NEED = needMsg(); if (NEED) { fillBrandDia(b ? inMode().filter(t => t.brand === b && kindHit(t, $('kind').value)) : []); GROUPS = {}; $('tool').length = 0; $('tool').add(new Option(NEED, '')); $('tn').textContent = ''; updateFindLink(); return fillGrade(); }
  const kd = $('kind').value, wantSub = $('genMat') && (mode === 'mill' || mode === 'drill') && !$('genBox').hidden ? ($('genMat').value === 'unsure' || !$('genMat').value ? 'hss' : $('genMat').value) : '';
  let hits = inMode().filter(t => (!b || t.brand === b) && kindHit(t, kd) && words.every(w => `${t.brand} ${t.series} ${t.type ?? ''}`.toLowerCase().includes(w)));
  if (wantSub) { const dD0 = inV('d'); hits = hits.filter(t => t.key === cur || ((t.sub || 'unspecified') === wantSub && (!dD0 || inRange(t.dr, dD0) !== false))); }
  const iso = matSel()?.iso || $('iso').value, mid = matSel()?.id, rank = t => { const f = t.fullIsos || [];
    const gen = !iso && mode !== 'tap' ? (f.includes('P') ? 0 : .25) + (mode === 'turn' && !(t.pFeed >= .012 && t.pFeed <= .025) ? .2 : 0) : 0; return gen + dataRank(t, mid, iso); };
  const r2 = t => rank(t) + (/parting|groov|thread/i.test(t.series + (t.type ?? '')) ? .5 : 0); const dD = mode === 'drill' || mode === 'mill' ? inV('d') : 0, out = t => inRange(t.dr, dD) === false;
  const GEN = /\b[CWDVTS]NMG/i, r2b = t => r2(t) + (mode === 'turn' && $('top').value === 'Turn' && !GEN.test(`${t.series} ${t.type ?? ''}`) ? .3 : 0);
  const r2c = t => r2b(t) + (mode === 'turn' && $('top').value === 'Groove' && /face/i.test(`${t.series} ${t.type ?? ''}`) ? 1.5 : 0) /* face grooving never the OD default over an OD tool with data */ + (/Groove|Turn/.test($('top').value) && isMFDrill(t) ? .9 : 0);
  const blind = mode === 'tap' && $('hole').value === 'blind', bl = t => !blind ? 0 : { flute: 0, form: 0, '': 1 }[tapTypeOf(t)] ?? 3;
  // Bore heads: prefer the head whose printed boring range (series "… 18-28" mm) holds the bore diameter (ME shop test, Dec 8: 1.5" bore stayed on BHR 18-28).
  const borePen = t => { if (mode !== 'bore' || !(inV('d') > 0)) return 0; const m = `${t.series ?? ''}`.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*$/); if (!m) return 0; const mm = inV('d') * 25.4; return mm >= +m[1] - 1e-6 && mm <= +m[2] + 1e-6 ? 0 : 1; };
  const r3 = t => r2c(t) + bl(t) + borePen(t) + (mode === 'drill' ? drillRank(t, $('cool').value) : 0) + (matSel()?.id === 'ss303' && !t.only303 ? .1 : 0) + (dD ? 20 * drillTier(t, dD, iso) : 0); hits.sort((x, y) => r3(x) - r3(y));
  const noAt = t => !!dD && !out(t) && !dataAt(t, dD, iso), bad = t => dD && out(t) || !!iso && rank(t) >= 2 || noAt(t); // never auto-picked: a default must have manufacturer data at the entered Ø // never auto-picked
  // Grade/coating split: tools that differ only by grade collapse into one geometry entry; the grade picks the member.
  fillBrandDia(inMode().filter(t => (!b || t.brand === b) && kindHit(t, kd)));
  GROUPS = {}; const seen = {}; const list = [];
  for (const t of hits) { const g = geo(t), k = t.grade ? `${t.brand}|${g}` : t.key;
    if (seen[k]) { GROUPS[seen[k]].push(t.key); continue; } seen[k] = t.key; GROUPS[t.key] = [t.key]; list.push([t, g]); }
  const nm = ([t, g]) => b ? g : `${t.brand} — ${g}`, cnt = {}; list.forEach(x => cnt[nm(x)] = (cnt[nm(x)] || 0) + 1);
  $('tool').length = 0;
  if ((mode === 'mill' || mode === 'drill') && b && b !== GENERIC) $('tool').add(new Option('Pick a series', ''));
  list.slice(0, MAXOPT).forEach(([t, g]) => { const base = (mode === 'mill' || mode === 'drill') && b ? seriesDesc(t) : distinctName(nm([t, g]), t, cnt[nm([t, g])] > 1);
    const gap = (mode === 'mill' || mode === 'drill') && matSel() && !(t.fullIsos || []).some(i => i.replace('~', '') === (matSel().iso) || i === '*') ? ' — prints no row for this material' : '';
    $('tool').add(new Option(base + (dD && out(t) ? ' — outside mfr size range' : '') + gap + (blind && tapTypeOf(t) === 'point' ? ' — spiral point pushes chips ahead, not for blind holes' : ''), t.key)); });
  $('tn').textContent = !hits.length && mode === 'turn' && $('top').value === 'Face' ? '(none: no record says facing)' : hits.length > MAXOPT ? `(${MAXOPT} of ${hits.length}; refine search)` : `(${hits.length})`;
  if (PASSFB) $('tn').textContent += ` · no ${$('pass').value} data, showing Any`;
  if (list.length && bad(list[0][0])) { const note = partialListNote(list.filter(([t]) => rank(t) >= 2).map(([t]) => noDataWhy(t, mid, iso)));
    $('tool').add(new Option(noAt(list[0][0]) && !(iso && rank(list[0][0]) >= 2) ? `Pick a tool — no ${b || 'listed'} tool has manufacturer data at Ø${dD.toFixed(3)} in for this material` : note ? `Pick a tool — ${note}` : `Pick a tool — none covers this Ø with data for this material`, ''), 0); $('tool').value = ''; }
  if (cur && !GROUPS[cur]) { const g = Object.keys(GROUPS).find(k => GROUPS[k].includes(cur)); if (g) $('tool').value = g; } else if (cur && [...$('tool').options].some(o => o.value === cur)) $('tool').value = cur; else if ((mode === 'mill' || mode === 'drill') && b) $('tool').value = ''; updateFindLink(); return fillGrade(); }
async function fillGrade(keep) { const keys = GROUPS[$('tool').value] ?? ($('tool').value ? [$('tool').value] : []); await Promise.all(keys.map(ensure));
  const cur = keep ?? (GUSER ? $('grade').value : ''), L = gradeList(keys.map(k => ({ key: k, tool: toolBy(k) })).filter(m => m.tool), c => isoOk(c) && !!hasData(c));
  const s = $('grade'); s.length = 0; const kd = kindOf(SUM.find(x => x.key === keys[0]) ?? {});
  const ts = SUM.find(x => x.key === keys[0]) ?? {}, tx = `${ts.type ?? ''} ${ts.series ?? ''}`;
  $('gradeT').textContent = kd === 'Tap' || ts.coating || (!/Insert|Boring/.test(kd) && !/insert|indexable/i.test(tx) && /solid|end ?mill|HSS|twist|carbide drill/i.test(tx)) ? 'Coating' : 'Grade';
  $('gradeL').hidden = ixTool() || L.length < 2 && keys.length < 2; // indexable cutters pick grade in #ixGr if ($('gradeL').hidden) { $('gNote').textContent = ''; return fillCond(); }
  L.filter(o => o.has).forEach(o => s.add(new Option(o.g, o.id)));
  L.filter(o => !o.has).forEach(o => { const x = new Option(`${o.g} · No mfr data for this material`, o.id); x.disabled = true; x.style.color = '#777'; s.add(x); });
  const mat = matSel()?.name ?? (idx.materialGroups.find(([k]) => k === $('iso').value)?.[1]) ?? 'this material', { pick: P, why } = pickGrade(L, cur);
  s.value = P ? P.id : '';
  $('gNote').textContent = !P ? 'No grade has manufacturer data for this material' : why === 'rec' ? `Mfr recommended for ${mat}` : why === 'kept' ? 'Your pick' : 'Auto-picked, not a manufacturer recommendation';
  return fillCond(); }
const nrKey = c => c.noseRadius ? `${c.noseRadius.value ?? c.noseRadius.label} ${c.noseRadius.unit}` : '';
// Turn nose radius / chipbreaker: only the values published in this tool's matching records; read-only when there is one.
function fillTurnOpts(t, okC) { if (mode !== 'turn') return; for (const [id, f] of [['nose', nrKey], ['cb', c => c.chipbreaker ?? '']]) { const s = $(id), cur = s.value;
  const vals = [...new Set((t?.conditions || []).filter(okC).map(f).filter(Boolean))].sort(); s.length = 0;
  if (!vals.length) s.add(new Option('No manufacturer data', '')); else { if (vals.length > 1) s.add(new Option('Any published', '')); vals.forEach(x => s.add(new Option(x, x))); }
  s.value = vals.includes(cur) ? cur : vals.length === 1 ? vals[0] : ''; s.disabled = vals.length < 2; } }
// ESTIMATE candidates (DERIVED): same brand + mode + tool kind with data for the material; loaded only when the picked tool lacks data.
const estCands = () => { const s = SUM.find(x => x.key === realKey()), m = matSel(); if (!s || !m) return [];
  return SUM.filter(x => x.key !== s.key && x.brand === s.brand && x.mode === s.mode && kindOf(x) === kindOf(s) && (x.mats.includes(m.id) || x.dataIsos.includes(m.iso))); };
const estWanted = t => ESTIMATES_ON && EST_MODES.includes(mode) && !!matSel() && !!t && !t.conditions.some(c => isoOk(c) && c.status !== 'shop-proven' && (c.printed || c.sfm && (c.feed || mode === 'tap')));
// Other-maker donors: same cited class (index sp = substrate, flutes, coating class, end shape). Loaded only for a true no-data tool.
const r3Cands = () => { const s = SUM.find(x => x.key === realKey()), m = matSel(); if (!R3ON || !s?.sp || !m || (s.mode !== 'mill' && s.mode !== 'drill')) return [];
  const [sub, fl, coat, end] = s.sp; if (!sub || fl == null || fl === '') return []; const kind = kindOf(s);
  return SUM.filter(x => x.key !== s.key && x.brand !== s.brand && x.mode === s.mode && x.sp && kindOf(x) === kind && x.sp[0] === sub && x.sp[1] === fl && (!coat || x.sp[2] === coat) && (!end || x.sp[3] === end) && x.dataIsos?.includes(m.iso)); };
const r3Wanted = t => R3ON && !!matSel() && !!t && (t.mode === 'mill' || t.mode === 'drill') && !ixTool() && !!t.specs?.substrate && t.specs.flutes != null && !t.conditions.some(c => (c.printed || c.sfm || c.feed) && isoOk(c));
async function fillCond() {
  await ensure(realKey());
  if (estWanted(curTool())) await Promise.all(estCands().map(x => ensure(x.key)));
  if (r3Wanted(curTool())) await Promise.all(r3Cands().map(x => ensure(x.key)));
  const t = curTool(); $('cond').length = 0;
  const cw = $('cq').value.toLowerCase().split(/\s+/).filter(Boolean); let nc = 0;
  $('cqL').hidden = (t?.conditions.length ?? 0) < 25 && !cw.length;
  const gSel = $('gradeL').hidden ? '' : $('grade').value.split('|')[1] ?? '';
  const baseOk = c => (!gSel || gradesOf(t, c).includes(gSel)) && isoOk(c);
  const cutHit = c => mode !== 'mill' || !$('cut').value || cutOf(c) === $('cut').value || ($('cut').value === 'HEM' && hemRow(c, t));
  const relaxCut = !!(mode === 'mill' && $('cut').value && t && !(t.conditions || []).some(c => baseOk(c) && cutHit(c)) && (t.conditions || []).some(baseOk));
  const okP = c => baseOk(c) && (relaxCut || cutHit(c));
  PASSNOTE = $('pass').value && !(t?.conditions || []).some(c => okP(c) && passOf(c) === $('pass').value) && (t?.conditions || []).some(okP) ? `No ${$('pass').value} data for this tool — showing Any.` : '';
  const okC = c => okP(c) && (PASSNOTE || !$('pass').value || passOf(c) === $('pass').value);
  fillTurnOpts(t, okC);
  const nrOk = c => mode !== 'turn' || ((!$('nose').value || nrKey(c) === $('nose').value) && (!$('cb').value || (c.chipbreaker ?? '') === $('cb').value));
  (t?.conditions || []).forEach((c, i) => { if (!c.review && okC(c) && nrOk(c) && cw.every(w => c.label.toLowerCase().includes(w)) && nc++ < 400) $('cond').add(new Option(nice(c.label) + (allMat(c) ? ' · Feed table, all materials' : '') + (c.status === 'shop-proven' ? ' · SHOP-PROVEN' : '') + (austGrade() && sulph303(c) ? ` · sulphured stainless (303 type), NOT ${austGrade()}` : '') + (matSel()?.id === 'p-mild' && medForMild(c) ? ' · medium/high-carbon, NOT 1018/A36' : '') + (matSel() && !allMat(c) && matchMat(matSel(), c) === 'group' && !(austGrade() && sulph303(c)) ? ` · ${matSel().sharedRow ? `shared ${matSel().sharedRow} row, names no ${matSel().name.replace(/^Aluminum /, '')}` : 'matched by group'}: ${c.sourceGroup ?? c.subgroup ?? c.material ?? 'ISO ' + c.iso}` : '') + (matSel()?.id === 'ss303' && shared303(c) ? ' · 303 grouped with 304/316 as printed' : ''), i)); });
  { const opts = [...$('cond').options].map(o => [o.value, t.conditions[+o.value]]), full = c => (c.printed || c.sfm && (c.feed || mode === 'tap')) && c.status !== 'shop-proven' && !(mode === 'drill' && rowExcludes(c, inV('d')));
    const want = matSel()?.iso || $('iso').value || 'P', cat = opts.filter(([, c]) => full(c) && c.source.kind === 'catalog');
    // Speed-only and feed-only rows are not "full", but the same material preference still picks among them (4140 takes the alloy row, not the first non-alloy row).
    const scored = cat.length ? cat : opts.filter(([, c]) => hasData(c) && c.status !== 'shop-proven' && c.source?.kind === 'catalog' && !(mode === 'drill' && rowExcludes(c, inV('d'))));
    // General default: preferred ISO group, first material subgroup, middle (medium) published feed rather than the finishing/roughing extremes.
    const mp = c => matPref(matSel()?.id, c, matSel()); let cat2 = scored.some(([, c]) => !c.paired && mp(c) < 2) ? scored.filter(([, c]) => !c.paired) : scored; // a real one-row manufacturer record beats an app-paired row
    { const cat = cat2; if (matSel() && cat.some(([, c]) => mp(c) === 0)) cat2 = cat.filter(([, c]) => mp(c) === 0); else if (matSel() && cat.some(([, c]) => mp(c) < 2)) cat2 = cat.filter(([, c]) => mp(c) < 2); }
    if (matSel()?.id === 'p-mild') { const kept = new Set(dropMedWhenLow(cat2.map(([, c]) => c), 'p-mild')); cat2 = cat2.filter(([, c]) => kept.has(c)); }
    if (TH()) { const pI = threadPitchIn(+$('tpi').value, $('pitchU').value); if (cat2.some(([, c]) => pitchCovers(c, pI))) cat2 = cat2.filter(([, c]) => pitchCovers(c, pI)); }
    if (mode === 'drill') { const cl = $('cool').value, cm = c => coolModes(c.coolant ?? ''); if (cat2.some(([, c]) => cm(c).includes(cl)) && cat2.some(([, c]) => cm(c).length && !cm(c).includes(cl))) cat2 = cat2.filter(([, c]) => !cm(c).length || cm(c).includes(cl)); } // records that differ by coolant: follow the Coolant picker
    if (matSel()?.id === 'ss303' && cat2.some(([, c]) => !shared303(c))) cat2 = cat2.filter(([, c]) => !shared303(c));
    const pool = cat2.filter(([, c]) => c.iso === want).length ? cat2.filter(([, c]) => c.iso === want) : cat2, sg = pool[0]?.[1].subgroup ?? pool[0]?.[1].label;
    const same = pool.filter(([, c]) => (c.subgroup ?? c.label) === sg), mid = same[Math.floor((same.length - 1) / 2)];
    const best = mid || opts.find(([, c]) => full(c) && c.source.kind === 'catalog') || opts.find(([, c]) => full(c)) || opts.find(([, c]) => hasData(c) && !(mode === 'drill' && rowExcludes(c, inV('d')))) || opts[0]; if (best) $('cond').value = best[0]; }
  CUTFALL = null;
  if (relaxCut && t && $('cond').value !== '') { const c = t.conditions[$('cond').value];
    const slot = $('cut').value === 'Slot' && c && cutOf(c) !== 'Slot';
    if (!($('cut').value === 'HEM' && c && hemRow(c, t)))
    CUTFALL = { factor: slot ? 0.75 : 1, cut: $('cut').value, page: c?.source?.page || '', url: c?.source?.url || '', brand: t.brand, series: t.series, rowCut: c ? ((hemRow(c, t) ? 'HEM' : cutOf(c)) || 'general') : 'general' };
    if (slot && ENG.ae !== 'yours') { frac.ae = 1; ENG.ae = 'default'; if (typeof showEng === 'function') showEng(); } }
  if (t?.flutes) $('z').value = t.flutes;
  const dNow = inV('d');
  const rowHere = t && (t.conditions || []).some(c => isoOk(c) && c.sfm && (mode === 'tap' || c.feed) && (CUTFALL || cutHit(c)) && (mode === 'tap' || !dNow || feedAt(c.feed, dNow) || c.feed?.range || c.fzPerD));
  if (t && !ixTool() && !rowHere) await ensureFallback(t);
  fillIx(); fill(); recent();
}
function coolNote() { const c = curTool()?.conditions[$('cond').value];
  $('coolNote').textContent = c ? (c.coolant ? `Coolant (source): ${c.coolant}` : 'Coolant: not stated by source') : '';
}
const TH = () => mode === 'turn' && $('top').value === 'Thread';
const allMat = c => c.iso === '*' && !c.material && !c.materials?.length;
function badge(c) { const s = c.source;
  if (c.status === 'shop-proven') return `<span class="shop">⚠ Shop-proven, NOT manufacturer data ▸</span>`;
  return `${allMat(c) ? 'Feed table, all materials · ' : ''}${s.manufacturer} ${s.kind === 'label' ? 'box label' : 'catalog'} ✓${c.sourceGroup ? ' · “' + c.sourceGroup + '”' : ''} ▸`; }
let SP = null, FD = null, ESTTRY = false;
const diaFeed = c => c?.printed && !c.feed?.byDiameter ? { byDiameter: c.printed.byDiameter, unit: c.printed.unit } : c?.feed;
const diaList = c => { const f = diaFeed(c); if (!f) return []; const u = toIn(1, f.unit);
  if (f.byDiameter) return Object.keys(f.byDiameter).map(k => +k * u).sort((x, y) => x - y);
  if (f.bands) return f.bands.map(([a, z]) => (a + z) / 2 * u); return []; };
// Mill/Drill with a brand: Published diameters = every published size of that brand + type (all series, deduped); with 'Only tools with data' and a material, only sizes some tool has data at.
let BDIA = null; function fillBrandDia(hits) { BDIA = null; if (!(mode === 'mill' || mode === 'drill') || !$('brand').value) { $('dPickL').hidden = true; return; }
  const iso = matSel()?.iso || $('iso').value, od = $('onlyData').checked && !!iso, set = new Map();
  for (const t of hits) for (const x of t.ps ?? []) if (!od || dataAt(t, x, iso)) set.set(x.toFixed(3), x);
  BDIA = [...set.values()].sort((a, b) => a - b); const s = $('dPick'); s.length = 0; $('dPickL').hidden = !BDIA.length; if (!BDIA.length) return;
  s.add(new Option(`${BDIA.length} published size${BDIA.length > 1 ? 's' : ''} · pick or type Dia`, '')); BDIA.forEach(x => s.add(new Option(`${x.toFixed(4)} in (${(x * 25.4).toFixed(2)} mm)`, x)));
  const hit = BDIA.find(x => Math.abs(x - inV('d')) < 0.0006); s.value = hit != null ? String(hit) : ''; }
function fillDia(c) { if (BDIA) { const hit = BDIA.find(x => Math.abs(x - inV('d')) < 0.0006); $('dPick').value = hit != null ? String(hit) : ''; return; } const L = mode === 'mill' || mode === 'drill' || mode === 'bore' ? diaList(c) : [], s = $('dPick'); s.length = 0;
  $('dPickL').hidden = L.length < 2; if (!L.length) return;
  const f = diaFeed(c); if (f.byDiameter) L.forEach(x => s.add(new Option(x.toFixed(4) + ' in', x)));
  else f.bands.forEach(([a, z]) => { const u = toIn(1, f.unit); s.add(new Option(`${(a * u).toFixed(3)}–${(z * u).toFixed(3)} in`, (a + z) / 2 * u)); });
  const d = inV('d'); if (L.length === 1 || !feedAt(f, d)) { const best = L.reduce((p, x) => Math.abs(x - d) < Math.abs(p - d) ? x : p, L[0]); if (L.length === 1 && f.byDiameter) setIn('d', best); }
  const hit = [...s.options].find(o => Math.abs(+o.value - inV('d')) < 0.02); s.value = hit ? hit.value : ''; }
// Manufacturer DOC/WOC -> prefill engagement once per tool/condition/diameter; user edits are tagged YOUR VALUE.
const ENG = { key: '', ae: 'default', ap: 'default' };
let OUTROW = false; // drill row printed for another Ø (set in fill, read in run)
function mfgEng(c, d) { if (!c) return {}; const r = {}, u = c.ap ? toIn(1, c.ap.unit) : 1;
  const apIn = c.ap ? (c.ap.value ?? (c.ap.min != null ? (c.ap.min + c.ap.max) / 2 : c.ap.max)) * u : null;
  if (c.apx) r.ap = c.apx; else if (apIn != null && d) r.ap = apIn / d; if (apIn != null) r.apIn = apIn;
  if (c.woc) r.ae = c.woc; else if (c.aex) r.ae = c.aex; else if (hemRow(c) && hemRadialLimit(c)) r.ae = hemRadialLimit(c); else if (cutOf(c) === 'Slot') r.ae = 1; return r; }
function prefillEng(t, c, d) { const k = `${$('tool').value}|${$('cond').value}|${d}`; if (k === ENG.key) return; ENG.key = k;
  const m = mfgEng(c, d); ESPEC = engSpec(c, d);
  if (mode === 'mill') { if (m.ae != null) { frac.ae = m.ae; ENG.ae = 'mfg'; } else if (ENG.ae !== 'yours' && $('cut').value === 'Slot') { frac.ae = 1; ENG.ae = 'default'; } else if (ENG.ae === 'mfg') { frac.ae = 0.25; ENG.ae = 'default'; }
    if (m.ap != null) { frac.ap = m.ap; ENG.ap = 'mfg'; } else if (ENG.ap === 'mfg') { frac.ap = 1; ENG.ap = 'default'; } showEng(); }
  if (mode === 'turn') { if (m.apIn != null) { setIn('apT', m.apIn); ENG.ap = 'mfg'; } else if (ENG.ap === 'mfg') { setIn('apT', 0.04); ENG.ap = 'default'; } }
  if (mode === 'turn') engTags(); }
const TAG = { mfg: ' · MANUFACTURER value', yours: ' · YOUR VALUE, NOT MANUFACTURER', default: ' · default (no manufacturer value)', hemdef: ' · DERIVED shop default (no manufacturer value)' };
// Published DOC/WOC spec only (no slot geometry, no app defaults): ae as fraction of D, ap as ×D (mill) or in (turn).
let ESPEC = {}; const esc = t => String(t).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);
function engSpec(c, d) { const s = {}; if (!c) return s; const u = c.ap ? toIn(1, c.ap.unit) : 1;
  if (c.ap && (c.ap.max != null || c.ap.value != null)) { const rg = c.ap.value == null && c.ap.min != null && c.ap.max != null,
      mx = (c.ap.value ?? c.ap.max) * u, mn = rg ? c.ap.min * u : null, df = rg ? (mn + mx) / 2 : mx;
    s.apIn = { min: mn, max: mx, def: df }; if (d && !c.apx) s.ap = { min: mn != null ? mn / d : null, max: mx / d, def: df / d }; }
  if (c.apx) s.ap = { min: null, max: c.apx, def: c.apx };
  const ae = c.woc ?? c.aex; if (ae) s.ae = { min: null, max: ae, def: ae }; return s; }
function engSpan(k) { const sp = k === 'apT' ? ESPEC.apIn : ESPEC[k]; if (!sp) return null; const d = D();
  let v, fmt;
  if (k === 'ae') { const pct = $('aeU').value === 'pct'; v = engFrac(+$('ae').value / (pct ? 1 : LK()), pct ? 'pct' : 'in', d); fmt = x => pct ? `${+(x * 100).toFixed(1)}% of D` : uLen(x * d); }
  else if (k === 'ap') { const xd = $('apU').value === 'xd'; v = engFrac(+$('ap').value / (xd ? 1 : LK()), xd ? 'xd' : 'in', d); fmt = x => xd ? `${+x.toFixed(2)}×D` : uLen(x * d); }
  else { v = +$('apT').value / LK(); fmt = x => uLen(x); }
  return classifyEng(v, sp, k === 'apT' ? 5e-5 : 1e-3, fmt); }
function engHtml(k, st) { if (st !== 'yours') return esc(TAG[st]); const o = engSpan(k); if (!o) return esc(TAG.yours);
  if (o.state === 'mfr') return esc(TAG.mfg); const c = o.state === 'out' ? 'warn' : 'adjw';
  return ` · <span class="${c}">${o.label}</span>${o.note ? ` <span class="${c}">· ${o.note}</span>` : ''}`; }
function engTags() { if ($('aeX')) $('aeX').innerHTML = esc($('aeX').textContent) + engHtml('ae', ENG.ae); if ($('apX')) $('apX').innerHTML = esc($('apX').textContent) + engHtml('ap', ENG.ap);
  const tl = $('apTX'); if (tl) tl.innerHTML = engHtml('apT', ENG.ap).replace(/^ · /, ''); }
function setupSum() { const c = curTool()?.conditions[$('cond').value], P = $('pass'), K = $('cut');
  const nSizes = $('dPickL').hidden ? 0 : [...$('dPick').options].filter(o => o.value !== '').length, sizes = nSizes ? `${nSizes} sizes` : '';
  $('setupSum').textContent = '· ' + [sizes, !P.closest('label').hidden && mode !== 'drill' && mode !== 'tap' ? `Pass ${P.value || 'Any'}` : '', mode === 'mill' ? `Cut ${K.value || 'Any'}` : '', c ? c.label.slice(0, 60) : 'no condition'].filter(Boolean).join(' · '); }
function loadedPacks(skip) { const out = []; for (const f of Object.keys(DOCS)) DOCS[f].tools.forEach((tool, i) => { const key = f + '#' + i; if (key !== skip) { const p = packTool(tool, key); if (p) out.push(p); } }); return out; }
function asEst(fb, def) { const pg = String(fb.page || '').match(/\d+/)?.[0] || ''; return { def, min: null, max: null, est: { rung: 3, text: fb.text, url: fb.url, brand: fb.brand, series: fb.series, page: pg ? 'p.' + pg : '' }, basis: 'ESTIMATE' }; }
let GENQ = null; // last generic quote, for its red/yellow notes in run()
function fillGeneric() { GENQ = null;
  $('setup').hidden = true;
  const th = mode === 'tap' ? threads.threads[$('thr').value] : null; if (th) { setIn('d', th.d_in); setIn('fpt', th.pitch_in); }
  const mat = matSel(), iso = mat?.iso || $('iso').value, d = inV('d');
  if (!iso || !(d > 0)) { $('src').innerHTML = ''; $('cards').innerHTML = `<div class="out"><span class="warn" style="font-size:28px">${!iso ? 'Pick the material you\'re cutting' : 'Enter a diameter'}</span></div>`; $('bar').innerHTML = `<small>${!iso ? 'Pick the material you\'re cutting' : 'Generic / Unknown'}</small>`; return; }
  // Cut picker on the generic path (ME test, Dec 1): Slot = full-width cut (WOC 100%, so no chip thinning; power follows). Leaving Slot puts the 25% default back unless you typed a WOC.
  if (mode === 'mill') { const slot = $('cut').value === 'Slot';
    if (slot && ENG.ae !== 'yours' && !ENG.slotAe) { frac.ae = 1; ENG.ae = 'default'; ENG.slotAe = true; showEng(); }
    else if (!slot && ENG.slotAe) { if (ENG.ae !== 'yours') { frac.ae = 0.25; ENG.ae = 'default'; showEng(); } ENG.slotAe = false; }
    readEng(); }
  const hemGen = mode === 'mill' && $('cut').value === 'HEM' && ($('kind').value || 'End mill') === 'End mill';
  const q = (hemGen ? hemQuote : ballQuote)({ baseline: BASE, mode, kind: $('kind').value || 'End mill', sub: $('genMat').value === 'unsure' ? 'hss' : $('genMat').value, coat: $('genCoat').value, unsure: $('genMat').value === 'unsure', d, z: +$('z').value || (mode === 'drill' ? 2 : 4), iso, mat, pitch: th?.pitch_in, ae: mode === 'mill' ? frac.ae * d : undefined, ap: mode === 'mill' ? frac.ap * d : inV('apT'), maxRpm: inV('maxRpm'), maxHp: inV('maxHp'), op: mode === 'turn' && /^(Part|Groove)$/.test($('top').value) ? $('top').value : null, userWoc: mode === 'mill' && ENG.ae === 'yours' });
  if (q?.noBaseline) { $('src').innerHTML = ''; $('cards').innerHTML = `<div class="out"><span class="warn" style="font-size:20px">${q.partWarn}</span></div>`; $('bar').innerHTML = `<small>${$('top').value}: no feed</small>`; return; }
  if (!q) { $('src').innerHTML = ''; $('cards').innerHTML = '<div class="out"><span class="warn">No baseline is loaded for this selection.</span></div>'; $('bar').innerHTML = '<small>Generic / Unknown</small>'; return; }
  const rowTxt = q.text?.match(/row “([^”]*)”/)?.[1] || '', cutNow = mode === 'mill' ? $('cut').value : '';
  // Cut = HEM: printed engagement of the HEM row fills WOC/DOC; any missing engagement uses DERIVED shop default (10% WOC, 2xD DOC) unless you typed one (ME, Dec 29).
  if (hemGen && q.hem) {
    if (ENG.ae !== 'yours') { if (q.hemAe > 0) { frac.ae = q.hemAe; ENG.ae = 'mfg'; } else { frac.ae = 0.10; ENG.ae = 'hemdef'; } }
    if (ENG.ap !== 'yours') { if (q.hemAp > 0) { frac.ap = q.hemAp; ENG.ap = 'mfg'; } else { frac.ap = 2; ENG.ap = 'hemdef'; } }
    showEng();
  } else if (hemGen) {
    if (ENG.ae !== 'yours') { frac.ae = 0.10; ENG.ae = 'hemdef'; }
    if (ENG.ap !== 'yours') { frac.ap = 2; ENG.ap = 'hemdef'; }
    showEng();
  } else if (ENG.hemSet || ENG.ae === 'hemdef' || ENG.ap === 'hemdef') {
    if (ENG.ae === 'hemdef' || (ENG.hemSet && ENG.ae === 'mfg')) { frac.ae = $('cut').value === 'Slot' ? 1 : 0.25; ENG.ae = 'default'; }
    if (ENG.ap === 'hemdef' || (ENG.hemSet && ENG.ap === 'mfg')) { frac.ap = 1; ENG.ap = 'default'; }
    showEng();
  }
  ENG.hemSet = !!(hemGen && q.hem && (ENG.ae === 'mfg' || ENG.ap === 'mfg'));
  if ((cutNow === 'Side' || cutNow === 'HEM') && /\bslot/i.test(rowTxt)) q.caution = (q.caution ? q.caution + ' ' : '') + `The row used is printed for slotting (“${rowTxt}”); no ${cutNow} row printed for this pick.`;
  // HSM / Rough rows only when the cut matches (ME shop test, Dec 8: generic ball-nose D2 hardened took Kyocera 56B's HSM row, 800 SFM). Otherwise flag amber.
  const hrTag = rowCutTag(rowTxt);
  if (hrTag && mode === 'mill') { const isHsm = hrTag === 'hsm', matches = isHsm ? cutNow === 'HEM' : $('pass').value === 'Rough';
    if (!matches) q.caution = (q.caution ? q.caution + ' ' : '') + `The row used is printed for ${isHsm ? 'HSM (light radial engagement)' : 'roughing'} (“${rowTxt}”). ${isHsm ? 'Use it only for a low-WOC HSM cut (Cut = HEM).' : 'Use it only when Pass = Rough.'} Check before running these numbers.`; }
  if (TH() && q.text) q.text = q.text.replace(/; chip load: .*?(?=\. Source)/, '; feed/rev = thread pitch from the TPI/pitch field (the turning chip load is not used)');
  GENQ = { ...q, mode }; SP = asEst(q, q.sfm); FD = q.fpt ? asEst(q, q.fpt) : null; defs = { sfm: q.sfm, fpt: q.fpt ?? null };
  setIn('sfm', q.sfm); if (mode !== 'tap') setIn('fpt', q.fpt || '');
  // Thread on the generic path: feed/rev is the pitch from the TPI/pitch field, never the turning chip load (ME shop test, Dec 8).
  $('thrL').hidden = !TH();
  if (TH()) { const p = threadPitchIn(+$('tpi').value, $('pitchU').value); setIn('fpt', p ?? ''); FD = p ? { def: p, min: null, basis: 'DERIVED from thread pitch (feed/rev = pitch = 1/TPI) — fixed by geometry, not missing data' } : null; defs.fpt = p; }
  $('src').innerHTML = '';
  run();
}
function fill() { setupSum();
  const mm = mode === 'mill' || mode === 'drill';
  $('setup').hidden = isGen() || (mm && !$('tool').value);
  if (isGen() || (mm && !$('tool').value)) return fillGeneric();
  const t = curTool(), c = t?.conditions[$('cond').value];
  fillDia(c);
  if (mode === 'tap') { const th = threads.threads[$('thr').value]; setIn('d', th.d_in); setIn('fpt', th.pitch_in); }
  const d = inV('d'), cool = $('cool').value; LS.set('lastCoolant', cool);
  const shop = c?.status === 'shop-proven';
  let sp = c && pick(c.sfm, spdK(c.sfm?.unit)), fd = mode === 'tap' ? null : c && (feedAt(c.feed, d) ?? (c.feed == null && c.fzPerD ? fzFromPerD(c.fzPerD, d) : null));
  sp = lowEnd(sp); fd = lowEnd(fd);
  if (mode === 'drill' && c?.feed?.kind === 'fz' && fd) { const z = t.flutes; fd = z ? { ...fd, def: fd.def * z, min: fd.min && fd.min * z, max: fd.max && fd.max * z, basis: `feed/rev = printed chip load × ${z} flutes (printed)` } : null; } // every mode: range-only records start at the LOW end (labeled)
  OUTROW = mode === 'drill' && c && rowExcludes(c, d); if (OUTROW) { sp = null; fd = null; } // never borrow an out-of-size printed row
  if (shop) { if (sp) sp.basis = 'SHOP-PROVEN value, not manufacturer'; if (fd) fd.basis = 'SHOP-PROVEN value, not manufacturer'; }
  if (CUTFALL && fd && CUTFALL.factor !== 1) fd = { ...fd, def: fd.def * CUTFALL.factor, min: fd.min != null ? fd.min * CUTFALL.factor : fd.min, max: fd.max != null ? fd.max * CUTFALL.factor : fd.max };
  if (CUTFALL && (sp || fd)) { const pg = String(CUTFALL.page).match(/\d+/)?.[0] || '';
    const text = CUTFALL.factor === 0.75 ? `Estimate: ${CUTFALL.brand} ${CUTFALL.series}${pg ? ' p. ' + pg : ''}, chip load ×0.75 for slotting (shop rule, not ${CUTFALL.brand}'s number)` : `Estimate: ${CUTFALL.brand} ${CUTFALL.series}${pg ? ' p. ' + pg : ''}, ${CUTFALL.rowCut} row used for ${CUTFALL.cut} (no ${CUTFALL.cut} row printed)`;
    const est = { rung: 3, text, url: CUTFALL.url, brand: CUTFALL.brand, series: CUTFALL.series, page: pg ? 'p.' + pg : '' };
    if (sp) sp = { ...sp, est, basis: 'ESTIMATE' }; if (fd) fd = { ...fd, est, basis: 'ESTIMATE' }; }
  ESTTRY = false; if (ESTIMATES_ON && EST_MODES.includes(mode) && t && !ixTool() && matSel() && !shop && !CUTFALL && (!sp || (!fd && mode !== 'tap')) && !((mode === 'mill' || mode === 'drill') && printedAt(c, d))) {
    ESTTRY = true; const s = SUM.find(x => x.key === realKey()), e = estimate({ target: { ...s, mode }, targetTool: t, targetKey: s?.key, cands: estCands().map(x => ({ key: x.key, tool: toolBy(x.key) })).filter(x => x.tool), mat: matSel(), d, cool, need: { sfm: !sp, fpt: !fd && mode !== 'tap' } });
    if (!sp && e.sfm) sp = { def: e.sfm.def, min: null, max: null, est: e.sfm, basis: 'ESTIMATE' }; if (!fd && e.fpt) fd = { def: e.fpt.def, min: null, max: null, est: e.fpt, basis: 'ESTIMATE' }; }
  if (R3ON && !OUTROW && !sp && !fd && t && !ixTool() && matSel() && !shop && (mode === 'mill' || mode === 'drill') && !printedAt(c, d)) {
    const s = SUM.find(x => x.key === realKey()), e = borrowOther({ target: { ...s, mode, specs: t.specs }, targetTool: t, targetKey: s?.key, cands: r3Cands().map(x => ({ key: x.key, tool: toolBy(x.key) })).filter(x => x.tool), mat: matSel(), d });
    if (e.sfm && e.fpt) { sp = { def: e.sfm.def, min: null, max: null, est: e.sfm, basis: 'ESTIMATE' }; fd = { def: e.fpt.def, min: null, max: null, est: e.fpt, basis: 'ESTIMATE' }; } }
  if (t && !ixTool() && !shop && !CUTFALL && (!sp || (!fd && mode !== 'tap')) && !((mode === 'mill' || mode === 'drill') && printedAt(c, d))) {
    const fb = resolveFeed({ tool: packTool(t, realKey()), mat: matSel(), iso: matSel()?.iso || $('iso').value, mode, cut: mode === 'mill' ? $('cut').value : '', d, pool: loadedPacks(realKey()), baseline: BASE });
    if (fb?.step > 1) { if (!sp && fb.sfm) sp = asEst(fb, fb.sfm); if (!fd && fb.fpt && mode !== 'tap') fd = asEst(fb, fb.fpt); } }
  SP = sp; FD = fd; defs = { sfm: sp?.def ?? null, fpt: mode === 'tap' ? inV('fpt') : fd?.def ?? null };
  prefillEng(t, c, d);
  setIn('sfm', sp ? sp.def : ''); if (mode !== 'tap') setIn('fpt', fd ? fd.def : '');
  $('thrL').hidden = !TH(); if (TH()) { const p = threadPitchIn(+$('tpi').value, $('pitchU').value); setIn('fpt', p ?? ''); FD = p ? { def: p, min: null, basis: 'DERIVED from thread pitch (feed/rev = pitch = 1/TPI) — fixed by geometry, not missing data' } : null; defs.fpt = p; }
  const NO = '<span class="warn">not printed</span>';
  let h = '';
  if (!c) h = !t ? '' : (SP?.est?.text ? `<span class="r3w">${esc(SP.est.text)}</span>` : `<span class="warn">Nothing printed for this selection.</span>`) + (t?.notes ? `<br>${t.notes}` : '');
  else {
    const s = c.source, apU = c.ap ? toIn(1, c.ap.unit) : 1;
    const gun = !!t && isGun(t), thru = !gun && mode === 'drill' && cool === 'flood' && (m => m.includes('through') && !m.includes('flood'))(coolModes(c.coolant ?? '')); h = `<details><summary>${badge(c)}</summary><span class="tag">${c.status.toUpperCase()}</span> ${s.manufacturer} · ${s.catalog} · ${s.edition}${s.page ? ' · p.' + s.page : ''}${s.url ? ` · <a style="color:#9cf" href="${esc(s.url)}" target="_blank" rel="noopener">source</a>` : ''}`
      + (c.sourceGroup ? `<br>Source material group: “${c.sourceGroup}”` : '') + (s.notes ? `<br>${s.notes}` : '') + (t.notes ? `<br>${t.notes}` : '')
      + (c.altSources || []).map(a => `<br><b>Also published:</b> ${a.source.catalog}${a.source.page ? ' · p.' + a.source.page : ''}${a.sfm ? ` · speed ${a.sfm.value ?? a.sfm.start ?? `${a.sfm.min}–${a.sfm.max}`} ${a.sfm.unit}` : ''}${a.feed?.range ? ` · feed ${a.feed.range.value ?? `${a.feed.range.min}–${a.feed.range.max}`} ${a.feed.unit}` : ''}${a.source.url ? ` · <a style="color:#9cf" href="${esc(a.source.url)}" target="_blank" rel="noopener">source</a>` : ''}`).join('') + '</details>'
      + (c.ap?.value != null ? `<b>DOC ${shop ? '' : 'manufacturer '}stated:</b> ${(c.ap.value * apU).toFixed(3)} in (${c.ap.value} ${c.ap.unit})` : c.ap ? `<br><b>DOC ${shop ? '' : 'manufacturer '}${c.ap.min != null ? 'min–max' : 'max'}:</b> ${c.ap.min != null ? (c.ap.min * apU).toFixed(3) + ' – ' : '≤ '}${(c.ap.max * apU).toFixed(3)} in (${c.ap.min ?? ''}${c.ap.min != null ? '–' : '≤'}${c.ap.max} ${c.ap.unit})` : (mode === 'turn' ? `<br><b>DOC:</b> ${NO}` : ''))
      + (c.apx || c.aex ? `<br>${c.apx ? `ap ${c.apx}×D` : ''}${c.apx && c.aex ? ', ' : ''}${c.aex ? `ae ${c.aex}×D` : ''} (manufacturer)` : '')
      + (c.woc ? `<br>Speed stated for ae = ${(c.woc * 100).toFixed(0)}% of D` : '')
      + (c.feed?.byWoc ? `<br>Chip load published at ae = ${Object.entries(c.feed.byWoc).map(([k, v]) => `${(+k * 100).toFixed(0)}%: ${typeof v === 'object' ? (v.value ?? `${v.min}–${v.max}`) : v} ${c.feed.unit}`).join(', ')}${fd ? '' : ' — set WOC to one of these'}` : '')
      + (c.noseRadius ? `<br>Nose radius ${c.noseRadius.value ?? c.noseRadius.label} ${c.noseRadius.unit}` : '') + (c.leadAngle ? ` · ${c.leadAngle.convention} ${c.leadAngle.deg}°` : '') + (c.toolLife ? ` · tool life ${c.toolLife} min` : '')
      + (c.insertWidth ? `<br>Insert width ${c.insertWidth.value ?? c.insertWidth.label} ${c.insertWidth.unit}` : '')
      + (c.note ? `<br><small>${c.note}</small>` : '') + (c.coolantNote ? `<br><small>${c.coolantNote}</small>` : '')
      + (thru ? `<br><span class="warn">Flood selected, but this drill's record calls for internal/through-tool coolant.</span> Record states: “${c.coolant}” (manufacturer)` : '')
      + (gun ? `<br><span class="warn">Gun drill: needs high-pressure through-tool coolant.</span> ${c.coolant ? `Record states: “${c.coolant}” (manufacturer)` : 'APP GUIDANCE, not manufacturer data'}` : '')
      + (c.coolant ? `<br>Coolant: ${c.coolant} (${shop ? 'shop record' : 'manufacturer stated'})` + (() => { const m = coolModes(c.coolant); return !m.length || gun || thru ? '' : m.includes(cool) ? ` · matches ${COOL_NAMES[cool]}` : `<br><span class="warn">Source states ${m.map(x => COOL_NAMES[x]).join('/')}; you selected ${COOL_NAMES[cool]}. Values are NOT converted between coolant modes.</span>`; })() : `<br><span class="warn">Coolant not stated in source; values not adjusted for ${COOL_NAMES[cool]}.</span>`);
  }
  if (mode === 'tap') { const th = threads.threads[$('thr').value];
    h += `<br><b>Tap drill 75%:</b> ${th.drill75_mm ? th.drill75_mm + ' mm / ' : ''}${th.drill75_in.toFixed(4)} in (geometry)${th.chart ? ' · chart pick ' + th.chart : ''}<br><small>${threads.source.formula}. ${th.chart ? threads.source.chart : ''}</small>`
    + ((t ? tapTypeOf(t) === 'form' : $('tapT').value === 'form') ? `<br><b>Form-tap drill:</b> ${c?.formDrill ? c.formDrill + ' (manufacturer chart)' : NO} <small>(the 75% chart above is for cutting taps)</small>` : '')
    + `<br><b>Rigid tap:</b> feed per rev = pitch (${th.pitch_in.toFixed(4)} in); IPM = RPM × pitch.`; }
  $('src').innerHTML = h; coolNote(); run();
}
// Mill engagement: stored as fraction of D; shown in % / xD or inches.
const frac = { ae: 0.25, ap: 1 };
const BALL = () => mode === 'mill' && $('kind').value === 'Ball nose';
const D = () => inV('d');
const LK = () => metric ? 25.4 : 1;
function readEng() { const d = D(); frac.ae = $('aeU').value === 'pct' ? +$('ae').value / 100 : (d ? +$('ae').value / LK() / d : 0);
  frac.ap = $('apU').value === 'xd' ? +$('ap').value : (d ? +$('ap').value / LK() / d : 0);
  $('aeX').textContent = $('aeU').value === 'pct' ? `= ${uLen(frac.ae * d)}` : `= ${(frac.ae * 100).toFixed(1)}% of D`;
  $('apX').textContent = $('apU').value === 'xd' ? `= ${uLen(frac.ap * d)}` : `= ${frac.ap.toFixed(2)}×D`; engTags(); }
function showEng() { const d = D(); $('ae').value = $('aeU').value === 'pct' ? +(frac.ae * 100).toFixed(2) : +(frac.ae * d * LK()).toFixed(metric ? 3 : 4);
  $('ap').value = $('apU').value === 'xd' ? +frac.ap.toFixed(3) : +(frac.ap * d * LK()).toFixed(metric ? 3 : 4); readEng(); }
$('aeU').onchange = () => { showEng(); run(); }; $('apU').onchange = () => { showEng(); run(); };
const mine = k => defs[k] == null || Math.abs(inV(k) - defs[k]) > (k === 'sfm' ? 2 : 5e-5);
const ovc = k => { const p = k === 'sfm' ? SP : FD; if (p?.est) return mine(k) ? { state: 'out', label: 'YOUR VALUE, NOT MANUFACTURER', note: 'changed from the ESTIMATE (an estimate has no manufacturer range)' } : { state: p.est.rung === 3 ? 'r3' : 'est', label: '' }; if (defs[k] == null || !p) return { state: mine(k) ? 'out' : 'mfr', label: 'YOUR VALUE, NOT MANUFACTURER', note: '' }; return classifyOverride(inV(k), p, k === 'sfm' ? 2 : 5e-5, k === 'sfm' ? 0 : 4); };
const ovHtml = o => `<span class="${o.state === 'out' ? 'warn' : 'adjw'}">${o.label}</span>${o.note ? `<br><span class="${o.state === 'out' ? 'warn' : 'adjw'}">${o.note}</span>` : ''}`;
const ovCls = o => o.state === 'out' ? 'mine' : o.state === 'within' ? 'adj' : o.state === 'r3' ? 'r3' : o.state === 'est' ? 'est' : '';
// Blue ESTIMATE body: label + basis; tapping it lists each source record (brand, series, coating, value, catalog/edition).
const estHtml = (e, dp, u) => `<details class="estd"><summary><span class="estw">ESTIMATE, not manufacturer data</span><br>from ${e.n} published ${esc(e.sources[0].brand)} tools (same type, material group, ${e.close ? 'sizes close to yours' : 'size range'}); lowest low end used ▸</summary>${e.sources.map(x => `<div class="estrow">${x.close ? `<span class="estw">size ${x.size[0] === x.size[1] ? sizeTxt(x.size[0]) : sizeTxt(x.size[0]) + '–' + sizeTxt(x.size[1])} — close to your ${sizeTxt(e.d)}, not exact</span> · ` : ''}${esc(x.brand)} ${esc(x.series)}${x.coating ? ' · ' + esc(x.coating) : ''} · <b>${u(x.value)}</b>${x.at ? ` at Ø${x.at.toFixed(4)} in` : ''} · ${esc(x.label)} · ${esc(x.source)}${x.url ? ` · <a style="color:#9cf" href="${x.url}" target="_blank" rel="noopener">source</a>` : ''}</div>`).join('')}</details>`;
// Purple rung 3: one other maker's row. The wording is the citation, not this tool's own number.
const r3Html = e => e?.text ? `<span class="r3w">${esc(e.text)}</span>${e.url ? ` · <a style="color:#e2c4ff" href="${esc(e.url)}" target="_blank" rel="noopener">source</a>` : ''}` : `<span class="r3w">Estimate from other maker: ${esc(e.brand)}, ${esc(e.series)}${e.page ? ', ' + esc(e.page) : ''}</span><br>not this tool's number · DERIVED${e.url ? ` · <a style="color:#e2c4ff" href="${esc(e.url)}" target="_blank" rel="noopener">source</a>` : ''}`;
// Review3 #10: short chip text = brand + series + size/material; full row label in title
const chipShort = (l, k) => { const t = curTool(), i = +k.slice(2), x = t?.conditions?.[i]; const r = x && rowDia(x);
  const sz = k[0] === 'd' ? l : r ? (f => `Ø ${r[0] <= 0 ? '≤' + f(r[1]) : r[1] >= 99 ? '≥' + f(r[0]) : f(r[0]) + (Math.abs(r[1] - r[0]) > 1e-4 ? '–' + f(r[1]) : '')} ${UL()}`)(x => (metric ? x * 25.4 : x).toFixed(metric ? 1 : 3)) : (L => { const [h, ...tl] = L.split(' — '), hs = h.split(/[,(]/)[0].trim(); return (x?.iso && !hs.startsWith(x.iso) ? x.iso + ' ' : '') + (tl.length ? hs.split(' ')[0] + ' · ' + tl.join(' ').slice(0, 26) : hs.slice(0, 24)); })(String(l).replace(/\s*\(other material\)$/, '')) + (k[0] === 'm' ? ' (other mat.)' : '');
  if (k[0] === 'd' || !x) return sz; // tool name is already on screen: show only what differs (material · op · size)
  const op = cutOf(x) || passOf(x), dz = r ? ` · Ø${(metric ? r[0] * 25.4 : r[0]).toFixed(metric ? 1 : 3)}${Math.abs(r[1] - r[0]) > 1e-4 && r[1] < 99 ? '–' + (metric ? r[1] * 25.4 : r[1]).toFixed(metric ? 1 : 3) : ''}` : '';
  let hr = (String(l).match(/\d+\s*-\s*\d+\s*(?:Rc|HRC)/i) || [''])[0].replace(/\s+/g, ''); const sz2 = sz.replace(/ \(other mat\.\)$/, hr ? ' ' + hr + ' (other mat.)' : ' (other mat.)');
  return r ? `${sz}${k[0] === 'm' ? ' (other mat.)' : ''} · ${op}` : `${sz2} · ${op}${dz}`; };
const chipHtml = a => a.map(([l, k]) => `<button class="chip" data-k="${k}" title="${String(l).replace(/"/g, '&quot;')}">${nice(chipShort(l, k))}</button>`).join('');
// Review3 #7: Groove/Part need the real stock Ø before any RPM is shown.
const GP = () => mode === 'turn' && /Groove|Part/.test($('top').value);
function stockAsk() { const g = GP(); if (mode === 'turn') $('dName').textContent = g ? 'Stock dia' : 'Start dia'; $('d').placeholder = g ? 'enter real stock Ø' : ''; if (g && !TUSER_D) $('d').value = ''; }
let TUSER_D = false, CALCN = '';
// Review3 #11 / tap-drill box: manufacturer tapDrill/formDrill → STANDARD chart → DERIVED 75%; form tap without mfr form drill → '—' + warning.
const mmOf = x => { const m = String(x).match(/\.\d+|\d+\.\d+/); return m ? (parseFloat(m[0]) * 25.4).toFixed(2) + ' mm' : ''; };
function tapDrillInfo(c) { const th = threads.threads[$('thr').value]; if (!th) return { val: '—', lbl: 'pick a thread', src: '' };
  const tt = curTool(), form = tt ? tapTypeOf(tt) === 'form' : $('tapT').value === 'form', mf = c?.tapDrill || (form && c?.formDrill),
    f75 = `${th.drill75_mm ? th.drill75_mm + ' mm / ' : ''}${th.drill75_in.toFixed(4)} in`;
  if (mf) return { val: mf, sub: /mm/.test(mf) ? '' : mmOf(mf), lbl: 'MANUFACTURER chart (this tap record)', src: 'MANUFACTURER' };
  if (form) return { val: '—', sub: '', lbl: '<span class="warn">Form tap: no manufacturer form-drill printed. The 75% drill is for cutting taps — do not use it.</span>', src: 'warn' };
  if (th.chart) return { val: th.chart, sub: mmOf(th.chart), lbl: `STANDARD chart, 75% thread (${threads.source.chart.split("'")[1] || 'tap-drill chart'}) · formula gives ${f75}`, src: 'STANDARD' };
  const cm = th.drill75_mm ? commonDrillMm(+th.drill75_mm) : null;
  return { val: th.drill75_in.toFixed(4) + ' in', sub: th.drill75_mm ? th.drill75_mm + ' mm' + (cm ? ` · <b>${cm} mm</b> common size` : '') : '', lbl: 'DERIVED (standard formula), 75% thread' + (cm ? ` · ${cm} mm = nearest standard metric drill (DERIVED common size, not manufacturer data)` : ''), src: 'DERIVED' + (cm ? ' · common size' : '') }; }
function tapBox() { const e = $('tdBox'); if (!e) return; e.hidden = mode !== 'tap'; if (mode !== 'tap') return;
  const k = tapDrillInfo(curTool()?.conditions[$('cond').value]);
  e.innerHTML = `<span class="tdl">Drill</span><b class="tdv">${esc(String(k.val))}</b>${k.sub ? `<span class="tdm">${k.sub}</span>` : ''}<small class="tds${k.src === 'warn' ? ' warn' : ''}">${k.src === 'warn' ? 'Form tap: no mfr drill — not the 75% cutting drill' : k.src}</small>`; }
let MILLRUN = null; // RPM and estimated HP of the mill card just drawn, for the beyond-most-spindles warning
function run() { MILLRUN = null; tapBox(); updateFindLink(); favMark();
  // Known tool, Cut = HEM: printed engagement on a printed HEM/HSM row prefills WOC/DOC; any missing engagement (or a non-HEM row used for HEM) defaults to DERIVED shop default 10% WOC, 2xD DOC (ME, Dec 29) unless you typed one.
  if (mode === 'mill' && !isGen() && $('tool').value) { const cK = curTool()?.conditions?.[$('cond').value], isHemRow = !!(cK && hemRow(cK, curTool())), m = mfgEng(cK, inV('d'));
    let ch = false;
    if ($('cut').value === 'HEM') {
      if (isHemRow && m.ae != null) { if (ENG.ae !== 'yours' && !(ENG.ae === 'mfg' && Math.abs(frac.ae - m.ae) < 1e-9)) { frac.ae = m.ae; ENG.ae = 'mfg'; ch = true; } }
      else if (ENG.ae !== 'yours' && ENG.ae !== 'hemdef') { frac.ae = 0.10; ENG.ae = 'hemdef'; ch = true; }
      if (isHemRow && m.ap != null) { if (ENG.ap !== 'yours' && !(ENG.ap === 'mfg' && Math.abs(frac.ap - m.ap) < 1e-9)) { frac.ap = m.ap; ENG.ap = 'mfg'; ch = true; } }
      else if (ENG.ap !== 'yours' && ENG.ap !== 'hemdef') { frac.ap = 2; ENG.ap = 'hemdef'; ch = true; }
    } else {
      if (ENG.ae === 'hemdef') { if (m.ae != null) { frac.ae = m.ae; ENG.ae = 'mfg'; } else { frac.ae = $('cut').value === 'Slot' ? 1 : 0.25; ENG.ae = 'default'; } ch = true; }
      if (ENG.ap === 'hemdef') { if (m.ap != null) { frac.ap = m.ap; ENG.ap = 'mfg'; } else { frac.ap = 1; ENG.ap = 'default'; } ch = true; }
    }
    if (ch) showEng(); }
  if (GP() && !(inV('d') > 0)) { $('src').innerHTML = ''; $('cards').innerHTML = `<div class="out"><span class="warn">Enter the real stock diameter first — RPM for ${$('top').value.toLowerCase()} comes from it.</span></div>`; $('bar').innerHTML = '<small>Enter stock Ø</small>'; return; }
  if (!curTool() && !isGen() && !(mode === 'mill' || mode === 'drill')) { const opt = $('tool').options[0]?.text ?? '', m = needMsg() ? needMsg() + ' to see speeds and feeds.' : (opt.includes('manufacturer data at Ø') ? 'Nothing printed at this diameter. Pick another size, or choose Generic / Unknown.' : /only, no (speed|feed) printed/.test(opt) ? opt.replace(/^Pick a tool — /, '') : `Pick a series, or choose Generic / Unknown.`);
    $('src').innerHTML = ''; $('cards').innerHTML = `<div class="out"><span class="warn">${m}</span></div>`; $('bar').innerHTML = `<small>${m}</small>`; return; } if (PART()) $('fD').value = '0'; if (mode === 'mill') readEng();
  if (ixTool()) return runIx();
  // Iscar BHR: "In case of a single or a stepped boring cutter configuration, only half the feed should be applied." Applied when Cutting edges = 1 (ME shop test, Dec 8).
  { const bc = curTool()?.conditions?.[$('cond').value];
    if (mode === 'bore' && /BHR/.test(curTool()?.series ?? '') && bc && (+$('z').value || 1) === 1 && FD && !FD.bhrHalf) {
      FD = { ...FD, bhrHalf: true, def: FD.def / 2, min: FD.min != null ? FD.min / 2 : FD.min, max: FD.max != null ? FD.max / 2 : FD.max, basis: `DERIVED: printed feed × 1/2 for a single cutter (Iscar: "only half the feed should be applied")` };
      if (!mine('fpt')) { setIn('fpt', FD.def); defs.fpt = FD.def; } } }
  const v = inV, tag = k => mine(k) && $(k).value ? ' <span class="tag warn">YOUR VALUE, NOT MANUFACTURER</span>' : '';
  const c = curTool()?.conditions[$('cond').value];
  let w = '';
  if (mode === 'mill' && c && !isGen()) { const hr = rowCutTag(c.label) || (hemRow(c, curTool()) ? 'hsm' : null);
    if (hr) { const isHsm = hr === 'hsm', matches = isHsm ? $('cut').value === 'HEM' : $('pass').value === 'Rough';
      if (!matches) w += `<div class="out"><span class="amb">This row is printed for ${isHsm ? 'HSM (light radial engagement)' : 'roughing'} (“${esc(c.label)}”). ${isHsm ? 'Use it only for a low-WOC HSM cut (Cut = HEM).' : 'Use it only when Pass = Rough.'} Check before running these numbers.</span></div>`; } }
  const gq = GENQ && GENQ.mode === mode && (isGen() || ((mode === 'mill' || mode === 'drill') && !$('tool').value)) ? GENQ : null;
  if (gq?.warn) w += `<div class="out"><span class="warn">${esc(gq.warn)}</span></div>`;
  if (gq?.caution) w += `<div class="out"><span class="amb">${esc(gq.caution)}</span></div>`;
  if (mode === 'tap' && matSel()?.id === 'd2-hard' && !(gq?.caution || '').includes('No maker prints a tap speed for D2')) w += `<div class="out"><span class="amb">No maker prints a tap speed for D2 at 50–62 HRC (nothing at 58+ HRC). Number shown is the nearest printed row, labeled on the source line.</span></div>`;
  if (mode === 'mill' && matSel()?.id === 'ductile-iron' && !isGen() && substrateOf(curTool()) === 'hss') { const c = curTool()?.conditions?.[$('cond').value], s = `${c?.sourceGroup || ''} ${c?.label || ''} ${c?.material || ''}`; if (!/ductile|nodular|spheroidal/i.test(s)) w += `<div class="out"><span class="amb">No maker prints an HSS end-mill row for ductile iron. Number shown is an ISO K (cast iron) group number, not a ductile-specific row.</span></div>`; }
  if (gq?.hardNote) w += `<div class="out"><span class="amb">${esc(gq.hardNote)}</span></div>`;
  if (gq?.ballNote) w += `<div class="out"><span class="amb">${esc(gq.ballNote)}</span></div>`;
  if (gq?.hemNote) w += `<div class="out"><span class="amb">${esc(gq.hemNote)}</span></div>`;
  // Known tool: same notes as the generic card (the flute count printed for the tool, and Garr's 2%-only chip load).
  if (mode === 'mill' && c && !isGen() && hemRow(c, curTool())) { const kt = curTool(), kf = +(kt.flutes || kt.specs?.flutes) || 0, zc = +$('z').value || 4;
    if (kf > 0 && kf !== zc) w += `<div class="out" id="hemFlute"><span class="amb">This HEM row is printed for a ${kf}-flute tool (${esc(kt.brand || '')} ${esc(kt.series || '')}); your card is set to ${zc} flute${zc === 1 ? '' : 's'}. Check the flute count before running these numbers.</span></div>`;
    if (/AT 2% RADIAL ENGAGEMENT/i.test(`${c.source?.notes ?? ''}`) && printedAe(c, kt) === 0.02) w += `<div class="out" id="hemAeOnly"><span class="mut">${esc(kt.brand || c.source?.manufacturer || 'The maker')} p. ${esc(String(c.source?.page || '').replace(/^p\.?\s*/, ''))} prints this chip load at 2% radial engagement only (“CHIPLOAD PER TOOTH (Fz) AT 2% RADIAL ENGAGEMENT”) and prints no WOC range, so the default WOC stays at the printed 2%. ${esc(kt.brand || c.source?.manufacturer || 'The maker')} also prints “ap = full flute length”.${ENG.ap === 'hemdef' ? ' DOC 2×D is the DERIVED shop default.' : ''}</span></div>`;
  }
  // HEM follow-ups (ME re-run, Dec 29): say when the printed HEM row is for a different flute count, and when Garr prints its chip load at 2% WOC only.
  if (gq?.hem && mode === 'mill') { const zc = +$('z').value || 4;
    if (gq.hemFl > 0 && gq.hemFl !== zc) w += `<div class="out" id="hemFlute"><span class="amb">This HEM row is printed for a ${gq.hemFl}-flute tool (${esc(gq.brand)} ${esc(gq.series)}); your card is set to ${zc} flute${zc === 1 ? '' : 's'}. Check the flute count before running these numbers.</span></div>`;
    if (gq.hemAeOnly) w += `<div class="out" id="hemAeOnly"><span class="mut">${esc(gq.brand)} p. ${esc(String(gq.page || '').replace(/^p\.?\s*/, ''))} prints this chip load at 2% radial engagement only (“CHIPLOAD PER TOOTH (Fz) AT 2% RADIAL ENGAGEMENT”) and prints no WOC range, so the default WOC stays at the printed 2%. ${esc(gq.brand)} also prints “ap = full flute length”; DOC 2×D is the DERIVED shop default.</span></div>`;
  }
  if (gq?.smallNote) w += `<div class="out" id="smallNote"><span class="amb">${esc(gq.smallNote)}</span><br><span class="mut">${esc(gq.shopHalf)}</span></div>`;
  if (gq?.note) w += `<div class="out"><span class="mut">${esc(gq.note)}</span></div>`; // gray
  const held = curTool();
  const rv = held && matSel() ? [...new Set((held.conditions || []).filter(c => c.review && isoOk(c)).map(c => c.review))] : []; // rows held back by holdReview
  if (rv.length) w += `<div class="warn">Check catalog: ${esc(rv.join('; '))}. The printed row for this material is held back until it is checked against the page, so the numbers below do not come from it.</div>`;
  else if (held && matSel() && !(held.conditions || []).some(c => isoOk(c) && (c.sfm || c.feed || c.printed))) w += `<div class="out"><span class="warn">${esc(noRowLine(held, matSel()))}</span></div>`;
  if (mode === 'turn') {
    if (c?.ap && v('apT')) { const u = toIn(1, c.ap.unit), a = v('apT'); if ((c.ap.min != null && a < c.ap.min * u - 1e-6) || a > c.ap.max * u + 1e-6) w += `<div class="warn">DOC ${a} in is outside the ${c.status === 'shop-proven' ? 'recorded' : 'manufacturer'} range</div>`; }
    if ($('top').value === 'Groove' || $('top').value === 'Part' && c?.insertWidth) w += `<div class="out">${c?.insertWidth ? `Blade / insert width: ${c.insertWidth.value ?? c.insertWidth.label} ${c.insertWidth.unit} (manufacturer)<br>` : ''}${$('top').value === 'Part' ? '' : 'Reduce feed near center. <span class="tag">GENERAL GUIDANCE, not manufacturer data</span>'}</div>`;
    if (v('len') && v('d') && v('len') / v('d') > 4 && $('sup').value === 'none') w += `<div class="warn">Slender part: L/D ${(v('len') / v('d')).toFixed(1)} > 4 with no support. Consider a tailstock or steady rest. <span class="tag">GENERAL GUIDELINE, not manufacturer data</span></div>`;
  }
  if (mode === 'drill' && v('hd') && v('d')) { const r = v('hd') / v('d'); w += `<div class="out">Hole depth ${uLen(v('hd'), 3)} = ${r.toFixed(1)}×D${r > 3 ? ' · <span class="warn">past ~3×D: consider peck drilling / chip clearing</span>' : ''} <span class="tag">GENERAL GUIDANCE, not manufacturer</span></div>`; }
  if (mode === 'bore' && v('so')) { if (!(v('bd') > 0)) w += `<div class="out">Enter bar dia to check stickout. Bore dia is the hole being cut, not the bar. <span class="tag">Bar dia not entered</span></div>`;
    else { const lim = boreLimit($('shk').value), r = v('so') / v('bd');
      w += `<div class="${r > lim ? 'warn' : 'out'}">Bar L/D ${r.toFixed(1)}:1 (bar dia ${uLen(v('bd'))}, ${$('shk').value} shank, limit ~${lim}×D)${r > lim ? ' · past the usual limit: expect chatter; shorten stickout, use a ' + ($('shk').value === 'steel' ? 'carbide or ' : '') + 'damped bar, or reduce speed/feed' : ''} <span class="tag">GENERAL GUIDANCE, not manufacturer data</span></div>`; } }
  const t = curTool(), src = c ? (c.status === 'shop-proven' ? '⚠ SHOP-PROVEN, not manufacturer' : `${c.source.manufacturer} ${c.source.kind === 'label' ? 'box label' : 'catalog'}${c.source.page ? ' p.' + c.source.page : ''} ✓`) : '';
  const fpg = c?.feedSource && (c.feedSource.page ?? c.feedSource.catalog?.match(/p\.\s?(\d+)/)?.[1]), fsrc = c?.feedSource ? `${c.feedSource.manufacturer} catalog${fpg ? ' p.' + fpg : ''} ✓ (feed table)` : src;
  if (c && austGrade() && sulph303(c)) w += `<div class="warn">NOT A ${austGrade()} NUMBER: this ${esc(c.source?.manufacturer ?? '')} row is “${esc(c.sourceGroup ?? c.label)}”, i.e. sulphured free-machining stainless (303 type). ${austGrade()} is not sulphured; ${curTool()?.conditions.some(x => x.iso === 'M' && !sulph303(x) && x.sfm) ? 'pick an austenitic row under Conditions' : esc(c.source?.manufacturer ?? 'the maker') + ' prints no ' + austGrade() + ' row for this tool here'}.</div>`;
  if (c && matSel()?.sharedRow && matchMat(matSel(), c) === 'group') w += `<div class="warn">SHARED ROW: ${esc(c.source?.manufacturer ?? 'The maker')} prints “${esc(c.sourceGroup ?? c.label)}”, which names no ${esc(matSel().name.replace(/^Aluminum /, ''))}. It is a ${esc(matSel().sharedRow)} number, not a ${esc(matSel().name.replace(/^Aluminum /, ''))}-specific one.</div>`;
  if (c && matSel()?.id === 'p-mild' && medForMild(c)) w += `<div class="warn">${esc(mildCarbonNote(matSel(), c, curTool()))}</div>`;
  if (c?.paired) w += `<div class="warn">PAIRED BY THIS APP: speed and feed come from two different ${esc(c.source.manufacturer)} catalog pages, not one manufacturer row. Speed: “${esc(c.sourceGroup ?? c.label.split(' · speed table')[0])}” (${c.source.page ? 'p.' + esc(c.source.page) : 'speed table'}). Feed: “${esc(c.feedLabel)}” (${fpg ? 'p.' + esc(fpg) : 'feed table'}).</div>`;
  // User WOC differs from the WOC the maker printed its chip load at: rescale (ME safety report, Dec 29). Applies to every Cut value.
  const aePrinted = mode !== 'mill' ? null : c ? ((c.feed?.kind && c.feed.kind !== 'fz') ? null : printedAe(c, curTool())) : (gq?.aePrinted ?? null);
  const rs0 = aePrinted > 0 ? wocRescale(frac.ae, aePrinted) : null;
  // Above the printed WOC always rescale, whether the WOC is typed or a default. At or below it: bare printed chip load.
  const RS = rs0 && (rs0.state === 'rescaled' || (rs0.state === 'capped' && ENG.ae === 'yours')) ? rs0 : null;
  const rsNote = (fz) => {
    if (!RS || RS.state === 'same') return '';
    const pct = x => `${+(x * 100).toFixed(2)}%`, f = x => uFeed(x, 5).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '.0').replace(/^0(?=\.)/, '');
    const srcR = c ? `${c.source?.manufacturer || curTool()?.brand || ''} ${c.source?.page ? 'p. ' + String(c.source.page).replace(/^p\.?\s*/, '') : ''}`.trim()
      : `${gq?.brand || ''} ${gq?.page ? 'p. ' + String(gq.page).replace(/^p\.?\s*/, '') : ''}`.trim();
    if (RS.state === 'capped') return `Your WOC ${pct(RS.aeUser)} is below the printed WOC ${pct(RS.aePrinted)}. Chip load capped at ${c && mine('fpt') ? 'your chip load' : 'the printed'} ${f(fz)} ${UL()}/t; not raised above it.${srcR ? ' Source: ' + srcR + '.' : ''}`;
    return `DERIVED: ${c && mine('fpt') ? 'your chip load' : 'printed'} ${f(fz)} at ${pct(RS.aePrinted)} WOC rescaled to ${ENG.ae === 'yours' ? 'your WOC' : 'the default WOC'} ${pct(RS.aeUser)} = ${f(fz * RS.factor)} ${UL()}/t.${srcR ? ' Source: ' + srcR + '.' : ''}`;
  };
  const LV = curLive(); const BAR = []; const card = (k, val, b, cls = '', ov, rl) => `<div class="card ${cls}"${ov ? ` data-ov="${ov}"` : ''}><div class="k">${k}${ov ? ' <span class="tap">✎ tap to change</span>' : ''}</div><div class="v">${val}</div><div class="b">${b}</div>${ov && (cls === 'mine' || cls === 'adj') ? '<button class="sm rst" data-reset="' + ov + '">' + (rl ?? 'Reset to manufacturer') + '</button>' : ''}</div>`;
  const boreFz = mode === 'bore' && c?.feed?.kind === 'fz', fk = (mode === 'mill' ? 'Chip load' : mode === 'tap' ? 'Pitch' : TH() ? 'Feed = pitch' : 'Feed') + ` (${UL()}/${mode === 'mill' || boreFz ? 'tooth' : 'rev'})`, SPL = metric ? 'm/min' : 'SFM', FPL = metric ? 'Feed mm/min' : 'Feed IPM';
  let cards = '';
  const r3Tag = '<span class="r3w">ESTIMATE · source</span>';
  const tl = toolLifeOf(c), sfmSt = ovc('sfm').state, sfmB = SP?.est && sfmSt === 'r3' ? (gq?.sfmAdj ? `<span class="r3w">ESTIMATE · DERIVED: ${esc(gq.sfmAdj)}</span>` : r3Tag) : SP?.est && sfmSt === 'est' ? estHtml(SP.est, 0, x => uSp(x) + (metric ? ' m/min' : ' SFM')) : sfmSt !== 'mfr' && v('sfm') ? ovHtml(ovc('sfm')) : SP ? `${src} · ${SP.basis}${SP.min != null ? ` · range ${fmt(SP, 0)}` : ''}${tl ? ` · <b>at ${tl} min tool life</b> (source)` : ''}` : '';
  const fSt = ovc('fpt').state, fB = mode === 'tap' || TH() ? (TH() && !v('fpt') ? 'enter TPI or pitch' : 'DERIVED from thread pitch (feed/rev = pitch = 1/TPI) — fixed by geometry, not missing data') : false ? '' : mode === 'tap' ? 'DERIVED from thread pitch (feed/rev = pitch) — fixed by geometry, not missing data' : FD?.est && fSt === 'r3' ? r3Tag : FD?.est && fSt === 'est' ? estHtml(FD.est, 4, x => uFeed(x) + ' ' + UL() + (mode === 'mill' ? '/t' : '/rev')) : fSt !== 'mfr' && v('fpt') ? ovHtml(ovc('fpt')) : FD ? `${fsrc} · ${FD.basis}${FD.min != null ? ` · range ${fmt(FD, 4)}` : ''}` : '';
  const usesR3 = !!(SP?.est?.rung === 3 || FD?.est?.rung === 3);
  const PR = (mode === 'mill' && $('cut').value === 'HEM' && c && !hemRow(c, curTool())) ? null : (mode === 'mill' || mode === 'drill' || mode === 'bore' ? printedAt(c, v('d')) : null);
  let half = '';
  if (PR) { const r = printedRun(PR, { dIn: v('d'), z: v('z'), maxRpm: v('maxRpm') });
    if (mode === 'mill' && RS && r.ipm != null) { const origFz = r.fz ?? (v('z') > 0 && r.rpm > 0 ? r.ipm / (r.rpm * v('z')) : null);
      if (origFz != null) { const n = rsNote(origFz); if (n) w = '<div class="out" id="wocRescale"><b>' + esc(n) + '</b></div>' + w; }
      r.ipm *= RS.factor; if (r.fz != null) r.fz *= RS.factor; }
    const ps = `${src} · printed for Ø${PR.key} ${PR.unit}`;
    if (mode === 'mill' && c && hemRow(c, curTool()) && thinIncluded(c)) w += `<div class="mut" style="margin-top:10px">${esc(thinIncludedNote(t?.brand))}</div>`;
    const capT = r.capped ? `<span class="warn">CAPPED: printed ${PR.rpm} RPM scaled to ${mineCaps() ? `your max (${MYRPM()})` : LV?.rpm ? 'live-tool max RPM (YOUR VALUE)' : 'machine max'}; feed scaled by the same ratio</span> · ` : '';
    MILLRUN = { rpm: r.rpm, hp: mode === 'mill' && r.ipm != null ? r.ipm * frac.ae * v('d') * frac.ap * v('d') * (UNIT_HP[c?.iso || matSel()?.iso] ?? 1) : null };
    if (r.capped) BAR.capped = true; BAR.push(['RPM', Math.round(r.rpm)], [metric ? 'mm/min' : 'IPM', r.ipm != null ? uIpm(r.ipm) : '—']); cards += (mode === 'mill' && LV && r.ipm != null && r.rpm > 0 ? card(metric ? 'Feed mm/rev' : 'Feed IPR', uFeed(r.ipm / r.rpm), 'DERIVED (printed table feed ÷ printed RPM) · for the lathe live-tool feed') : '') + card('RPM', Math.round(r.rpm), capT + 'MANUFACTURER PRINTED · ' + ps) + (r.ipm != null ? card(FPL, uIpm(r.ipm), capT + (RS ? 'DERIVED for your WOC from ' : '') + 'MANUFACTURER PRINTED table feed' + (PR.tableFeed.unit === 'mm/min' ? ` (${PR.tableFeed.value} mm/min)` : '') + ' · ' + ps) : card(FPL, '—', 'no table feed printed at this diameter', 'none'))
      + card(SPL, uSp(r.sfm), 'DERIVED from printed RPM × diameter') + (r.fz != null ? card(mode === 'drill' ? 'IPR' : 'Chip load', uFeed(mode === 'drill' ? r.ipm / r.rpm : r.fz), (RS ? 'DERIVED for your WOC from printed feed ÷ (RPM' : 'DERIVED from printed feed ÷ (RPM') + (mode === 'drill' ? ')' : ' × flutes)')) : ''); }
  else {
  const noEst = ESTTRY ? '<span class="estw">No estimate available</span> (fewer than 2 matching published tools from this maker)' : '';
  half = c && !v('sfm') && c.feed && !c.sfm ? (allMat(c) ? 'Feed table, all materials: feed only, no speed printed' : 'feed only, no speed printed') : c && v('sfm') && !v('fpt') && c.sfm && !c.feed && mode !== 'tap' && !TH() ? 'speed only, no feed printed' : '';
  let srcC = '';
  srcC += v('sfm') ? card(SPL, uSp(v('sfm')), sfmB + (c && austGrade() && sulph303(c) && !SP?.est ? ` · <b>row is for sulphured stainless (303 type), not ${austGrade()}</b>` : '') + (c && matSel()?.id === 'p-mild' && medForMild(c) && !SP?.est ? ' · <b>row is for medium- or high-carbon steel, not 1018/A36</b>' : '') + (SP?.est ? (ovc('sfm').state === 'out' ? ` · ESTIMATE was ${uSp(SP.def)}` : '') : ovc('sfm').state !== 'mfr' && SP ? ` · manufacturer ${fmt(SP, 0)}` : ''), ovCls(ovc('sfm')) + (sfmSt === 'r3' ? ' wide' : ''), SP ? 'sfm' : '', SP?.est ? 'Reset to estimate' : null) : card(SPL, '—', half || (c && allMat(c) ? 'Feed table, all materials: no speed printed' : noEst || 'no speed printed for this selection'), 'none');
  srcC += v('fpt') ? card(fk, uFeed(v('fpt')), fB + (mode !== 'tap' && !TH() && FD?.est ? (ovc('fpt').state === 'out' ? ` · ESTIMATE was ${uFeed(FD.def)}` : '') : mode !== 'tap' && !TH() && ovc('fpt').state !== 'mfr' && FD ? ` · manufacturer ${fmt(FD, 4)}` : ''), (mode !== 'tap' && !TH() ? ovCls(ovc('fpt')) : '') + (fSt === 'r3' ? ' wide' : ''), FD && mode !== 'tap' && !TH() ? 'fpt' : '', FD?.est ? 'Reset to estimate' : null) : (TH() && !threadPitchIn(+$('tpi').value, $('pitchU').value) ? card(fk, 'Enter TPI', 'Feed per rev = thread pitch; type the TPI (or pitch) above', 'none') : card(fk, '—', half || (mode !== 'tap' ? noEst || 'no feed printed for this selection' : ''), 'none'));
  let o = null, extra = '';
  if (v('sfm') && v('fpt') && v('d')) {
    if (mode === 'mill') { const aeIn = frac.ae * v('d'), thinIn = !!(c ? thinIncluded(c) && hemRow(c, t) : gq?.hem && gq.thinIn), skipThin = aePrinted > 0 || thinIn || !!(c && radialCovers(c, aeIn, v('d')) && passOf(c) === 'Finish');
      o = compute({ sfm: v('sfm'), d: v('d'), fpt: v('fpt'), z: v('z'), ae: aeIn, ap: frac.ap * v('d'), stickout: v('so'), maxRpm: v('maxRpm'), maxHp: v('maxHp'), iso: c?.iso || matSel()?.iso, thin: !skipThin, rpmD: BALL() ? ballEffDia(v('d'), frac.ap * v('d')) : 0, rescale: RS });
      o.skipThin = skipThin; o.thinIn = thinIn;
      if (RS) { const n = rsNote(v('fpt')); if (n) w = `<div class="out" id="wocRescale"><b class="${RS.state === 'capped' ? 'amb' : ''}">${esc(n)}</b></div>` + w; }
      extra = card('Est. power', metric ? (o.hp * 0.7457).toFixed(2) + ' kW' : (o.hp < 1 ? o.hp.toFixed(2) : o.hp.toFixed(1)) + ' HP', `DERIVED · DOC ${ENG.ap === 'mfg' ? 'manufacturer' : ENG.ap === 'yours' ? 'YOUR VALUE' : ENG.ap === 'hemdef' ? 'DERIVED shop default 2×D for HEM' : 'default'}, WOC ${ENG.ae === 'mfg' ? 'manufacturer' : ENG.ae === 'yours' ? 'YOUR VALUE' : ENG.ae === 'hemdef' ? 'DERIVED shop default 10% of D for HEM' : ($('cut').value === 'Slot' && frac.ae > 0.99 ? 'full slot' : 'default 25%')} · MRR ${metric ? (o.mrr * 16.387).toFixed(1) + ' cm³/min' : o.mrr.toFixed(3) + ' in³/min'} at WOC ${uLen(frac.ae * v('d'), 3)} × DOC ${uLen(frac.ap * v('d'), 3)}`) + (LV?.torqueNm && torqueNeedNm(o.hp, o.rpm) > LV.torqueNm ? (() => { const n = torqueNeedNm(o.hp, o.rpm), ft = LV.torqueU === 'ftlb'; return `<div class="card wide"><div class="b"><span class="warn">Live-tool torque: needs ~${ft ? (n / 1.35582).toFixed(1) + ' ft·lb' : n.toFixed(1) + ' N·m'} at ${Math.round(o.rpm)} RPM, your live tool max ${ft ? (LV.torqueNm / 1.35582).toFixed(1) + ' ft·lb' : LV.torqueNm + ' N·m'} (YOUR VALUE)</span> · reduce DOC/WOC · DERIVED from the power estimate (9549 × kW ÷ RPM)</div></div>`; })() : '') + (o.hpCapped ? `<div class="card wide"><div class="b"><span class="warn">feed cut to fit ${LV?.hp ? 'live-tool HP (YOUR VALUE)' : 'machine HP'}</span></div></div>` : ''); }
    if (BALL() && v('d') > 0) { const d = v('d'), apIn = frac.ap * d, aeIn = frac.ae * d, de = ballEffDia(d, apIn), sc = scallopHeight(d, aeIn);
      extra += card('Effective Ø (Deff)', uLen(de, 3), `DERIVED (geometry) · ${apIn >= d / 2 - 1e-9 ? `DOC ${uLen(apIn, 3)} ≥ D/2, so Deff = D` : `DOC ${uLen(apIn, 3)} < D/2: Deff = 2·√(DOC·(D − DOC))`} · RPM holds the SFM at Deff${de < d - 1e-9 ? ` (${(d / de).toFixed(2)}× the RPM at D)` : ''}`)
        + card('Scallop height', aeIn > 0 && aeIn < d ? uLen(sc, 4) : '—', aeIn > 0 && aeIn < d ? `DERIVED (geometry) · cusp between passes at stepover ${uLen(aeIn, 3)} on a ball R ${uLen(d / 2, 3)}` : 'stepover must be under D'); }
    if (mode === 'drill') o = drill({ sfm: v('sfm'), d: v('d'), ipr: v('fpt'), maxRpm: v('maxRpm') });
    if (mode === 'turn') { o = turn({ sfm: v('sfm'), d: v('d'), ipr: v('fpt'), ap: v('apT'), maxRpm: v('maxRpm') }); extra = TH() || PG() ? '' : card('MRR', metric ? (o.mrr * 16.387).toFixed(1) + ' cm³/min' : o.mrr.toFixed(2) + ' in³/min', 'DERIVED' + (o.capped ? ` at capped ${Math.round(o.sfmActual)} SFM` : ''));
      const d1 = PART() ? 0 : v('fD') || v('d'), cs = css({ sfm: v('sfm'), d0: v('d'), d1, maxRpm: v('maxRpm') });
      if (TH()) { const tf = threadFeed({ rpm: o.rpm, lead: v('fpt'), maxIpm: LS.get('machines', [])[$('mach').value]?.thrIpm }); o.rpm = tf.rpm; o.ipm = tf.ipm; const mx = LS.get('machines', [])[$('mach').value]?.thrIpm; o.thrW = tf.capped ? `<span class="warn">RPM capped by machine max threading feed ${mx} IPM</span> (your machine profile; replaces the 200 IPM rule of thumb) · ` : tf.high ? `<span class="warn">Threading feed ${Math.round(tf.ipm)} IPM is over ~200 IPM.</span> Shop rule of thumb (fallback, not manufacturer data) used because no machine max threading feed is set. Set it in the machine profile to replace this check. · ` : mx > 0 ? `within machine max threading feed ${mx} IPM · ` : ''; }
      if (TH()) extra = card('Constant RPM (G97)', `<span style="font-size:22px">G97 S${Math.round(o.rpm)}</span>`, (o.thrW || '') + `threading feed ${Math.round(o.ipm)} IPM (RPM × lead) · threading runs at a locked RPM · manufacturer SFM at part Ø${uLen(v('d'), 3)}` + (o.capped ? ` · <span class="warn">${capLbl(LV?.rpm)}</span>` : '') + ' · DERIVED'); else
      extra += card('RPM start → finish', `${Math.round(cs.rpm0)} → ${isFinite(cs.rpm1) ? Math.round(cs.rpm1) : '— (set a lathe profile for G50)'}`, `at Ø${uLen(v('d'), 3)} → Ø${uLen(d1, 3)}${PART() ? ' (part-off to center)' : ''} · DERIVED`)
        + card('CSS (G96)', `<span style="font-size:22px">G96 S${metric ? uSp(v('sfm')) : Math.round(v('sfm'))}<br>G50 S${v('maxRpm') || '—'}</span>`, (metric ? 'S in m/min (G21)' : 'S in SFM (G20)') + (cs.clampDia ? ` · RPM clamps at G50 below Ø${uLen(cs.clampDia, 3)}` : ' · <span class="warn">set a lathe profile for the G50 clamp</span>') + ' · DERIVED'); BAR.ipr = true; }
    if (mode === 'bore') { const edges = v('z') || 1; o = drill({ sfm: v('sfm'), d: v('d'), ipr: boreFz ? v('fpt') * edges : v('fpt'), maxRpm: v('maxRpm') }); }
    if (mode === 'tap') o = tap({ sfm: v('sfm'), d: v('d'), pitch: v('fpt'), maxRpm: v('maxRpm') });
    if (mode === 'tap') { const k = tapDrillInfo(c); extra = card('Tap drill', `<span style="font-size:22px">${k.val}</span>`, k.lbl, 'wide'); } // Review3 #11
    const namedEst = !!(SP?.est?.text || FD?.est?.text);
    const calc = usesR3 ? (namedEst ? '<span class="r3w">ESTIMATE</span>' : '<span class="r3w">uses an other-maker estimate, not this tool\'s number</span>') : SP?.est || FD?.est ? '<span class="estw">uses an ESTIMATE</span>' : ''; // Review3 #16: one CALCULATED note under the results
    const fzP = mode !== 'mill' ? [] : RS ? [
        ...(Math.abs(RS.factor - 1) > 1e-9 ? [`DERIVED WOC rescale -${(100 * (1 - RS.factor)).toFixed(0)}%`] : []),
        ...(Math.abs(stickoutFactor(v('so'), v('d')) - 1) > 1e-9 ? usedFzParts(frac.ae * v('d'), v('d'), v('so')).filter(s => s.startsWith('stickout')) : [])]
      : !o.skipThin ? usedFzParts(frac.ae * v('d'), v('d'), v('so')) : aePrinted > 0 ? usedFzParts(frac.ae * v('d'), v('d'), v('so')).filter(s => s.startsWith('stickout')) : [], soN = mode === 'mill' ? `${calc ? ' · ' : ''}<b>Using ${uFeed(o.fpt)} ${UL()}/t</b>${fzP.length ? ` (${fzP.map(s => `<span class="${s.startsWith('thinning') ? (o.thin?.capped ? 'warn' : 'mut') : s.startsWith('stickout') ? 'warn' : ''}">${s}</span>`).join(', ')}) · DERIVED (app's rule, not manufacturer)` : ' (catalog chip load, no adjustments)'}` : '';
    if (mode === 'mill' && RS && RS.state !== 'same') { /* the WOC rescale note at the top replaces the usual thinning note */ }
    else if (mode === 'mill' && aePrinted > 0) w += '<div class="mut" id="printedWoc" style="margin-top:10px">' + esc(printedWocNote(c ? hemRow(c, curTool()) : !!gq?.hem)) + '</div>' + (o.thinIn ? '<div class="mut" style="margin-top:10px">' + esc(thinIncludedNote(c ? t?.brand : gq?.brand)) + '</div>' : '');
    else if (mode === 'mill' && o.thinIn) w += `<div class="mut" style="margin-top:10px">${esc(thinIncludedNote(c ? t?.brand : gq?.brand))}</div>`;
    else if (mode === 'mill' && o.thin && o.thin.factor > 1 + 1e-6) { const note = thinNote({ brand: t?.brand || SP?.est?.brand || 'the maker', ae: frac.ae * v('d'), d: v('d'), fpt: v('fpt'), th: o.thin }); w += o.thin.capped ? `<div class="out"><span class="warn">${esc(note)}</span></div>` : `<div class="mut" style="margin-top:10px">${esc(note)}</div>`; }
    const boreRpmB = mode === 'bore' ? `DERIVED from SFM at the bore diameter (the hole being cut) ${uLen(v('d'))}` : '';
    const boreIpmB = mode !== 'bore' ? '' : boreFz ? `DERIVED: RPM × feed/tooth × ${v('z') || 1} cutting edge${(v('z') || 1) === 1 ? '' : 's'}. Feed is the manufacturer per-tooth value` : 'DERIVED: RPM × feed/rev. Feed is the manufacturer per-rev value';
    cards += (mode === 'mill' && LV && iprFromFz(v('fpt'), v('z')) ? card(metric ? 'Feed mm/rev' : 'Feed IPR', uFeed(iprFromFz(v('fpt'), v('z'))), 'DERIVED (printed chip load × Z flutes) · for the lathe live-tool feed') : '') + card('RPM', Math.round(o.rpm), [(o.capped ? `<span class="warn">${capLbl(LV?.rpm)}</span>` : ''), calc, boreRpmB].filter(Boolean).join(' · ')) + (TH() ? '' : card(FPL, uIpm(o.ipm, mode === 'mill' ? 1 : 2), [calc + soN, boreIpmB].filter(Boolean).join(' · '))) + extra;
    if (mode === 'mill') MILLRUN = { rpm: o.rpm, hp: o.hp };
    if (o.capped) BAR.capped = true;
    BAR.push(['RPM', Math.round(o.rpm)], BAR.ipr ? [metric ? 'mm/rev' : 'IPR', uFeed(v('fpt'))] : [metric ? 'mm/min' : 'IPM', uIpm(o.ipm, mode === 'mill' ? 1 : 2)]);
  }
  // Parting shop advice (ME, Dec 8): two gray lines right after the SFM / feed cards, not catalog numbers.
  let partAdvice = '';
  if (PART() && v('sfm') > 0) {
    const mx = v('maxRpm'), LBL = 'Shop advice (ME), not a catalog number';
    const a = mx > 0 ? `In G96 the RPM climbs as the blade heads to center. Clamp RPM (machine Max RPM): <b>${Math.round(mx)}</b> RPM.`
      : 'In G96 the RPM climbs as the blade heads to center. Set a G50 RPM clamp (enter your machine Max RPM) next to the SFM.';
    const f = v('fpt'), b = f > 0 ? `Cut feed about 50% for the last ~1/8" before center so the part doesn\'t snap off: <b>${uFeed(f / 2)}</b> ${metric ? 'mm/rev' : 'IPR'} (half of ${uFeed(f)}).`
      : 'Cut feed about 50% for the last ~1/8" before center so the part doesn\'t snap off.';
    partAdvice = `<div class="out mut" id="partAdvice"><div><span class="mut">${LBL}:</span> ${a}</div><div><span class="mut">${LBL}:</span> ${b}</div></div>`;
  }
  srcC += partAdvice;
  cards += srcC;
  }
  $('apT').closest('label').style.display = PG() ? 'none' : '';
  if (c && !PG()) { const apU = c.ap ? toIn(1, c.ap.unit) : 1, d = v('d'); let doc = [];
    if (c.ap?.value != null) doc.push(`DOC ${(c.ap.value * apU).toFixed(3)} in`); else if (c.ap) doc.push(`DOC ${c.ap.min != null ? (c.ap.min * apU).toFixed(3) + '–' : '≤ '}${(c.ap.max * apU).toFixed(3)} in`);
    if (c.apx) doc.push(`DOC ${c.apx}×D${d ? ` = ${(c.apx * d).toFixed(3)} in` : ''}`); if (c.aex) doc.push(`WOC ${c.aex}×D${d ? ` = ${(c.aex * d).toFixed(3)} in` : ''}`);
    if (PR?.ap) doc.push(`DOC ${PR.ap.value} ${PR.ap.unit} (printed for Ø${PR.key} ${PR.unit})`); if (PR?.ae) doc.push(`WOC ${PR.ae.value} ${PR.ae.unit} (printed for Ø${PR.key} ${PR.unit})`);
    if (c.woc) doc.push(`WOC ${(c.woc * 100).toFixed(0)}% of D`);
    if (c.feed?.byWoc) doc.push('WOC published at ' + Object.keys(c.feed.byWoc).map(k => (+k * 100).toFixed(0) + '%').join(', '));
    if (doc.length) cards += card('DOC / WOC', `<span style="font-size:22px">${doc.join('<br>')}</span>`, src, 'wide'); } // no card when it would only say No manufacturer data
  // nearest options with data, as chips
  let chips = []; const sig = x => JSON.stringify([x.iso, x.sfm, x.feed, x.ap, x.source?.catalog, x.source?.page]), seen = new Set(c ? [sig(c), c.label] : []);
  const fresh = x => { const s = sig(x); if (seen.has(s) || seen.has(x.label)) return false; seen.add(s); seen.add(x.label); return true; };
  if (t && (!c || !SP || !FD)) {
    if (OUTROW) t.conditions.map((x, i) => [x, i, rowDia(x)]).filter(([x, i, r]) => r && isoOk(x) && x.sfm && x.feed && String(i) !== $('cond').value && fresh(x)).sort((a, b) => Math.min(Math.abs(a[2][0] - inV('d')), Math.abs(a[2][1] - inV('d'))) - Math.min(Math.abs(b[2][0] - inV('d')), Math.abs(b[2][1] - inV('d')))).slice(0, 8).forEach(([x, i]) => chips.push([x.label, `c:${i}`]));
    if (c && !FD && c.feed && mode !== 'tap' && !OUTROW) diaList(c).slice(0, 12).forEach(x => chips.push([`Ø ${x.toFixed(4)} in`, `d:${x}`]));
    t.conditions.forEach((x, i) => { if (chips.length < 12 && String(i) !== $('cond').value && x.sfm && (mode === 'tap' || x.feed) && isoOk(x) && fresh(x)) chips.push([x.label, `c:${i}`]); });
    { const mi = matSel()?.iso; t.conditions.map((x, i) => [x, i]).sort(([a], [b]) => (b.iso === mi) - (a.iso === mi)).forEach(([x, i]) => { if (chips.length < 16 && x.sfm && (mode === 'tap' || x.feed) && !isoOk(x) && fresh(x)) chips.push([x.label + ' (other material)', `m:${i}`]); }); } // same ISO group first
  }
  { const sh = new Set(); chips = chips.filter(([l, k]) => { const q = chipShort(l, k); return !sh.has(q) && sh.add(q); }); } // 3 visible chips must differ
  const usesEst = !!(SP?.est || FD?.est), haveNums = v('sfm') > 0 && (mode === 'tap' || TH() || v('fpt') > 0), miss = !haveNums;
  const coolN = mode === 'drill' && c && !c.status?.startsWith('shop') && !(t?.conditions ?? []).some(x => x.coolant) ? `<div class="out">Coolant: this catalog gives one speed and feed for all coolants, so changing Coolant does not change these numbers.</div>` : '';
  const faceN = mode === 'turn' && $('top').value === 'Face' && (c || gq) ? `<div class="out">Face: catalogs don't print facing separately. Using the Turn numbers for ${c ? 'this insert' : 'the generic turning card'}.</div>` : '';
  $('cards').innerHTML = w + (PASSNOTE ? `<div class="out"><span class="${$('pass').value === 'Rough' ? 'amb' : 'warn'}" style="font-size:16px">${PASSNOTE}${$('pass').value === 'Rough' ? ' The feed shown may be a finishing feed; check it suits a rough cut.' : ''}</span></div>` : '') + faceN + coolN + (miss ? `<div class="out"><span class="warn">${TH() && (c || isGen()) && !threadPitchIn(+$('tpi').value, $('pitchU').value) ? 'Enter TPI (or pitch) to get feed and RPM.' : OUTROW ? 'This size is outside the printed row.' : half || 'Enter a diameter to estimate RPM and feed.'}</span>${chips.length ? '<br>Nearest options from this tool with data:<div class="chips">' + chipHtml(chips.slice(0, 3)) + (chips.length > 3 ? `</div><details class="morechips"><summary>more (${chips.length - 3})</summary><div class="chips">${chipHtml(chips.slice(3))}</div></details><div>` : '') + '</div>' : ''}</div>` : '') + `<div class="cards">${cards}</div>` + (gq?.text ? `<div class="out" id="srcOnce"><span class="r3w">${esc(gq.text)}</span>${gq.url ? ` · <a style="color:#e2c4ff" href="${esc(gq.url)}" target="_blank" rel="noopener">source</a>` : ''}</div>` : usesR3 && (SP?.est?.text || FD?.est?.text) ? `<div class="out" id="srcOnce">${r3Html(SP?.est || FD.est)}</div>` : '') + CALCN; CALCN = '';
  if (mode === 'turn' && $('top').value === 'Face' && !c && !gq) { // no facing record: point to Turn, invent nothing
    $('cards').innerHTML = `<div class="out"><span class="warn">Catalogs don't print facing separately. Use the Turn numbers for the same insert.</span><br><button id="faceTurn" class="chip">Switch Operation to Turn</button></div>`;
    $('faceTurn').onclick = () => { $('top').value = 'Turn'; fillBrand(); }; }
  $('out').hidden = true;
  beyondWarn();
  $('bar').innerHTML = BAR.length ? BAR.map(([k, x]) => `<span>${x} <small>${k}</small></span>`).join('') + `<small class="tn" title="${esc(t ? (mode === 'tap' ? geo(t) : short(t.series)) : '')}">${t ? (mode === 'tap' ? geo(t) : short(t.series)) : isGen() ? 'Generic / Unknown' : ''}</small>` + (usesR3 ? '<small class="r3w">ESTIMATE</small>' : usesEst ? '<small class="estw">ESTIMATE</small>' : '') : TH() && (t || isGen()) && !threadPitchIn(+$('tpi').value, $('pitchU').value) ? '<small>Enter TPI</small>' : `<small>${half || (isGen() ? 'Generic / Unknown' : 'Enter a diameter')}</small>`;
  if (noLimit()) $('bar').innerHTML += '<span class="warn" style="font-size:15px;width:100%">No machine selected — RPM not limited</span>';
  // Shop-floor: the sticky bar says when the RPM shown is a cap, and whose cap (IPM there is already at the capped RPM).
  if (BAR.capped) $('bar').innerHTML += `<span class="warn" id="barCap" style="font-size:15px;width:100%">${mineCaps() ? `RPM capped at your max (${MYRPM()})` : `RPM capped at ${LV?.rpm ? 'live-tool' : 'machine'} max (${v('maxRpm')})`} · IPM at capped RPM</span>`;
}
$('cards').onclick = e => { if (e.target.closest('.estd')) return; const rs = e.target.closest('[data-reset]')?.dataset.reset; if (rs) { setIn(rs, defs[rs]); return run(); }
  const ov = e.target.closest('[data-ov]'); if (ov && !ov.querySelector('input')) { const f = ov.dataset.ov, box = ov.querySelector('.v'), x = document.createElement('input');
    x.type = 'number'; x.inputMode = 'decimal'; x.step = 'any'; x.value = $(f).value; box.replaceChildren(x); x.focus(); x.select(); let done = false;
    const end = ok => { if (done) return; done = true; if (ok && +x.value > 0) $(f).value = x.value; run(); };
    x.onkeydown = ev => { if (ev.key === 'Enter') end(true); if (ev.key === 'Escape') end(false); }; x.onblur = () => end(true); return; }
  const k = e.target.closest('.chip')?.dataset.k; if (!k) return; const [ty, x] = k.split(/:(.*)/);
  if (ty === 'd') { setIn('d', +x); if (mode === 'mill') showEng(); fill(); }
  if (ty === 'c') { $('cond').value = x; fill(); recent(); }
  if (ty === 'm') { $('iso').value = ''; $('mat').value = ''; syncPick(); fillCond().then(() => { $('cond').value = x; fill(); recent(); }); } };
$('dPick').onchange = () => { if ($('dPick').value === '') return; setIn('d', +$('dPick').value); if (BDIA) return $('d').onchange(); if (mode === 'mill') showEng(); fill(); }; // brand list: re-rank Series by the picked Ø
// Favorites & recent setups
const FIELDS = ['iso', 'mat', 'brand', 'kind', 'top', 'tapT', 'hole', 'pass', 'cut', 'tool', 'cond', 'thr', 'd', 'z', 'sfm', 'fpt', 'aeU', 'apU', 'ae', 'ap', 'apT', 'so', 'nose', 'cb', 'len', 'sup', 'cool', 'fD', 'hd', 'bd', 'shk', 'genMat', 'genCoat'];
const snap = () => { const t = curTool(), c = t?.conditions[$('cond').value];
  const est = !!(SP?.est || FD?.est), r3 = SP?.est?.rung === 3 || FD?.est?.rung === 3;
  const who = isGen() ? 'Generic / Unknown' : (t ? t.brand + ' ' + t.series : '?');
  // Favorite name: thread or diameter and material, so the list is readable (ME shop test, Dec 8).
  const sizeTxt2 = mode === 'tap' ? ($('thr').selectedOptions[0]?.text ?? '').trim() : inV('d') > 0 ? `Ø${+$('d').value}` : '';
  const matTxt2 = ($('matPick').selectedOptions[0]?.text ?? '').trim();
  return { mode, name: `${mode}${sizeTxt2 ? ' ' + sizeTxt2 : ''}${matTxt2 ? ' · ' + matTxt2 : ''} · ${who} · ${isGen() ? (SP?.est?.text || '').slice(0, 80) : (c?.label ?? '')}${$('cb').value ? ' · ' + $('cb').value : ''}${r3 ? ' · ESTIMATE' : est ? ' · ESTIMATE' : ''}`, ...(est ? { est: true } : {}), v: Object.fromEntries(FIELDS.map(k => [k, $(k)?.value ?? ''])) }; };
function recent() { if (!curTool() && !isGen()) return; const s = snap(), r = LS.get('recent', []).filter(x => x.name !== s.name); r.unshift(s); LS.set('recent', r.slice(0, 8)); recallList(); }
function recallList() { const sel = $('recall'); if (!sel) return; sel.length = 1;
  for (const k of ['fav', 'recent']) { const l = LS.get(k, []); if (l.some(x => !MODES.includes(x.mode))) LS.set(k, migrate(l, SUM)); }
  forMode(LS.get('fav', []), mode).forEach(([x, i]) => sel.add(new Option('★ ' + x.name, 'f' + i))); forMode(LS.get('recent', []), mode).forEach(([x, i]) => sel.add(new Option('↺ ' + x.name, 'r' + i))); favMark(); }
const favAt = () => { const n = snap().name; return LS.get('fav', []).findIndex(x => x.name === n && x.mode === mode); };
const favMark = () => { const on = (curTool() || isGen()) && favAt() >= 0; $('fav').textContent = on ? '★' : '☆'; $('fav').style.color = on ? '#ffd400' : '#fff'; };
$('fav').onclick = () => { if (!curTool() && !isGen()) return; const f = LS.get('fav', []), i = favAt(); if (i >= 0) f.splice(i, 1); else f.unshift(snap()); LS.set('fav', f.slice(0, 30)); recallList(); favMark(); };
$('recall').onchange = async () => { const k = $('recall').value; if (!k) return; const s = LS.get(k[0] === 'f' ? 'fav' : 'recent', [])[+k.slice(1)]; if (!s) return;
  await setMode(s.mode); $('iso').value = s.v.iso; $('mat').value = resolveMatId(s.v.mat ?? ''); fillMat(); $('onlyData').checked = false; await fillBrand(); $('brand').value = s.v.brand;
  if (s.mode === 'mill' || s.mode === 'drill') LS.set('path', s.v.brand === GENERIC ? 'gen' : 'label');
  if (s.v.brand === GENERIC) { if (s.v.genMat) $('genMat').value = s.v.genMat; if (s.v.genCoat) $('genCoat').value = s.v.genCoat; if (s.v.kind) $('kind').value = s.v.kind; fillKind(); }
  else { await fillTool(); $('tool').value = s.v.tool; await fillCond(); }
  for (const k2 of FIELDS) if (!['iso', 'mat', 'brand', 'tool', 'sfm', 'fpt'].includes(k2)) $(k2).value = s.v[k2];
  fill(); $('sfm').value = s.v.sfm; $('fpt').value = s.v.fpt; run(); $('recall').value = ''; };
document.querySelectorAll('[data-mode]').forEach(b => { b.onclick = () => setMode(b.dataset.mode); b.hidden = !SUM.some(t => t.mode === b.dataset.mode); });
['top', 'tapT'].forEach(k => $(k).onchange = fillBrand); $('top').addEventListener('change', stockAsk); $('kind').onchange = fillTool; ['pass', 'cut', 'nose', 'cb'].forEach(k => $(k).onchange = fillCond); $('pass').onchange = () => mode === 'turn' ? fillTool() : fillCond();
['fD', 'hd', 'bd', 'so'].forEach(k => $(k).oninput = run); $('tpi').oninput = $('pitchU').onchange = () => isGen() ? fillGeneric() : fillCond(); $('shk').onchange = run; $('hole').onchange = () => { const k = $('tool').value; fillTool(); if ($('tool').value === k) fill(); };
$('unit').onclick = () => { const KS = [...LEN, 'sfm', 'fpt'], x = Object.fromEntries(KS.map(k => [k, $(k).value === '' ? '' : inV(k)])); metric = !metric; LS.set('metric', metric);
  KS.forEach(k => setIn(k, x[k])); $('aeU').options[1].text = $('apU').options[1].text = UL(); showEng(); $('sfmLbl').firstChild.textContent = metric ? 'Speed (m/min)' : 'SFM';
  $('feedLbl').firstChild.textContent = $('feedLbl').firstChild.textContent.replace(/\b(in|mm)\//, UL() + '/').replace(/\((in|mm)\)/, `(${UL()})`); $('unit').textContent = metric ? 'mm' : 'inch'; document.querySelectorAll('.u').forEach(e => e.textContent = `(${UL()})`); run(); };
$('matPick').onchange = () => { TUSER = false; const [i, rest] = $('matPick').value.split(':'); const [m, grade] = (rest ?? '').split('#'); $('iso').value = i; $('mat').value = m ?? '';
  const hit = grade && GRADE_ALIASES.find(g => g.grade === grade && g.id === m), nm = matSel()?.name ?? '';
  $('matNote').textContent = !hit ? (matSel()?.sharedRow ? `${nm}: rows that name ${nm.replace(/^Aluminum /, '')} come first. A row that names no ${nm.replace(/^Aluminum /, '')} is labeled shared ${matSel().sharedRow}, never passed off as ${nm.replace(/^Aluminum /, '')}-specific.` : '') : hit.how === 'standard' ? `${hit.grade} · standard class, same group as ${nm}. Not its own number in this app.` : hit.how === 'near' ? `${hit.grade} · nearest printed class: cold-work tool steel (D2). Not its own number in this app.` : hit.how === 'alias' ? '' : `${hit.grade} · in maker tables for this group. Same manufacturer rows as ${nm}, not a separate ${hit.grade} number.`;
  if (grade) syncPick(); fillBrand(); }; $('onlyData').onchange = fillBrand; $('brand').onchange = () => { GENBACK = isGen(); return fillKind(); }; $('cq').oninput = fillCond; $('tool').onchange = () => { TUSER = true; GUSER = false; $('cq').value = ''; fillGrade(''); }; $('grade').onchange = () => { GUSER = true; fillGrade(); updateFindLink(); }; $('mach').onchange = applyMachine;
$('cond').onchange = () => { fill(); recent(); }; $('cool').onchange = () => { if (mode === 'drill') { const k = $('tool').value; if (!TUSER) $('tool').value = ''; fillTool(); if ($('tool').value === k) fill(); } else fill(); }; $('thr').onchange = fillBrand; $('d').onchange = () => { TUSER = false; TUSER_D = inV('d') > 0; if (mode === 'mill') showEng(); if (mode === 'drill' || mode === 'mill' || mode === 'bore') { const k = $('tool').value; fillTool(); if ($('tool').value === k) return fill(); return; } fill(); };
['ae', 'aeU'].forEach(i => $(i).addEventListener('input', () => { if (i === 'ae') ENG.ae = 'yours'; readEng(); }));
['ap', 'apU'].forEach(i => $(i).addEventListener('input', () => { if (i === 'ap') ENG.ap = 'yours'; readEng(); }));
$('apT').addEventListener('input', () => { ENG.ap = 'yours'; engTags(); });
$('ae').onchange = () => { const prevAe = frac.ae; readEng(); if (Math.abs(frac.ae - prevAe) > 1e-6) ENG.ae = 'yours'; const t = curTool();
  if (t && mode === 'mill' && $('cut').value !== 'Slot' && ENG.ae === 'yours') { const i = preferFinish(t.conditions, frac.ae * inV('d'), inV('d'), c => isoOk(c) && c.sfm && c.feed && (!$('pass').value || passOf(c) === $('pass').value)); if (i != null && String($('cond').value) !== String(i) && [...$('cond').options].some(o => o.value === String(i))) { $('cond').value = String(i); fill(); return; } }
  if (isGen()) return fillGeneric();
  if (t?.conditions[$('cond').value]?.feed?.byWoc) fill(); };
$('genMat').onchange = () => { if ($('genMat').value === 'unsure') $('genCoat').value = 'uncoated'; if (isGen() || !$('tool').value) fillGeneric(); else fillTool(); };
$('pn').onchange = async () => { const hit = matchPart($('pn').value, SUM);
  GENBACK = !hit;
  if (hit?.multi) { $('pnNote').textContent = `${hit.n} tools match, from more than one brand: ${hit.multi.join('; ')}${hit.n > hit.multi.length ? '; …' : ''}. Pick the brand and series below.`; return; }
  if (!hit) { $('pnNote').textContent = 'Not found - using generic numbers'; $('brand').value = GENERIC; $('tool').value = ''; return fillKind(); }
  if (hit.mode && hit.mode !== mode) await setMode(hit.mode);
  if (!$('iso').value) { PNWAIT = true; $('pnNote').textContent = `Found: ${hit.brand} ${hit.series || ''}. Now pick the material.`; return; } // look it up once a material is picked
  PNWAIT = false;
  $('pnNote').textContent = ''; $('brand').value = hit.brand; TUSER = true; KEEP = hit.key; await fillKind(); KEEP = '';
  const opt = [...$('tool').options].find(o => o.value === hit.key || (GROUPS[o.value] || []).includes(hit.key));
  if (opt) { $('tool').value = opt.value; await fillGrade(''); } else { GENBACK = true; $('pnNote').textContent = 'Not found - using generic numbers'; $('brand').value = GENERIC; return fillKind(); } };
$('genCoat').onchange = () => { coatMark(); fillGeneric(); };
// Colour guide is the picker: tap a line to set Coated. A coating with no baseline row falls back to 'type unknown' (TiN numbers).
const coatMark = () => document.querySelectorAll('.cg').forEach(b => b.classList.toggle('on', b.dataset.coat === $('genCoat').value));
document.querySelectorAll('.cg').forEach(b => b.onclick = () => { const s = $('genCoat'), k = b.dataset.coat; s.value = [...s.options].some(o => o.value === k) ? k : 'unknown'; coatMark(); $('coatGuide').open = false; fillGeneric(); });
document.querySelectorAll('[data-path]').forEach(b => b.onclick = () => { const p = b.dataset.path; LS.set('path', p);
  if (p === 'gen') { if (!isGen()) { KNOWN = { pn: $('pn').value, brand: $('brand').value, tool: $('tool').value }; $('brand').value = GENERIC; $('tool').length = 0; $('pn').value = ''; $('pnNote').textContent = ''; return $('brand').onchange(); } pathUI(); }
  else { GENBACK = false; pathUI(); const k = KNOWN; KNOWN = null; if (k?.pn) { $('pn').value = k.pn; return $('pn').onchange(); }
    if (k?.brand) { $('brand').value = k.brand; TUSER = true; KEEP = k.tool; return fillKind().then(() => { KEEP = ''; if ([...$('tool').options].some(o => o.value === k.tool)) { $('tool').value = k.tool; fillGrade(''); } }); } } }); // no focus jump: keep the screen where it is so material stays in view
{ const mo = $('matPick').onchange; $('matPick').onchange = async (...x) => { await mo(...x); if (PNWAIT && $('iso').value) $('pn').onchange(); }; }
['z', 'sfm', 'fpt', 'ae', 'ap', 'apT', 'len'].forEach(k => $(k).oninput = run); $('sup').onchange = run;
if (LS.get('metric', false)) $('unit').onclick(); $('cool').value = LS.get('lastCoolant', 'flood'); machines(); { const m = LS.get('machines', [])[$('mach').value]; if (m) { const L = machLimits(m, mode, LIVE); MACHRPM = +L.rpm || 0; $('maxHp').value = L.hp || ''; } }
$('myRpm').value = LS.get('myRpm', '') || ''; setRpmLimit();
// Diameter updates live while typing, like Flutes and Max RPM (ME, Dec 1). Leaving the box still re-ranks the tool list (onchange).
$('d').oninput = () => { if (!(inV('d') > 0)) { if ($('d').value.trim() !== '') { $('src').innerHTML = ''; $('cards').innerHTML = '<div class="out"><span class="warn" style="font-size:28px">Enter a diameter above 0</span></div>'; $('bar').innerHTML = '<small>Enter a diameter</small>'; } return; } TUSER_D = true; if (mode === 'mill') showEng(); if (isGen()) return fillGeneric(); run(); };
$('myRpm').oninput = () => { LS.set('myRpm', MYRPM() || ''); setRpmLimit(); run(); };
recallList();
// Material is never remembered or defaulted: a fresh pick every open (Nathaniel, Nov 19 2026). A defaulted mild-steel number on a stainless part burns tools.
if (q.get('iso')) $('iso').value = q.get('iso');
if (q.get('mat')) $('mat').value = resolveMatId(q.get('mat')); fillMat();
if (q.get('d')) $('d').value = q.get('d');
for (const k of ['len', 'sup', 'apT', 'maxRpm']) if (q.get(k)) $(k).value = q.get(k);
await setMode(mode);
// Job survives reload except the material (ME shop test, Dec 8 #9; material stays "never remembered", Nathaniel Nov 19 2026).
{ const JOB = ['d', 'z', 'thr', 'top', 'cut', 'pass', 'tapT', 'hole'];
  const saved = LS.get('job', null);
  if (saved && !q.get('tool')) { if (MODES.includes(saved.mode)) { mode = saved.mode; setMode(mode); } for (const k of JOB) if (saved[k] != null && saved[k] !== '' && $(k) && !q.get(k)) $(k).value = saved[k]; }
  const saveJob = () => LS.set('job', { mode, ...Object.fromEntries(JOB.map(k => [k, $(k)?.value ?? ''])) });
  document.addEventListener('input', saveJob, true); document.addEventListener('change', saveJob, true); document.querySelectorAll('[data-mode]').forEach(b2 => b2.addEventListener('click', saveJob)); }
if (q.get('tool')) { const t = SUM.find(x => x.key === q.get('tool')); if (t) { LS.set('path', 'label'); $('onlyData').checked = false; if (t.sub && t.sub !== 'unspecified') $('genMat').value = t.sub; if (t.mode !== mode) await setMode(t.mode); await fillBrand(); $('brand').value = t.brand; KEEP = t.key; TUSER = true; await fillTool(); KEEP = ''; const g = Object.keys(GROUPS).find(k => GROUPS[k].includes(t.key)) ?? t.key; $('tool').value = g; await fillGrade(''); if ([...$('grade').options].some(o => o.value.startsWith(t.key + '|') && !o.disabled) && !$('grade').value.startsWith(t.key + '|')) { $('grade').value = [...$('grade').options].find(o => o.value.startsWith(t.key + '|') && !o.disabled).value; await fillCond(); } } }
if (q.get('cond')) { $('cond').value = q.get('cond'); fill(); }
{ const i = threads.threads.findIndex(t => t.name === '1/4-20'); if (i >= 0) $('thr').value = i; } // Review3 #11 default thread
if (q.get('thr')) { $('thr').value = q.get('thr'); fill(); }
if (q.get('d')) { $('d').value = q.get('d'); fill(); }
if (q.get('open')) document.querySelector('#src details')?.setAttribute('open', '');
{ const saved = LS.get('job', null); if (saved && !q.get('tool')) { for (const k of ['d', 'z', 'thr', 'top', 'cut', 'pass', 'tapT', 'hole']) if (saved[k] != null && saved[k] !== '' && $(k) && !q.get(k)) $(k).value = saved[k]; fill(); } }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

// MSC search for the exact tool picked. An ordering code (insert) is the whole search; otherwise brand, series, grade, size, flutes, type. Rebuilt on every run().
function mscBrand(b) { return ({ 'Allied': 'Allied Machine', 'Helical Solutions': 'Helical Solutions', 'Sandvik Coromant': 'Sandvik Coromant',  'Kodiak Cutting Tools': 'Kodiak', 'Sumitomo Electric Hardmetal': 'Sumitomo', 'Sumitomo Electric': 'Sumitomo', 'Mitsubishi Materials': 'Mitsubishi', 'KYOCERA SGS': 'SGS', 'Kyocera SGS': 'SGS', 'Dormer Pramet': 'Dormer', 'Lakeshore Carbide': 'Lakeshore', 'Data Flute': 'Data Flute', 'Garr Tool': 'Garr', 'Harvey Tool': 'Harvey Tool', 'Union Tool': 'Union Tool', 'ISCAR': 'Iscar', 'KORLOY': 'Korloy', 'FRAISA': 'Fraisa', 'MAPAL': 'Mapal' })[b]; }
function fracIn(x) { for (const den of [2, 4, 8, 16, 32, 64]) { const n = x * den; if (Math.abs(n - Math.round(n)) < 1e-4) { const w = Math.floor(Math.round(n) / den), r = Math.round(n) % den, g = (a, b) => b ? g(b, a % b) : a, k = g(r, den);
  return r ? `${w ? w + '-' : ''}${r / k}/${den / k}"` : `${w}"`; } } return +x.toFixed(4) + '"'; };
function findQuery() { const t = curTool(); if (!t || /shop-proven/i.test(t.brand)) return null; const c = t.conditions?.[$('cond').value] ?? {};
  const brand = /^Criterion\b/i.test(t.series) ? 'Criterion' : mscBrand(t.brand) ?? t.brand.replace(/\s+(Cutting Tools|Precision Tools|Coromant|Hardmetal)$/i, '');
  const blob = `${t.series} ${t.type ?? ''}`, ins = /insert|indexable|exchangeable|head|cutter|parting|groov|cut-off/i.test(blob) || mode === 'turn';
  const strip = x => String(x ?? '').replace(/[®™©]/g, '').replace(/\(.*?\)|\(.*$/g, ' ');
  let series = strip(t.series).split(/\s+[—–]\s+|[,:;]|\s-\s/)[0].replace(/\b\d\s*(fl|flutes?)\b|\b(series|list|grade|grades|inserts?|tools?|end ?mills?|drills?|taps?|turning|thread|threading|parting|grooving|cut-off|start values|recommended|cutting|conditions|standard|ball|nose|square|criterion|finish|boring|internal|external)\b/gi, ' ').replace(/&/g, ' ');
  series = series.split(/\s+/).filter(w => w && !/^(\d{1,2}x?|e\.g\.|and|for|of|the|with|&|\/|[-–—·])$/i.test(w) && w.toLowerCase() !== brand.toLowerCase() && !brand.toLowerCase().includes(w.toLowerCase())).slice(0, 3).join(' ');
  const gSel = $('grade'); let grade = !$('gradeL').hidden && gSel.selectedIndex >= 0 ? gSel.options[gSel.selectedIndex].textContent.replace(/ · .*$/, '') : (t.grade || t.coating || c.grade || '');
  grade = String(grade).split(/\s*[\/,]\s*|\s+or\s+/)[0].replace(/\(.*?\)/g, '').trim(); if (!/^[A-Z0-9][\w.\-]{1,11}$/i.test(grade) || /^(any|none|uncoated|carbide|hss|-)$/i.test(grade) && !/^(TiN|AlTiN|TiAlN|TiCN)$/i.test(grade)) grade = '';
  const codes = String(c.insert ?? '').split(/\s*\/\s*/).map(s => s.trim()).filter(s => /\d/.test(s) && /[A-Z]/.test(s) && /-/.test(s) && !/insert|negative|positive|inboard|outboard/i.test(s));
  // A printed ordering code is the MSC search. Extra words ("insert", series) keep the exact designation from matching.
  if (codes.length) { const g = grade && !codes[0].includes(grade) ? grade : ''; return [brand, codes[0], g]; }
  const insD = /\d/.test(c.insert ?? '') && /[A-Z]/.test(c.insert) && !/insert|negative|positive|inboard|outboard/i.test(c.insert) ? c.insert.trim() : '';
  const parts = [brand];
  if (insD) parts.push(insD); else if (series && !(grade && series.includes(grade))) parts.push(series); else if (series) parts.push(series);
  if (grade && !parts.join(' ').includes(grade)) parts.push(grade);
  if (mode === 'tap') { const th = threads.threads[$('thr').value]; if (th?.name) parts.push(th.name.replace(/^#/, '#')); parts.push('tap'); return parts; }
  const thMill = /thread ?mill/i.test(blob);
  if (!ins || mode === 'drill' && !/insert/i.test(t.type ?? '')) { const d = inV('d'); if (d > 0 && !thMill) { const mm = t.diameters_mm && !t.diameters_in || /metric|\bmm\b|ø/i.test(blob) && !/inch|fraction/i.test(blob); parts.push(mm ? `${+(d * 25.4).toFixed(2)} mm` : fracIn(d)); } }
  const zs = /(\d)\s*(?:fl\b|flutes?)/i.exec(t.series) ?? /^[A-Z]+\d+[A-Z]*-(\d)$/.exec(t.series.trim()), z = t.flutes || (zs ? +zs[1] : +$('z').value); if (mode === 'mill' && !ins && !thMill && z > 0) parts.push(`${z} Flute`);
  parts.push(thMill ? 'thread mill' : mode === 'mill' ? (ins ? (insD ? 'insert' : 'indexable mill') : 'end mill') : mode === 'drill' ? (insD || /insert/i.test(t.type ?? '') ? 'drill insert' : 'drill') : mode === 'bore' ? 'boring' : TH() ? 'threading insert' : PART() ? 'cut-off insert' : PG() ? 'grooving insert' : 'turning insert');
  return parts; }
function updateFindLink() {
  const a = $('findTool'); if (!a) return; const p = $('tool').value ? findQuery() : null;
  if (!p) { a.hidden = true; return; }
  const q = p.filter(x => x && !/^(undefined|null|NaN)$/.test(x) && !/DERIVED|MFR|YOUR VALUE/i.test(x)).join(' ').replace(/\s+/g, ' ').trim();
  a.href = 'https://www.mscdirect.com/browse/tn?searchterm=' + encodeURIComponent(q); a.dataset.q = q; a.textContent = 'Find this tool ↗'; a.title = 'MSC search: ' + q; a.hidden = false;
}

// ---- Indexable bodies: Inserts installed / Insert / Grade rows and the printed-only result cards.
function ixTool() { const t = curTool(); return IXON && mode === 'mill' && t?.bodies?.length ? t : null; }
let IXN = { key: '', user: false };
function fillIx() { if (!IXON) return; const t = ixTool(); $('ixRows').hidden = !t; $('zLbl').hidden = !!t || !$('zLbl').dataset.show.split(' ').includes(mode); if (!t) return;
  const rows = t.conditions.map((c, i) => [c, i]).filter(([c]) => c.kind === 'insert-selection' && isoOk(c)), s = $('ixIns'), prev = s.value; s.length = 0;
  if (!rows.length) s.add(new Option('No data: no insert printed for this material', ''));
  rows.forEach(([c, i]) => s.add(new Option(`${(c.subgroup ?? c.iso).replace('SMG v2 ', 'SMG ')} · ${c.insert} · ${c.grade}`, i)));
  const mp = c => matPref(matSel()?.id, c, matSel()), best = rows.slice().sort(([a], [b]) => mp(a) - mp(b))[0];
  s.value = rows.some(([, i]) => String(i) === prev) ? prev : best ? String(best[1]) : '';
  if (s.value !== '') $('cond').value = s.value; // printed recommended ap prefills DOC
  fillIxGrade(); ixInserts(); }
function fillIxGrade() { const t = ixTool(), f = t?.conditions[$('ixIns').value], g = $('ixGr'), prev = g.value; g.length = 0;
  if (!f) { g.add(new Option('No data', '')); return; }
  const gs = [...new Set(t.conditions.filter(c => c.kind === 'vc-by-grade' && c.subgroup === f.subgroup && c.sfm).map(c => c.grade))].sort((a, b) => (b === f.grade) - (a === f.grade));
  if (!gs.length) g.add(new Option(`No data: no speed printed for ${f.subgroup}`, ''));
  if (!gs.includes(f.grade)) g.add(new Option(`${f.grade} · No data (no speed printed for this grade)`, f.grade), 0);
  gs.forEach(x => g.add(new Option(x === f.grade ? `${x} · speed + feed printed` : `${x} · speed only, no feed printed`, x)));
  g.value = [...g.options].some(o => o.value === prev) && prev ? prev : f.grade; }
function ixInserts() { const b = bodyAt(ixTool(), inV('d')), n = $('ixN'), k = `${$('tool').value}|${b?.part ?? ''}`;
  if (k !== IXN.key) { IXN = { key: k, user: false }; } n.max = b?.z ?? ''; n.disabled = !b;
  if (!b) { n.value = ''; $('ixZn').textContent = '(pick a printed body)'; return; }
  if (!IXN.user || !(+n.value >= 1)) n.value = b.z; if (+n.value > b.z) n.value = b.z; if (+n.value < 1) n.value = 1; n.value = Math.floor(+n.value);
  $('ixZn').textContent = `(${b.z} pockets printed)`; }
$('ixIns').onchange = () => { $('cond').value = $('ixIns').value; fillIxGrade(); fill(); };
$('ixGr').onchange = () => run();
$('ixN').onchange = () => { IXN.user = true; ixInserts(); run(); };
const ixHost = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const ixCite = s => s ? `${esc(String(s.manufacturer).replace(/\s+Tools?$/i, ''))} catalog p.${esc(s.page)}${s.url ? ', hosted by ' + esc(ixHost(s.url)) : ''}` : '';
function paintEstimate(d, extra = '') {
  if (!(d > 0)) return false;
  const t = curTool(), fb = resolveFeed({ tool: t ? packTool(t, realKey()) : null, mat: matSel(), iso: matSel()?.iso || $('iso').value, mode, cut: mode === 'mill' ? $('cut').value : '', d, pool: loadedPacks(realKey()), baseline: BASE });
  if (!fb?.sfm || !(fb.fpt > 0)) return false;
  const z = +$('ixN')?.value || +$('z').value || t?.flutes || 4;
  const o = mode === 'mill' ? compute({ sfm: fb.sfm, d, fpt: fb.fpt, z, ae: (frac.ae > 0 ? frac.ae : 0.25) * d, ap: (frac.ap > 0 ? frac.ap : 1) * d, stickout: inV('so'), maxRpm: inV('maxRpm'), maxHp: inV('maxHp'), iso: matSel()?.iso }) : drill({ sfm: fb.sfm, d, ipr: fb.fpt, maxRpm: inV('maxRpm') });
  $('cards').innerHTML = `<div class="out"><span class="r3w">${esc(fb.text)}</span>${extra}</div><div class="cards"><div class="card r3 wide"><div class="k">RPM</div><div class="v">${Math.round(o.rpm)}</div></div><div class="card r3 wide"><div class="k">${metric ? 'mm/min' : 'IPM'}</div><div class="v">${uIpm(o.ipm, mode === 'mill' ? 1 : 2)}</div><div class="b"><span class="r3w">ESTIMATE</span></div></div></div>`;
  $('bar').innerHTML = `<span>${Math.round(o.rpm)} <small>RPM</small></span><span>${uIpm(o.ipm, mode === 'mill' ? 1 : 2)} <small>${metric ? 'mm/min' : 'IPM'}</small></span><small class="r3w">ESTIMATE</small>`;
  return true;
}
// Beyond most spindles (ME re-run, Dec 29): with no machine profile and no Max RPM, a mill card over 15,000 RPM or 20 HP gets a red line at the top.
// Text only; nothing is capped at an invented number. The user enters their own Max RPM, which caps RPM and scales IPM at the same chip load.
const BEYOND = 'Set your Max RPM; this is beyond most spindles.';
function beyondWarn() {
  if (mode !== 'mill' || !MILLRUN || !noLimit()) return;
  if (!(MILLRUN.rpm > 15000 || MILLRUN.hp > 20)) return;
  if ($('cards').querySelector('#beyond')) return;
  $('cards').insertAdjacentHTML('afterbegin', `<div class="out" id="beyond"><span class="warn" style="font-size:18px">${BEYOND}</span></div>`);
}

function runIx() { const t = ixTool(), d = inV('d'), body = bodyAt(t, d), f = t.conditions[$('ixIns').value], gr = $('ixGr').value; ixInserts();
  const card = (k, val, b, cls = '') => `<div class="card ${cls}"><div class="k">${k}</div><div class="v">${val}</div><div class="b">${b}</div></div>`, NO = '<span class="warn">—</span>';
  const done = (html, bar) => { $('cards').innerHTML = html; $('out').hidden = true; $('bar').innerHTML = bar + (noLimit() ? '<span class="warn" style="font-size:15px;width:100%">No machine selected — RPM not limited</span>' : '');
    $('cards').querySelectorAll('[data-ixd]').forEach(x => x.onclick = () => { setIn('d', +x.dataset.ixd); showEng(); fill(); });
    $('cards').querySelectorAll('[data-ixw]').forEach(x => x.onclick = () => { frac.ae = +x.dataset.ixw; ENG.ae = 'mfg'; showEng(); run(); }); };
  if (!body) { const chips = `<br>${t.bodies.map(b => `<button class="chip" data-ixd="${bodyDc(b)}">Ø ${bodyDc(b).toFixed(2)} in · ${esc(b.part)} · ${b.z} inserts</button>`).join(' ')}`; if (paintEstimate(d, chips)) return; return done(`<div class="out"><span class="warn">Pick a printed ${esc(t.series)} body. Seco prints these cutter diameters:</span>${chips}<br><small>${ixCite(t.bodies[0].source)}</small></div>`, '<small>Pick a printed body Ø</small>'); }
  if (!f) { if (paintEstimate(d)) return; return done(`<div class="out"><span class="warn">Seco prints no ${esc(t.series)} insert for this material. Showing a baseline estimate above if one loaded.</span></div>`, '<small>Estimate</small>'); }
  const wocs = indexableWocs(f), at = x => wocs.find(w => Math.abs(w - x) < 1e-6);
  if (at(frac.ae) == null && ENG.ae !== 'yours') { frac.ae = wocs[0]; ENG.ae = 'mfg'; showEng(); }
  const woc = at(frac.ae), pct = x => `${+(x * 100).toFixed(0)}%`, dc = bodyDc(body), sg = esc((f.subgroup ?? f.iso).replace('SMG v2 ', 'SMG '));
  if (woc == null) { const chips = `<br>${wocs.map(w => `<button class="chip" data-ixw="${w}">WOC ${pct(w)} = ${(w * dc).toFixed(3)} in</button>`).join(' ')}`; if (paintEstimate(d, chips)) return; return done(`<div class="out"><span class="warn">Seco prints fz for ${esc(f.insert)} only at ae = ${wocs.map(pct).join(', ')} of Dc (${ixCite(f.source)}).</span>${chips}</div>`, '<small>Pick a printed WOC</small>'); }
  if (ENG.ap !== 'yours' && f.ap?.value && d) { frac.ap = toIn(f.ap.value, f.ap.unit) / d; ENG.ap = 'mfg'; showEng(); }
  const P = indexablePair(t, f, gr, woc), ap = ENG.ap !== 'yours' && f.ap?.value ? toIn(f.ap.value, f.ap.unit) : frac.ap * d, n = +$('ixN').value || body.z;
  const o = P.sfm != null ? millIndexable({ sfm: P.sfm, body, inserts: n, fz: P.fz, woc, ap, maxRpm: inV('maxRpm'), maxHp: inV('maxHp'), iso: f.iso }) : null;
  const capTxt = o?.cappedBy === 'cutter' ? `<span class="warn">Limited by cutter max RPM</span> (${body.maxRpm} rpm, ${ixCite(body.source)}) · actual ${uSp(o.sfmActual)} ${metric ? 'm/min' : 'SFM'}` : o?.cappedBy === 'machine' ? `<span class="warn">${capLbl()}</span> · actual ${uSp(o.sfmActual)} ${metric ? 'm/min' : 'SFM'}` : '';
  let cards = card(metric ? 'Speed (m/min)' : 'SFM', P.sfm != null ? uSp(P.sfm) + (o?.cappedBy ? ` <small>→ ${uSp(o.sfmActual)}</small>` : '') : NO,
      P.sfm != null ? `${esc(gr)} · ${sg} · ae ${pct(woc)} · ${ixCite(P.vc.source)}` : `Seco prints no speed for ${esc(gr || 'this grade')} in ${sg} at ae ${pct(woc)}`)
    + card('RPM', o ? Math.round(o.rpm) : NO, o ? (capTxt || `SFM × 3.82 ÷ Dc ${dc.toFixed(2)} in`) : 'needs a printed speed')
    + card(`Chip load (${UL()}/insert)`, P.fz != null ? uFeed(P.fz) : NO, P.fz != null ? `${esc(f.insert)} · ${esc(f.grade)} · printed at ae ${pct(woc)} · ${ixCite(f.source)}` : P.fzWhy === 'grade' ? `Seco prints fz for ${esc(f.insert)} with ${esc(f.grade)} only; none for ${esc(gr)}` : 'not printed at this WOC')
    + card(metric ? 'mm/min' : 'IPM', o?.ipm != null ? uIpm(o.ipm) : NO, o?.ipm != null ? `RPM × ${o.inserts} insert${o.inserts > 1 ? 's' : ''} × fz${o.inserts < body.z ? ` · ${o.inserts} of ${body.z} pockets filled; fz unchanged` : ''}${o.hpCapped ? ' · <span class="warn">reduced to machine HP</span>' : ''}` : 'needs printed speed and feed');
  const apW = o?.apWarn ?? (ap > (body.apMax?.value ?? Infinity) + 1e-9);
  cards += card('Body', `<span style="font-size:22px">${esc(body.part)}</span>`, `Dc ${dc.toFixed(2)} in · ${body.z} pockets · max ${body.maxRpm} rpm · ap max ${body.apMax?.value ?? '?'} in${body.kapr ? ` · κr ${body.kapr.deg}° (Seco p.${esc(body.kapr.page)})` : ''} · ${ixCite(body.source)}`, 'wide')
    + card('DOC / WOC', `<span style="font-size:22px">DOC ${uLen(ap, 3)}<br>WOC ${pct(woc)} = ${uLen(woc * dc, 3)}</span>`, (apW ? `<span class="amb">DOC is over this insert's max ap ${body.apMax.value} in (${ixCite(body.source)})</span> · ` : '') + `recommended ap ${f.ap ? f.ap.value + ' ' + f.ap.unit : 'not printed'} (${ixCite(f.source)})`, 'wide');
  const note = `<div class="out"><small>fz used as printed at its WOC: no chip-thinning applied. Seco prints no entering-angle correction for ${esc(t.series)}, so none is applied. Speed and feed are both Seco rows for the same grade; nothing borrowed.</small></div>`;
  MILLRUN = o && o.ipm != null ? { rpm: o.rpm, hp: o.hp } : null;
    done((apW ? `<div class="out"><span class="amb">DOC ${uLen(ap, 3)} is over the ${body.apMax.value} in max ap for ${esc(body.insert)}.</span></div>` : '') + `<div class="cards">${cards}</div>` + note,
    (o && o.ipm != null ? `<span>${Math.round(o.rpm)} <small>RPM</small></span><span>${uIpm(o.ipm)} <small>${metric ? 'mm/min' : 'IPM'}</small></span>` : '<small>Estimate</small>') + `<small>${esc(body.part)}</small>`);
  beyondWarn();
  if (!o || o.ipm == null) { if (paintEstimate(d)) return; } }
