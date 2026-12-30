import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compute, rpm, thinFactor, drill, turn, tap, pick } from './calc.js';
const J = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const IDX = J('./data/index.json'); const ALL = m => IDX.files.flatMap(f => J('./data/' + f.file).tools).filter(t => t.mode === m);
assert.equal(Math.round(rpm(400, .5)), 3056);
assert.equal(+thinFactor(.05, .5).toFixed(3), 1.667);
compute({ sfm: 400, d: .5, fpt: .003, z: 4, ae: .25, ap: .5, stickout: 1.5, maxRpm: 10000, maxHp: 15, iso: 'P' });
// pick: start preferred, midpoint labeled, single value, nothing invented
assert.deepEqual(pick({ min: 50, start: 100, max: 150 }).def, 100);
assert.match(pick({ min: 40, max: 80 }).basis, /MIDPOINT/); assert.equal(pick({ min: 40, max: 80 }).def, 60);
assert.equal(pick({ value: 230 }).basis, 'manufacturer value');
assert.equal(pick({ min: 40 }).def, 40); assert.equal(pick({ min: 40 }).max, null); // min-only: source minimum, nothing invented assert.equal(pick(null), null);
// drill: Allied T-A carbide TiN, 4140 175-225 BHN, 15/16" (1C21T-0030): 230 SFM, .012 IPR
const ta = J('./data/allied-drill.json').tools[0].conditions.find(c => c.label === 'Alloy 4140/5140/8640 175-225 BHN · TiN');
assert.equal(ta.sfm.value, 230); const band = ta.feed.bands.find(([a, z]) => .9375 >= a && .9375 <= z); assert.equal(band[2], .012);
const dr = drill({ sfm: 230, d: .9375, ipr: .012 }); assert.equal(Math.round(dr.rpm), 937); assert.equal(+dr.ipm.toFixed(2), 11.25);
// turn: RPM cap and MRR
const t = turn({ sfm: 328, d: 2, ipr: .00984, ap: .04, maxRpm: 500 }); assert.ok(t.capped); assert.equal(t.rpm, 500);
assert.equal(+t.mrr.toFixed(3), +(500 * 2 / 3.82 * 12 * .04 * .00984).toFixed(3));
// tap: 1/4-20 at 60 SFM -> 917 RPM, IPM = RPM/20
const tp = tap({ sfm: 60, d: .25, pitch: .05 }); assert.equal(Math.round(tp.rpm), 917); assert.equal(+tp.ipm.toFixed(2), 45.84);
const th = J('./data/threads.json').threads; assert.equal(th.find(x => x.name === '1/4-20').drill75_in, .2013); assert.equal(th.find(x => x.name === 'M6x1').drill75_mm, 5.03);
// every loaded condition has a source and a feed/speed or explicit absence; no generic tools
for (const m of ['drill', 'turn', 'tap', 'mill']) for (const tl of ALL(m)) { assert.ok(!/generic/i.test(tl.brand)); for (const c of tl.conditions) assert.ok(c.source?.url || ["label","shop"].includes(c.source?.kind), tl.series); }
assert.ok(!IDX.files.some(f => /generic/i.test(f.file + f.brand)));
{ const { validate } = await import('./scripts/validate.mjs');
  const good = { schema: 1, brand: 'X', tools: [{ mode: 'drill', brand: 'X', series: 'S', conditions: [{ label: 'L', iso: 'P', status: 'verified', coolant: null, sfm: { min: 1, max: 2, unit: 'ft/min' }, feed: { kind: 'ipr', unit: 'in', range: { min: .001, max: .002 } }, source: { kind: 'catalog', manufacturer: 'X', catalog: 'C', edition: 'E', url: 'https://x' } }] }] };
  assert.deepEqual(validate(good), []);
  const bad = (f, re) => { const d = structuredClone(good); f(d.tools[0].conditions[0], d); assert.ok(validate(d).some(e => re.test(e)), re); };
  bad(c => delete c.source.url, /url/); bad(c => delete c.coolant, /coolant/); bad(c => c.sfm.unit = 'sfm', /unit/); bad(c => c.status = 'derived', /derivation/);
  bad(c => c.status = 'guess', /status/); bad(c => delete c.source.edition, /edition/); bad(c => c.source.kind = 'shop', /shop/); bad(c => c.sfm.min = 9, /min/); bad((c, d) => d.brand = 'Generic', /generic/); }
console.log('all tests pass');
const TJ = ALL('turn');
const thr = TJ.find(x => x.series === 'Threading IC908').conditions.find(c => c.label.startsWith('Grp 6')); assert.deepEqual([thr.sfm.min, thr.sfm.max], [100, 180]);
const nf = TJ.find(x => x.series === 'VNMG-NF IC807').conditions.find(c => c.label.startsWith('Grp 14')); assert.deepEqual([nf.sfm.min, nf.sfm.max], [100, 200]); assert.match(pick(nf.sfm).basis, /MIDPOINT/);
assert.equal(TJ.find(x => x.series.startsWith('BC8110')).conditions[0].sfm, null);
const em = ALL('tap').find(x => x.brand === 'Emuge').conditions.find(c => c.label.startsWith('P2.1')); assert.deepEqual([em.sfm.min, em.sfm.max], [7, 20]);
assert.equal(J('./data/allied-drill.json').tools[0].conditions[0].coolant, 'through-tool');
console.log('phase3 tests pass');
const sh = J('./data/shop.json').tools[0].conditions[0]; assert.equal(sh.status, 'shop-proven'); assert.notEqual(sh.status, 'verified');
assert.ok(TJ.every(t => t.conditions.every(c => (c.status === 'shop-proven') === (c.source.kind === 'shop'))));
const pe = TJ.find(x => x.series.startsWith('PENTA') && x.conditions[0].sfm).conditions[0]; assert.deepEqual([pe.sfm.min, pe.sfm.max, pe.feed.range.max], [60, 150, .05]);
// Recall dropdown: only setups saved in the current mode; legacy entries get mode from the tool record
{ const { inferMode, migrate, forMode } = await import('./recall.js');
  const tools = [{ key: 'a.json#0', mode: 'tap' }, { key: 'b.json#0', mode: 'mill' }];
  const saved = [{ mode: 'mill', name: 'm1', v: { tool: 'b.json#0' } }, { name: 'legacy', v: { tool: 'a.json#0' } }, { name: 'drill · X · Y', v: { tool: 'gone#9' } }, { mode: 'turn', name: 't1', v: {} }];
  assert.equal(inferMode(saved[1], tools), 'tap'); assert.equal(inferMode(saved[2], tools), 'drill');
  const m = migrate(saved, tools); assert.deepEqual(m.map(s => s.mode), ['mill', 'tap', 'drill', 'turn']);
  assert.deepEqual(forMode(m, 'tap').map(([s, i]) => [s.name, i]), [['legacy', 1]]);
  assert.deepEqual(forMode(m, 'mill').map(([s]) => s.name), ['m1']);
  for (const md of ['mill', 'drill', 'turn', 'tap']) assert.ok(forMode(m, md).every(([s]) => s.mode === md)); }
// Est. power: 1/2" 4FL in P steel, 400 SFM, .003 in/t, 25% WOC x 1xD DOC -> ~2.6 HP (not rounded to 0)
{ const o = compute({ sfm: 400, d: .5, fpt: .003, z: 4, ae: .125, ap: .5, stickout: 1.5, iso: 'P' });
  assert.ok(o.hp > 2 && o.hp < 3.5, String(o.hp)); assert.equal(+o.mrr.toFixed(3), +(o.ipm * .125 * .5).toFixed(3)); }
// Coolant classification: through-tool only when stated; no conversion.
{ const { coolModes } = await import('./calc.js');
  assert.deepEqual(coolModes('internal coolant recommended'), ['through']);
  assert.deepEqual(coolModes('valid for use with cutting fluid (table note)'), ['flood']);
  assert.deepEqual(coolModes('dry or air blast'), ['air', 'dry']); assert.deepEqual(coolModes(null), []); }
// Accupro: rows printed for >32/>42 HRC must not link to an (unhardened) app material
{ const d = JSON.parse(fs.readFileSync('data/accupro-mill.json'));
  const bad = d.tools.flatMap(t => t.conditions).filter(c => /[>]\s*\d+\s*HRC/.test(c.label) && c.materials?.length);
  assert.equal(bad.length, 0, 'hardened Accupro rows linked: ' + bad.map(c => c.label).slice(0, 3).join('; ')); }
// Accupro drills (p1 colour band + pp3-4 chart): hardness-limited rows unlinked, values as printed
{ const d = JSON.parse(fs.readFileSync('data/accupro-drill.json')), cs = d.tools.flatMap(t => t.conditions);
  assert.equal(cs.filter(c => /Over 35 Rc|[>]\s*\d+\s*(HRC|HB)/.test(c.label) && c.materials?.length).length, 0);
  assert.equal(d.tools.slice(0, 5).flatMap(t => t.conditions).length, 24); assert.equal(d.tools.slice(5).flatMap(t => t.conditions).length, 372);
  const ti = cs.find(c => c.label.startsWith('Titanium: Pure Titanium')); assert.equal(ti.feed.byDiameter['0.7500'].value, 0.008); assert.deepEqual([ti.sfm.min, ti.sfm.max], [65, 105]);
  const t4 = d.tools.find(t => t.diameters_in?.[0] === 0.5 && t.diameters_in[1] === 0.625), ha = t4.conditions.find(c => /^High Alloy.*Over 35 Rc/.test(c.label) && c.coolant === 'Dry');
  assert.equal(ha.sfm.value, 175); assert.deepEqual([ha.feed.range.min, ha.feed.range.max], [0.003, 0.0035]); }
// Accupro taps (p1): SFM only, feed = pitch
{ const cs = JSON.parse(fs.readFileSync('data/accupro-tap.json')).tools.flatMap(t => t.conditions);
  assert.equal(cs.length, 25); assert.ok(cs.every(c => c.feed === null));
  const m = cs.find(c => c.label.startsWith('Stainless Steels: Martensitic')); assert.deepEqual([m.sfm.min, m.sfm.max], [12, 35]); }
// Accupro thread mills (p2): SFM + FPT by diameter band
{ const cs = JSON.parse(fs.readFileSync('data/accupro-threadmill.json')).tools[0].conditions;
  assert.deepEqual(cs.map(c => c.sfm.value), [1700, 525, 100, 600, 600]);
  assert.deepEqual(cs[2].feed.bands, [[0.085, 0.235, 0.0003], [0.3, 0.37, 0.0006], [0.45, 0.49, 0.001], [0.62, 0.74, 0.0013]]); }
// strictMaterials rows (Accupro drill/tap/thread mill): no ISO-group fallback; "Under 35 Rc" is a ceiling
{ const { matchMat, hardnessHB } = await import('./calc.js'); const M = JSON.parse(fs.readFileSync('data/materials.json')), ms = M.materials ?? M, g = id => ms.find(m => m.id === id);
  assert.deepEqual(hardnessHB('Under 35 Rc')[0], 0);
  const row = { label: 'Carbon Alloy Steels: Free Cutting Mild Steel · <120 HB · Green Band', iso: 'P', strictMaterials: true };
  assert.equal(matchMat(g('4140-ann'), row), null); assert.equal(matchMat(g('p-mild'), row), null);
  assert.equal(matchMat(g('4140-ann'), { ...row, strictMaterials: undefined }), 'group'); // other brands keep group matching
  for (const f of ['drill', 'tap', 'threadmill', 'mill']) assert.ok(JSON.parse(fs.readFileSync(`data/accupro-${f}.json`)).tools.every(t => t.conditions.every(c => c.strictMaterials === true))); }
// link-materials: hardness numbers are not grades
{ const { matchIds } = await import('./scripts/link-materials.mjs');
  assert.deepEqual(matchIds('M', 'Austenitic stainless <321 HB'), []);
  assert.deepEqual(matchIds('M', 'Stainless 420 HB'), []);
  assert.deepEqual(matchIds('M', 'HRC 30 martensitic'), []);
  assert.deepEqual(matchIds('M', 'AISI 321, 347 stainless'), []); // 321/347 are not 304 or 316
  assert.deepEqual(matchIds('M', 'Stainless 304'), ['ss304']);
  assert.deepEqual(matchIds('M', 'Stainless steel 316'), ['ss316']);
  assert.deepEqual(matchIds('M', '304/316'), ['ss304', 'ss316']);
  assert.deepEqual(matchIds('P', 'AISI 4140, 300 HB'), ['p-alloy']); }
// 303 printed together with 304/316 is "shared", ranked after 303-specific rows.
{ const { shared303 } = await import('./calc.js');
  assert.equal(shared303({ materials: ['ss303', 'ss304'], sourceGroup: 'M 2.1 303/304/316/316L/321' }), true);
  assert.equal(shared303({ materials: ['ss303'], sourceGroup: 'Free-machining stainless 303' }), false); }
// Per-type diameter limits: legit large tools pass, lost-decimal keys fail.
{ const { diaProblem } = await import('./scripts/validate.mjs');
  assert.equal(diaProblem(4, 'in', { mode: 'mill', type: 'Slitting Saws', diameters_in: [1, 4] }), null);
  assert.equal(diaProblem(66, 'mm', { mode: 'drill', type: 'indexable drill', diameters_mm: [57, 66] }), null);
  assert.equal(diaProblem(5.5, 'in', { mode: 'drill', type: 'spade drill' }), null);
  assert.equal(diaProblem(10, 'in', { mode: 'mill', type: 'face mill' }), null);
  assert.ok(diaProblem(1030, 'in', { mode: 'mill', type: 'end mill' }));
  assert.ok(diaProblem(1181, 'in', { mode: 'drill', type: 'drill' }));
  assert.ok(diaProblem(2.5, 'in', { mode: 'mill', type: 'end mill', diameters_in: [0.03, 0.5] })); }
// printed RPM/table feed: shown as printed, scaled together only by the machine RPM cap.
{ const { printedAt, printedRun } = await import('./calc.js'); const { validate } = await import('./scripts/validate.mjs');
  const c = { printed: { unit: 'mm', byDiameter: { '6': { rpm: 10000, tableFeed: { value: 1270, unit: 'mm/min' } } } } };
  const e = printedAt(c, 6 / 25.4); assert.equal(e.rpm, 10000); assert.equal(printedAt(c, 0.25), null);
  const r = printedRun(e, { dIn: 6 / 25.4, z: 2, maxRpm: 0 }); assert.equal(r.rpm, 10000); assert.ok(Math.abs(r.ipm - 50) < 1e-9); assert.equal(r.capped, false);
  const k = printedRun(e, { dIn: 6 / 25.4, z: 2, maxRpm: 8000 }); assert.equal(k.capped, true); assert.ok(Math.abs(k.ipm - 40) < 1e-9); assert.ok(Math.abs(k.fz - r.fz) < 1e-12);
  const doc = { tools: [{ mode: 'mill', brand: 'X', series: 'S', type: 'Solid carbide end mill', flutes: 2, conditions: [{ label: 'P', iso: 'P', status: 'manufacturer', coolant: null, sfm: null, ...c,
    source: { kind: 'catalog', manufacturer: 'X', catalog: 'C', url: 'https://x', page: '1', retrieved: '2026-10-23' } }] }] };
  const errs = validate(doc, 't'); assert.deepEqual(errs.filter(x => /printed|no data/.test(x)), []); }
// Bore mode: fz and ipr both valid; fz still rejected on drills.
{ const { validate } = await import('./scripts/validate.mjs');
  const mk = (mode, kind) => ({ schema: 1, brand: 'X', tools: [{ mode, brand: 'X', series: 'S', type: 'boring head', conditions: [{ label: 'P', iso: 'P', status: 'verified', coolant: null, sfm: { min: 475, max: 925, unit: 'ft/min' }, feed: { kind, unit: 'in', range: { min: 0.001, max: 0.003 } },
    source: { kind: 'catalog', manufacturer: 'X', catalog: 'C', edition: 'e', url: 'https://x', page: '1', retrieved: '2026-10-23' } }] }] });
  assert.deepEqual(validate(mk('bore', 'fz'), 't'), []); assert.deepEqual(validate(mk('bore', 'ipr'), 't'), []);
  assert.ok(validate(mk('drill', 'fz'), 't').some(e => /fz/.test(e))); }
{ const { hardnessHB, matchMat, css, boreLimit } = await import('./calc.js');
  assert.deepEqual(hardnessHB('HB 180-250'), [180, 250]); assert.deepEqual(hardnessHB('48 - 52 HRC'), [451, 500]);
  const h13h = { id: 'h13-hard', iso: 'H', named: '\\bH13\\b', hb: [409, 500] };
  assert.equal(matchMat(h13h, { iso: 'H', label: 'Hardened tool steel 48 - 52 HRC' }), 'group');
  assert.equal(matchMat(h13h, { iso: 'H', label: 'Hardened 56 - 60 HRC' }), null);
  assert.equal(matchMat(h13h, { iso: 'H', label: 'H13 48 HRC' }), 'named');
  const c = css({ sfm: 500, d0: 4, d1: 0.5, maxRpm: 3000 }); assert.equal(c.rpm1, 3000); assert.ok(Math.abs(c.clampDia - 0.6366) < 1e-3);
  assert.equal(boreLimit('steel'), 4); assert.equal(boreLimit('carbide'), 6); console.log('review1 tests pass'); }
{ const { gradeList, pickGrade, geoName } = await import('./calc.js');
  const T = { conditions: [
    { grade: 'A1', iso: 'K', label: 'cast iron', sfm: 1 },
    { grade: 'B2', iso: 'P', label: 'steel', sfm: 1 },
    { grade: 'C3, D4', iso: 'P', label: 'steel · Priority: First choice', sfm: 1 },
    { grade: 'E5', iso: 'P', label: 'steel', sfm: null } ] };
  const ok = c => c.iso === 'P' && !!c.sfm, L = gradeList([{ key: 'f#0', tool: T }], ok);
  assert.deepEqual(L.map(o => o.g), ['B2', 'C3', 'D4', 'A1', 'E5'], 'data grades first in record order, no-data last');
  assert.deepEqual(L.map(o => o.has), [true, true, true, false, false]);
  assert.equal(pickGrade(L, '').pick.g, 'C3'); assert.equal(pickGrade(L, '').why, 'rec');
  assert.equal(pickGrade(L, 'f#0|B2').why, 'kept', 'user choice survives');
  assert.equal(pickGrade(L, 'f#0|A1').pick.g, 'C3', 'no-data choice not kept');
  const N = gradeList([{ key: 'k', tool: { conditions: [{ grade: 'X', label: 'steel', sfm: 1 }, { grade: 'Y', label: 'steel', sfm: 1 }] } }], () => true);
  assert.deepEqual(pickGrade(N, '').why, 'auto'); assert.equal(pickGrade(N, '').pick.g, 'X');
  assert.equal(pickGrade(gradeList([{ key: 'k', tool: T }], () => false), '').pick, null);
  assert.equal(geoName({ series: 'CB7015 turning grade (2015 catalogue, inch start values)', type: 'Turning insert grade — general turning', grade: 'CB7015' }), 'Turning inserts (pick grade below)');
  assert.equal(geoName({ series: 'TungCut AH7025', grade: 'AH7025' }), 'TungCut');
  console.log('grade tests pass'); }
{ const { fzFromPerD } = await import('./calc.js');
  const a = fzFromPerD({ min: 0.005, start: 0.006, max: 0.01 }, 0.5);
  assert.ok(Math.abs(a.def - 0.003) < 1e-12 && Math.abs(a.min - 0.0025) < 1e-12 && Math.abs(a.max - 0.005) < 1e-12);
  assert.match(a.basis, /^MFR FORMULA \(0\.006×D\)/); assert.doesNotMatch(a.basis, /DERIVED/);
  const b = fzFromPerD({ min: 0.005, max: 0.01 }, 10); assert.ok(Math.abs(b.def - 0.05) < 1e-12); assert.match(b.basis, /MFR FORMULA \(0\.005×D\), LOW END/);
  assert.equal(fzFromPerD({ start: 0.006 }, 0), null);
  console.log('fzPerD tests pass'); }
{ const { turnOpsOf } = await import('./calc.js');
  assert.deepEqual(turnOpsOf({ series: 'DGN inserts', type: 'parting / grooving insert' }), ['Part', 'Groove']);
  assert.deepEqual(turnOpsOf({ series: 'CNMG', type: 'turning insert' }), ['Turn']);
  console.log('turnOps tests pass'); }
{ const { matPref } = await import('./calc.js');
  assert.equal(matPref('4140-ann', { label: 'Low alloy steel, annealed (4140)' }), 0);
  assert.equal(matPref('p-alloy', { label: 'non-alloy steel and cast steel, free cutting steel' }), 2);
  assert.equal(matPref('4340-ht', { label: 'Unalloyed steel: C = 0.1–0.25%' }), 2);
  console.log('ME1 alloy pref tests pass'); }
{ const { matPref } = await import('./calc.js');
  assert.equal(matPref('ss304', { label: 'Austenitic stainless — CMC 05.21 / MC M1.0.0.AN' }), 0);
  assert.equal(matPref('ss304', { label: 'Ferritic/martensitic stainless — CMC 05.11' }), 2);
  assert.equal(matPref('ss316', { label: 'Austenitic stainless — CMC 05.21 / MC M1.0.0.AN' }), 0);
  assert.equal(matPref('ss316', { label: 'Ferritic/martensitic stainless — CMC 05.11' }), 2);
  console.log('ME2 austenitic pref tests pass'); }
{ const { threadPitchIn } = await import('./calc.js');
  assert.equal(threadPitchIn(20, 'tpi'), 0.05); assert.ok(Math.abs(threadPitchIn(1.5, 'mm') - 0.059055) < 1e-5); assert.equal(threadPitchIn(0, 'tpi'), null);
  console.log('ME3 thread pitch tests pass'); }
{ const { sizeRange, inRange } = await import('./calc.js');
  const t = { diameters_mm: [3, 20], conditions: [{ feed: { unit: 'in', byDiameter: { '0.125': 0.002, '0.5': 0.006 } } }] };
  const r = sizeRange(t); assert.ok(Math.abs(r[0] - 0.118) < 1e-3 && Math.abs(r[1] - 0.787) < 1e-3);
  assert.equal(inRange(r, 0.5), true); assert.equal(inRange(r, 1), false); assert.equal(inRange(null, 1), null);
  console.log('ME5 drill size range tests pass'); }
{ const { isTaperThread } = await import('./calc.js');
  assert.equal(isTaperThread('Rekord 2-KEG R15-VA NPT spiral flute'), true); assert.equal(isTaperThread('1/4-18 NPT'), true); assert.equal(isTaperThread('1/4-20 UNC'), false); assert.equal(isTaperThread('M8x1.25'), false);
  console.log('ME6 NPT tap tests pass'); }
{ const { tapName } = await import('./calc.js');
  assert.equal(tapName({ type: 'HSS-E machine tap; color code M; surface -; flute hand/angle R40°; lead DIN 2197 form C; hole types 1-2-3' }), 'HSS-E spiral flute R40° form C lead, color code M');
  assert.equal(tapName({ type: 'HSS-E machine tap; color code M; surface TI; flute hand/angle -; lead DIN 2197 form B' }), 'HSS-E form B lead, TI, color code M');
  console.log('ME7 Iscar tap name tests pass'); }
{ const { brandName } = await import('./calc.js');
  assert.equal(brandName('ISCAR'), 'Iscar'); assert.equal(brandName('Sumitomo Electric'), 'Sumitomo Electric Hardmetal'); assert.equal(brandName('KYOCERA SGS'), 'Kyocera SGS'); assert.equal(brandName('SGS'), 'Kyocera SGS'); assert.equal(brandName('Kyocera'), 'Kyocera');
  console.log('ME8 brand alias tests pass'); }
{ const { geoName } = await import('./calc.js');
  assert.equal(geoName({ mode: 'turn', grade: 'GC1125', series: 'GC1125 parting & grooving grade (Supplement 19.2 start values)', type: 'Parting and grooving insert grade — cutting speed recommendations' }), 'Parting and grooving inserts (pick grade below)');
  console.log('ME followup Sandvik parting name tests pass'); }
{ const { threadFeed } = await import('./calc.js');
  let r = threadFeed({ rpm: 4760, lead: 1 / 13 }); assert.ok(r.high && !r.capped && Math.round(r.ipm) === 366);
  r = threadFeed({ rpm: 4760, lead: 1 / 13, maxIpm: 150 }); assert.ok(r.capped && Math.round(r.rpm) === 1950 && r.ipm === 150);
  r = threadFeed({ rpm: 1000, lead: 1 / 13, maxIpm: 150 }); assert.ok(!r.capped && !r.high);
  console.log('thread feed cap tests pass'); }
{ const { tapTypeOf } = await import('./calc.js');
  assert.equal(tapTypeOf({ series: 'x', type: 'HSS-E machine tap; color code M; surface -; flute hand/angle -; lead DIN 2197 form B' }), 'point');
  assert.equal(tapTypeOf({ series: 'x', type: 'HSS-E machine tap; flute hand/angle R40°; lead DIN 2197 form C' }), 'flute');
  assert.equal(tapTypeOf({ series: 'InnoForm roll tap' }), 'form'); assert.equal(tapTypeOf({ series: 'List 16250', type: 'FORMING HSS-Co' }), 'form'); assert.equal(tapTypeOf({ series: 'Fluteless thread forming tap' }), 'form');
  console.log('ME10 #1 tap type tests pass'); }
{ const { pitchCovers } = await import('./calc.js');
  assert.equal(pitchCovers({ label: 'P1 … — WMP22G, pitch 1,5–5,0 mm' }, 1 / 13), true); assert.equal(pitchCovers({ label: 'P1 … pitch 0,5–1,25 mm' }, 1 / 13), false); assert.equal(pitchCovers({ label: 'x' }, 1 / 13), null);
  console.log('ME10 #3 pitch range tests pass'); }
{ const { seriesGrade, geoName } = await import('./calc.js');
  assert.equal(seriesGrade({ mode: 'turn', series: 'CNMG432-MF4 TM2000' }), 'TM2000'); assert.equal(seriesGrade({ mode: 'turn', series: 'PENTA inserts (p.593)' }), null);
  assert.equal(geoName({ mode: 'turn', series: 'CNMG432-MF4 TP2501', grade: 'TP2501' }), 'CNMG432-MF4');
  console.log('ME10 #4 series grade tests pass'); }
{ const { distinctName } = await import('./calc.js');
  assert.equal(distinctName('Iscar — PENTA inserts', { series: 'PENTA inserts (p.593)', ins: ['PENTA D22N200J020', 12] }, true), 'Iscar — PENTA inserts · p.593 · D22N200J020 +11');
  assert.equal(distinctName('X', { series: 'X' }, false), 'X');
  console.log('ME10 #5 distinct name tests pass'); }
{ const { lowEnd, pick } = await import('./calc.js');
  const r = lowEnd(pick({ min: 0.05, max: 0.16 })); assert.equal(r.def, 0.05); assert.match(r.basis, /^LOW END of manufacturer range/);
  assert.equal(lowEnd(pick({ min: 1, max: 3, start: 2 })).def, 2);
  console.log('ME10 #7 low end tests pass'); }
{ const { drillRank } = await import('./calc.js');
  assert.ok(drillRank({ series: 'X', cl: ['flood'] }, 'flood') < drillRank({ series: 'X', cl: ['through'] }, 'flood'));
  assert.ok(drillRank({ series: 'X', cl: ['through'] }, 'flood') < drillRank({ series: 'T-A carbide insert, Flat Bottom Geometry', cl: ['flood'] }, 'flood'));
  console.log('ME10 #10 drill rank tests pass'); }
{ const { drillRank, isGun } = await import('./calc.js');
  const g = { mode: 'drill', series: 'SUMOGUN MNSNT', type: 'modular gundrill head', cl: ['flood'] };
  assert.ok(isGun(g)); assert.ok(drillRank(g, 'flood') > drillRank({ mode: 'drill', series: 'DE10' }, 'flood'));
  console.log('ME11 #1 gundrill tests pass'); }
{ const { geoName, isMFDrill } = await import('./calc.js');
  const x = { mode: 'turn', series: 'XCMT-MF insert - grooving' }; assert.ok(isMFDrill(x)); assert.equal(geoName(x), 'XCMT-MF (multi-function drill insert)');
  console.log('ME11 #2 XCMT-MF tests pass'); }
{ const fs = await import('node:fs'); const j = JSON.parse(fs.readFileSync('./data/index.json'));
  const tt = j.files.flatMap(f => f.tools).filter(t => t.mode === 'turn'); assert.ok(tt.filter(t => t.ps?.includes('Finish')).length > 10);
  assert.ok(tt.some(t => t.ps && !t.ps.includes('Finish')));
  console.log('ME11 #3 turn pass index tests pass'); }
{ const { rangeText, lowEnd, pick } = await import('./calc.js');
  assert.equal(rangeText(lowEnd(pick({ min: 164, max: 656 })), 0), '164–656 · using low end'); assert.equal(rangeText(pick({ min: 1, max: 3 }), 0), '1–3 · using midpoint');
  assert.equal(rangeText(pick({ min: 1, max: 3, start: 2 }), 0), '1 – 2 – 3');
  console.log('ME11 #4 range text tests pass'); }
{ const { drillSpans, drillTier, drillRank } = await import('./calc.js');
  const withData = { mode: 'drill', series: 'A', conditions: [{ iso: 'P', sfm: { min: 1, max: 2 }, feed: { unit: 'mm', bands: [[12, 13, 0.2]] } }] };
  const rangeOnly = { mode: 'drill', series: 'B', dr: [0.3, 0.8], conditions: [{ iso: 'P', sfm: { min: 1, max: 2 }, feed: { unit: 'mm', bands: [[3, 4, 0.1]] } }] };
  withData.dd = drillSpans(withData); rangeOnly.dd = drillSpans(rangeOnly);
  assert.equal(drillTier(withData, 0.5, 'P'), 0); assert.equal(drillTier(rangeOnly, 0.5, 'P'), 1); assert.equal(drillTier({ dr: [1, 2] }, 0.5, 'P'), 2);
  assert.equal(drillTier(withData, 0.5, 'M'), 2);
  const gunData = { ...withData, series: 'SUMOGUN', type: 'gundrill' }; // inside a tier, specials still sort after
  assert.ok(20 * drillTier(gunData, 0.5, 'P') + drillRank(gunData, 'flood') < 20 * drillTier(rangeOnly, 0.5, 'P') + drillRank(rangeOnly, 'flood'));
  assert.ok(drillRank(gunData, 'flood') > drillRank(withData, 'flood'));
  console.log('ME11 #6 drill data tier tests pass'); }
{ const { drillSpans, dataAt } = await import('./calc.js');
  const t = { mode: 'drill', series: 'DRZ', conditions: [{ iso: 'P', label: 'Alloy steel · DC ø13~ø15.5', sfm: { min: 1, max: 2 }, feed: { unit: 'mm', range: { min: .06, max: .1 } } }] }; t.dd = drillSpans(t);
  assert.equal(dataAt(t, 0.5, 'P'), false); assert.equal(dataAt(t, 0.55, 'P'), true);
  const printedOnly = { mode: 'mill', series: '4G', conditions: [{ iso: 'P', sfm: null, printed: { unit: 'in', byDiameter: { '0.25': { rpm: 5300, tableFeed: { value: 14.29, unit: 'ipm' } } } } }] };
  printedOnly.dd = drillSpans(printedOnly);
  assert.equal(dataAt(printedOnly, 0.25, 'P'), true); assert.equal(dataAt(printedOnly, 0.5, 'P'), false);
  console.log('ME11 #6 label row diameter tests pass'); }
{ const { rowExcludes } = await import('./calc.js');
  assert.equal(rowExcludes({ label: 'Alloy steel · DC ø13~ø15.5' }, 0.5), true); assert.equal(rowExcludes({ label: 'Alloy steel · DC ø13~ø15.5' }, 0.55), false);
  assert.equal(rowExcludes({ label: 'no size' }, 0.5), false); assert.equal(rowExcludes({ diameterRange: { min: 10, max: 13, unit: 'mm' } }, 0.5), false);
  console.log('ME11 #7 out-of-size row tests pass'); }
{ const { rowExcludes } = await import('./calc.js'); assert.equal(rowExcludes({ label: 'Alloy · 2D · DC ø50~ · x' }, 0.5), true); assert.equal(rowExcludes({ label: 'DC ø50~' }, 2.1), false); console.log('ME11 #7 open-ended row tests pass'); }
{ const { coolModes, drillRank } = await import('./calc.js');
  assert.deepEqual(coolModes('Use internal coolant'), ['through']); assert.ok(!coolModes('Internal coolant is recommended').includes('flood'));
  assert.ok(coolModes('emulsion or oil').includes('flood')); assert.ok(coolModes('combination of internal and external coolant').includes('flood'));
  const F = drillRank({ series: 'A', cl: ['flood'] }, 'flood'), N = drillRank({ series: 'B', cl: [] }, 'flood'), T = drillRank({ series: 'C', cl: ['through'] }, 'flood');
  assert.ok(F < N && N < T); assert.equal(drillRank({ series: 'C', cl: ['through'] }, 'through'), 0); console.log('ME11 #8 coolant rank tests pass'); }
{ const { toolLifeOf } = await import('./calc.js');
  assert.equal(toolLifeOf({ toolLife: 10 }), 10); assert.equal(toolLifeOf({ coolantNote: 'Catalog: vc calculated for 15 min tool life with external flood coolant.' }), 15);
  assert.equal(toolLifeOf({ note: 'if dry machining is possible, tool life is reduced by 20–30% on average' }), null); assert.equal(toolLifeOf({}), null);
  console.log('AM #2 tool life tests pass'); }
{ const { threadFeed } = await import('./calc.js');
  assert.deepEqual(threadFeed({ rpm: 2000, lead: 0.125 }), { rpm: 2000, ipm: 250, capped: false, high: true });
  const c = threadFeed({ rpm: 2000, lead: 0.125, maxIpm: 300 }); assert.equal(c.high, false); assert.equal(c.capped, false);
  const d = threadFeed({ rpm: 2000, lead: 0.125, maxIpm: 150 }); assert.equal(d.capped, true); assert.equal(d.rpm, 1200);
  console.log('AM #3 threading guard tests pass'); }
{ const { pick, rangeText, lowEnd } = await import('./calc.js'); const { validate } = await import('./scripts/validate.mjs');
  const r = lowEnd(pick({ min: 500 })); assert.equal(r.def, 500); assert.equal(r.max, null); assert.equal(rangeText(r, 0), 'min 500 (mfr gives minimum only)');
  const doc = { schema: 1, brand: 'X', tools: [{ mode: 'mill', brand: 'X', series: 'Y', conditions: [{ label: 'a', iso: 'N', status: 'verified', coolant: null, sfm: { min: 500, unit: 'ft/min' }, source: { kind: 'catalog', manufacturer: 'X', catalog: 'c', edition: 'e', url: 'https://x' } }] }] };
  assert.deepEqual(validate(doc).filter(e => /sfm/.test(e)), []);
  console.log('AM #4 min-only tests pass'); }
{ const { validateMachines } = await import('./scripts/validate-machines.mjs'); const MI = J('./data/machines/index.json');
  for (const b of MI.builders) assert.deepEqual(validateMachines(J('./data/machines/' + b.file), b.file), []);
  const qt = J('./data/machines/mazak.json').models.find(m => m.model === 'QUICK TURN 350MY'); assert.equal(qt.spindles[0].rpm, 3300);
  assert.ok(validateMachines({ schema: 1, builder: 'X', models: [{ model: 'M', type: 'mill', spindles: [{ option: 'o', rpm: null }], source: { url: 'https://x', accessed: '2026-01-01' } }] }).length);
  console.log('machine preset tests pass'); }
{ const { filterOpts } = await import('./combo.js'); const L = ['All brands', 'Allied', 'Sandvik Coromant', 'Guhring', '\u00a0\u00a0Steel 4140 · ISO P'];
  assert.deepEqual(filterOpts(L, ''), [0, 1, 2, 3, 4]); assert.deepEqual(filterOpts(L, 'al'), [0, 1]); assert.deepEqual(filterOpts(L, 'coro sand'), [2]); assert.deepEqual(filterOpts(L, '4140'), [4]); assert.deepEqual(filterOpts(L, 'zz'), []); }
// machine profiles: Use never duplicates
{ const { upsertMachine: up, dedupeMachines: dd } = await import('./recall.js');
  const vf2 = { name: 'Haas VF-2', type: 'mill', rpm: 8100, hp: 30, thrIpm: null, preset: 'haas/vf-2/std' };
  let a = up([], vf2); assert.equal(a.action, 'added'); a = up(a.list, { ...vf2 }); assert.equal(a.action, 'existing'); assert.equal(a.list.length, 1);
  a = up(a.list, { ...vf2, rpm: 7000, user: ['rpm'] }); assert.equal(a.action, 'updated'); assert.equal(a.list.length, 1); assert.equal(a.list[0].rpm, 7000);
  a = up(a.list, { ...vf2, preset: 'haas/vf-2/12k', rpm: 12000 }); assert.equal(a.list.length, 2);
  const cu = { name: 'Shop mill', type: 'mill', rpm: 6000, hp: 10, thrIpm: null };
  a = up(a.list, cu); a = up(a.list, { ...cu, name: ' shop mill ' }); assert.equal(a.list.length, 3); assert.equal(a.action, 'existing');
  const d = dd([vf2, cu, { ...vf2 }, { ...vf2, rpm: 7000 }, { ...cu }]); assert.equal(d.list.length, 3); assert.deepEqual(d.map, [0, 1, 0, 2, 1]);
  assert.equal(dd([vf2, cu]).changed, false); }
{ const { removeMachine: rm } = await import('./recall.js'); const r = rm([{ name: 'a' }, { name: 'b' }, { name: 'c' }], 1, { mill: '1', turn: '2', drill: '0', tap: '' });
  assert.deepEqual(r.list.map(x => x.name), ['a', 'c']); assert.deepEqual(r.last, { mill: '', turn: '1', drill: '0', tap: '' }); console.log('ok removeMachine'); }
{ const { filterOpts } = await import('./combo.js'); assert.deepEqual(filterOpts(['x', 'y'], ''), [0, 1]); }
// classifyOverride: amber inside mfr range, red outside
{ const { classifyOverride: C } = await import('./calc.js'); const R = { min: 300, max: 550, def: 300 };
  assert.equal(C(300, R, 2).state, 'mfr'); assert.equal(C(500, R, 2).state, 'within'); assert.equal(C(500, R, 2).label, 'Adjusted, within mfr range 300–550');
  assert.equal(C(550, R, 2).state, 'within'); assert.equal(C(301, { ...R, def: 425 }, 0).state, 'within');
  assert.deepEqual([C(600, R, 2).state, C(600, R, 2).side, C(600, R, 2).note], ['out', 'above', 'above mfr range (300–550)']);
  assert.deepEqual([C(250, R, 2).state, C(250, R, 2).side, C(250, R, 2).note], ['out', 'below', 'below mfr range (300–550)']);
  const M = { min: 500, max: null, def: 500 }; assert.equal(C(500, M, 2).state, 'mfr'); assert.equal(C(505, M, 2).label, 'Adjusted, at/above mfr minimum 500'); assert.equal(C(505, M, 2).note, '');
  assert.equal(C(700, M, 2).state, 'within'); assert.equal(C(700, M, 2).note, 'mfr minimum only, no upper limit published'); assert.equal(C(450, M, 2).note, 'below mfr minimum (500)');
  const S = { min: null, max: null, def: 200 }; assert.equal(C(210, S, 0).label, 'Adjusted from mfr value 200'); assert.equal(C(190, S, 0).state, 'within');
  assert.equal(C(250, S, 0).state, 'out'); assert.equal(C(150, S, 0).side, 'below'); assert.match(C(250, S, 0).note, /20% is a rule of thumb, not a manufacturer limit/);
  assert.equal(C(.004, { min: .003, max: .006, def: .003 }, 5e-5, 4).label, 'Adjusted, within mfr range 0.0030–0.0060'); }
// classifyEng: DOC/WOC vs mfr max / range, units via engFrac
{ const { classifyEng: E, engFrac: F } = await import('./calc.js'); const M = { min: null, max: 0.3, def: 0.3 }, f = x => `${+(x * 100).toFixed(1)}% of D`;
  assert.equal(E(0.3, M, 1e-3, f).state, 'mfr');
  assert.deepEqual([E(0.2, M, 1e-3, f).state, E(0.2, M, 1e-3, f).label], ['within', 'Adjusted, within mfr max 30% of D']);
  assert.deepEqual([E(0.4, M, 1e-3, f).state, E(0.4, M, 1e-3, f).label, E(0.4, M, 1e-3, f).note], ['out', 'YOUR VALUE, NOT MANUFACTURER', 'above mfr max (30% of D)']);
  const R = { min: 0.5, max: 1.5, def: 1 }; assert.equal(E(1, R).state, 'mfr'); assert.equal(E(1.2, R).label, 'Adjusted, within mfr range 0.5–1.5');
  assert.equal(E(1.5, R).state, 'within'); assert.equal(E(2, R).note, 'above mfr range (0.5–1.5)'); assert.equal(E(0.3, R).note, 'below mfr range (0.5–1.5)');
  assert.equal(F(30, 'pct', 0.5), 0.3); assert.equal(F(0.15, 'in', 0.5), 0.3); assert.equal(F(1.5, 'xd', 0.5), 1.5);
  assert.equal(E(F(0.15, 'in', 0.5), M).state, 'mfr'); assert.equal(E(F(0.1, 'in', 0.5), M).state, 'within'); assert.equal(E(F(0.2, 'in', 0.5), M).state, 'out');
  assert.equal(E(0.5, null), null); assert.equal(E(0.5, { min: null, max: null }), null); console.log('ok classifyEng'); }
// ---- Estimates (DERIVED, same maker only) ----
{ const { estimate } = await import('./estimate.js'); const M = id => IDX.materials.find(m => m.id === id);
  const src = { kind: 'catalog', manufacturer: 'A', catalog: 'Cat', edition: '2024', url: 'https://x' };
  const cond = (o = {}) => ({ label: '4140', iso: 'P', materials: ['4140-ann'], status: 'verified', coolant: 'flood', sfm: { min: 300, max: 400, unit: 'ft/min' }, feed: { kind: 'fz', unit: 'in', byDiameter: { '0.5': { min: .002, max: .003 } } }, source: src, ...o });
  const tool = (brand, o = {}, c = {}) => ({ mode: 'mill', brand, series: 'S' + Math.random(), type: 'square end mill', diameters_in: [.25, .75], conditions: [cond(c)], ...o });
  const target = { brand: 'A', mode: 'mill', series: 'T', type: 'square end mill' }, run = (cands, o = {}) => estimate({ target, targetKey: 'T', cands: cands.map((tool, i) => ({ key: 'k' + i, tool })), mat: M('4140-ann'), d: .5, cool: 'flood', ...o });
  // needs >=2 same-maker tools; null with 0 or 1
  assert.equal(run([]).sfm, null); assert.equal(run([tool('A')]).sfm, null); assert.equal(run([tool('A')]).fpt, null);
  const two = run([tool('A'), tool('A', {}, { sfm: { min: 250, max: 500, unit: 'ft/min' }, feed: { kind: 'fz', unit: 'in', byDiameter: { '0.5': { min: .0015, max: .004 } } } })]);
  assert.equal(two.sfm.def, 250); assert.equal(two.fpt.def, .0015); assert.equal(two.sfm.n, 2); assert.ok(two.sfm.derived && two.sfm.est); // lowest low end, no averaging
  { const fz = { feed: { kind: 'fz', unit: 'in', byDiameter: { '0.4': .001 } } }, e = run([tool('A', { diameters_in: [.25, .75] }, fz), tool('A', { diameters_in: [.25, .75] }, fz)]); assert.equal(e.fpt.def, .001); assert.equal(e.fpt.close, true); } // estimate (b3): feed from a smaller published Ø is flagged close even when the tool range covers Ø
  // never another brand, never another tool type
  assert.equal(run([tool('A'), tool('B')]).sfm, null);
  assert.equal(run([tool('A'), tool('A', { mode: 'drill', type: 'drill' })]).sfm, null);
  assert.equal(run([tool('A'), tool('A', { series: 'Thread mill X', type: 'thread mill' })]).sfm, null);
  // size: 1/8" tool numbers never carry to 1"; within 25% ok
  const small = c => tool('A', { diameters_in: [.0625, .125] }, { feed: { kind: 'fz', unit: 'in', byDiameter: { '0.125': .001 } }, ...c });
  assert.equal(run([small(), small()], { d: 1 }).sfm, null); assert.equal(run([small(), small()], { d: 1 }).fpt, null);
  assert.equal(run([small(), small()], { d: .15 }).sfm.def, 300); assert.equal(run([small(), small()], { d: .15 }).fpt.def, .001);
  assert.equal(run([tool('A'), tool('A')], { d: .45 }).fpt, null); // never borrows a LARGER Ø chip load
  // coolant mismatch excluded (unstated allowed)
  assert.equal(run([tool('A'), tool('A', {}, { coolant: 'through-tool coolant' })]).sfm, null);
  assert.equal(run([tool('A'), tool('A', {}, { coolant: null })]).sfm.n, 2);
  // 303 vs 304 never mixed
  const ss = (m, lbl) => tool('A', {}, { iso: 'M', materials: m, label: lbl, sourceGroup: lbl });
  assert.equal(run([ss(['ss304'], '304'), ss(['ss304'], '304')], { mat: M('ss303') }).sfm, null);
  assert.equal(run([ss(['ss303', 'ss304'], '303/304'), ss(['ss303', 'ss304'], '303/304')], { mat: M('ss304') }).sfm, null);
  assert.equal(run([ss(['ss304'], '304'), ss(['ss304'], '304')], { mat: M('ss304') }).sfm.n, 2);
  // kill switch
  assert.equal(run([tool('A'), tool('A')], { on: false }).sfm, null);
}
console.log('estimate tests ok');
// Review3 #3: material class + hardness band mapping
{ const { matPref, matchMat } = await import('./calc.js'); const M = JSON.parse((await import('node:fs')).readFileSync('data/materials.json')).materials, g = id => M.find(m => m.id === id);
  assert.equal(matPref('4140-ann', { label: 'Tool steels (HRC < 25, BHN < 255)' }, g('4140-ann')), 2);
  assert.ok(matPref('4140-ann', { label: 'Unalloyed heat-treatable steels (HRC < 20, BHN < 220)' }, g('4140-ann')) < 2);
  assert.equal(matchMat(g('p20-pre'), { iso: 'P', label: 'Carbon Steel (10XX) < 75 HRB - Fin' }), null);
  assert.equal(matPref('ti64', { label: 'Pure Titanium (Ti Grade 1, Ti Grade 2) 21 - 36 HRC' }, g('ti64')), 2);
  assert.equal(matPref('ti64', { label: 'Titanium Alloy (Ti 3Al-2.5V, Ti 6Al-4V) 21 - 36 HRC' }, g('ti64')), 0);
  console.log('material class tests ok'); }
{ const { nice } = await import('./calc.js'); assert.equal(nice('BTAH'), 'BTAH back-turning holder (Swiss/gang, BTAT insert)'); assert.equal(nice('Superalloys Inconel718, etc. · Grades: SH7025,SH725'), 'Superalloys Inconel718, etc. · grade SH7025 / SH725'); assert.equal(nice('streamjetbar – Standard cutting conditions'), 'streamjetbar'); }

{ // Estimate A: same end geometry only; unknown geometry → none. B: target's own records must name the material.
  const { estimate } = await import('./estimate.js'); const { endGeom } = await import('./calc.js');
  assert.equal(endGeom({ series: 'Miniature End Mills - Ball' }), 'ball'); assert.equal(endGeom({ series: 'Finishers - Corner Radius' }), 'bull'); assert.equal(endGeom({ series: 'X - Square' }), 'square');
  assert.equal(endGeom({ series: 'Square & Corner Radius' }), null); assert.equal(endGeom({ series: 'R217.79-10' }), null);
  const M = id => JSON.parse(fs.readFileSync('data/materials.json')).materials.find(m => m.id === id);
  const src = { kind: 'catalog', manufacturer: 'A', catalog: 'Cat' }, c = { label: '4140', iso: 'P', materials: ['4140-ann'], status: 'verified', sfm: { min: 300, max: 400, unit: 'ft/min' }, source: src };
  const tl = (g, o = {}) => ({ mode: 'mill', brand: 'A', series: 'S ' + g + Math.random(), diameters_in: [.25, .75], conditions: [c], ...o });
  const r = (tg, cands, extra = {}) => estimate({ target: { brand: 'A', mode: 'mill', series: 'T ' + tg }, targetKey: 'T', cands: cands.map((tool, i) => ({ key: 'k' + i, tool })), mat: M('4140-ann'), d: .5, cool: 'flood', need: { sfm: true, fpt: false }, ...extra }).sfm;
  assert.ok(r('Ball', [tl('Ball'), tl('Ball')])); assert.equal(r('Ball', [tl('Square'), tl('Square')]), null); assert.equal(r('', [tl('Ball'), tl('Ball')]), null);
  const own = iso => ({ conditions: [{ label: 'Alloy steel', iso, source: src }] });
  assert.equal(r('Ball', [tl('Ball'), tl('Ball')], { targetTool: own('N') }), null); assert.ok(r('Ball', [tl('Ball'), tl('Ball')], { targetTool: own('P') }));
  const ti = { conditions: [{ label: 'S 1.2 Titanium alloys ≤27 HRC (6Al4V)', iso: 'S', source: src }] }, ni = { conditions: [{ label: 'S 2.1 Nickel alloys (Inconel 718)', iso: 'S', source: src }] }, { ownNames } = await import('./calc.js');
  assert.equal(ownNames(ti, M('in718')), false); assert.equal(ownNames(ni, M('in718')), true); assert.equal(ownNames(ti, M('ti64')), true);
}
{ const { sizeTxt } = await import('./estimate.js'); const assert = (await import('node:assert')).default;
  assert.equal(sizeTxt(0.375), '3/8 in'); assert.equal(sizeTxt(1.25), '1 1/4 in'); assert.equal(sizeTxt(0.3937), '0.3937 in'); console.log('D size text tests pass'); }
{ const { brandUsable } = await import('./calc.js'); const assert = (await import('node:assert')).default; const m = { id: '4140-ann', iso: 'P' };
  const speedOnly = { mats: [], isos: ['P'], dataIsos: ['P'], fullIsos: [] }, full = { mats: [], isos: ['P'], dataIsos: ['P'], fullIsos: ['P'] }, label = { mats: [], isos: ['*'], dataIsos: ['*'], fullIsos: ['*~'] };
  assert.equal(brandUsable(speedOnly, m), false); assert.equal(brandUsable(full, m), true); assert.equal(brandUsable(label, m), true); assert.equal(brandUsable(speedOnly, m, false), true);
  assert.equal(brandUsable({ ...full, nm: ["4140-ann"] }, m), false); // item 1: ISO P has data but no row fits annealed 4140
{ const I = JSON.parse((await import("node:fs")).readFileSync("data/index.json")); const h = I.files.filter(f => /harvey/i.test(f.brand)).flatMap(f => f.tools).filter(t => t.mode === "mill" && /^126xx/.test(t.series)); assert.ok(h.length && h.every(t => t.nm?.includes("4140-ann"))); }
  console.log('Iscar brand-has-data consistency tests pass'); }
{ const { commonDrillMm } = await import('./calc.js'); const assert = (await import('node:assert')).default;
  assert.equal(commonDrillMm(6.78), 6.8); assert.equal(commonDrillMm(2.47), 2.45); assert.equal(commonDrillMm(17.6), 17.5); console.log('common drill size tests pass'); }
{ const { matBad } = await import('./calc.js'); const assert = (await import('node:assert')).default; // ME item 7
  assert.ok(matBad({ id: 'ti64', iso: 'S' }, { label: 'Pure Titanium < 75 HRB - Slot', subgroup: 'Pure Titanium, < 75 HRB', material: 'Pure Titanium (Helical material-guide group heading; member alloy list not transcribed - see PDF)' }));
  assert.ok(matBad({ id: 'p20-pre', iso: 'P' }, { label: 'Carbon Steel < 75 HRB - Slot' }));
  assert.ok(matBad({ id: '4140-ann', iso: 'P' }, { label: 'Tool steels (HRC < 25, BHN < 255)' }));
  console.log('wrong-material rows excluded'); }
{ const { feedLow } = await import('./estimate.js'); const assert = (await import('node:assert')).default; // estimate (a): byDiameter never uses a larger Ø
  const c = { feed: { kind: 'fz', unit: 'in', byDiameter: { '0.5': 0.002, '0.515': 0.003 } } };
  assert.equal(feedLow(c, {}, 0.51).at, 0.5); assert.equal(feedLow(c, {}, 0.51).v, 0.002);
  assert.equal(feedLow({ feed: { kind: 'fz', unit: 'in', byDiameter: { '0.52': 0.003 } } }, {}, 0.51), null);
  console.log('estimate byDiameter smaller-only ok'); }
{ const { feedLow } = await import('./estimate.js'); const assert = (await import('node:assert')).default; // estimate (b1): f.range never from a larger tool
  const c = r => ({ diameters_in: r, feed: { kind: 'fz', unit: 'in', range: { min: 0.002, max: 0.004 } } });
  assert.equal(feedLow({ feed: c().feed }, { diameters_in: [0.55, 0.6] }, 0.5), null);
  assert.equal(feedLow({ feed: c().feed }, { diameters_in: [0.4, 0.45] }, 0.5)?.v, 0.002);
  console.log('estimate range smaller-only ok'); }
{ const { feedLow } = await import('./estimate.js'); const assert = (await import('node:assert')).default; // estimate (b2): shared band edge takes the lower value
  const f = { feed: { kind: 'fz', unit: 'in', bands: [[.25, .5, .001], [.5, .75, .002]] } };
  assert.equal(feedLow(f, {}, .5).v, .001); assert.equal(feedLow(f, {}, .6).v, .002); assert.equal(feedLow(f, {}, .8).v, .002);
  console.log('estimate band edge low ok'); }
{ const { dataRank } = await import('./calc.js'); const assert = (await import('node:assert')).default; // picker rank shared with audit-picker.mjs
  assert.equal(dataRank({ fullIsos: ['P'] }, '4140-ann', 'P'), 0); assert.equal(dataRank({ fullIsos: ['P~'] }, '4140-ann', 'P'), 1);
  assert.equal(dataRank({ fullIsos: ['M'] }, '4140-ann', 'P'), 2); assert.equal(dataRank({ fullIsos: ['P'], nm: ['4140-ann'] }, '4140-ann', 'P'), 2);
  console.log('dataRank ok'); }
// Iscar Turn: speed-only grade table + feed-only insert table in the same tool record are paired, labeled, sources kept separate.
{ const { withPairs, matPref } = await import('./calc.js'); const fs = await import('node:fs');
  const t = JSON.parse(fs.readFileSync('data/iscar-turn.json')).tools.find(t => t.series === 'VNMG-NF IC807'), p = withPairs(t).conditions.filter(c => c.paired);
  assert.ok(p.length > 0 && p.every(c => c.sfm && c.feed && c.feedSource && c.source.page == 246 && /p\.165/.test(c.feedSource.catalog)));
  assert.ok(p.every(c => c.iso !== '*'));
  assert.equal(withPairs(withPairs(t)).conditions.length, withPairs(t).conditions.length);
  const g6 = p.find(c => /Grp 6/.test(c.label)), g1 = p.find(c => /Grp 1 /.test(c.label));
  assert.ok(matPref('4140-ann', g6) < matPref('4140-ann', g1));
  const noFeed = { mode: 'turn', conditions: [{ iso: 'P', sfm: { min: 1 }, label: 'a', source: { page: 1 } }] }; assert.equal(withPairs(noFeed), noFeed); }
{ const { noDataWhy } = await import('./calc.js');
  assert.equal(noDataWhy({ speedIsos: ['P'] }, '4140-ann', 'P'), 'speed only, no feed printed');
  assert.equal(noDataWhy({ feedIsos: ['*'] }, '4140-ann', 'P'), 'feed only, no speed printed');
  assert.equal(noDataWhy({ speedIsos: ['P'], nm: ['4140-ann'] }, '4140-ann', 'P'), 'no data for this material');
  assert.equal(noDataWhy({}, 'x', 'P'), 'no data for this material');
  const { sharedPartial, partialListNote } = await import('./calc.js');
  assert.equal(sharedPartial(['speed only, no feed printed', 'speed only, no feed printed']), 'speed only, no feed printed');
  assert.equal(sharedPartial(['feed only, no speed printed']), 'feed only, no speed printed');
  assert.equal(sharedPartial(['speed only, no feed printed', 'feed only, no speed printed']), '');
  assert.equal(sharedPartial(['speed only, no feed printed', 'no data for this material']), '');
  assert.equal(partialListNote(['feed only, no speed printed', 'speed only, no feed printed']), 'feed only, no speed printed, or speed only, no feed printed');
  assert.equal(partialListNote(['no data for this material']), ''); }
// ME1: Dormer S116 has no M data at 0.5 in (published 12 and 14 mm only), so it must never be the auto-picked default there.
{ const { dataAt } = await import('./calc.js'); const fs = await import('node:fs'); const ix = JSON.parse(fs.readFileSync('data/index.json'));
  const t = ix.files.find(f => f.file === 'dormer-pramet-mill-endmills.json').tools.find(t => t.series === 'Dormer S116');
  assert.equal(dataAt(t, 0.5, 'M'), false); assert.equal(dataAt(t, 0.4724, 'M'), true);
  const app = fs.readFileSync('app.js', 'utf8'); assert.ok(/bad = t => [^;]*noAt\(t\)/.test(app)); }
// ME2: a tool with several matching rows is listed once in the estimate sources (its lowest row); n equals rows shown.
{ const { estimate } = await import('./estimate.js'); const M = id => IDX.materials.find(m => m.id === id);
  const src = { kind: 'catalog', manufacturer: 'A', catalog: 'Cat', url: 'https://x' };
  const cond = s => ({ label: '4140 ' + s, iso: 'P', materials: ['4140-ann'], status: 'verified', coolant: 'flood', sfm: { min: s, max: s + 100, unit: 'ft/min' }, feed: { kind: 'fz', unit: 'in', byDiameter: { '0.5': { min: .002, max: .003 } } }, source: src });
  const tool = n => ({ mode: 'mill', brand: 'A', series: n, type: 'square end mill', diameters_in: [.25, .75], conditions: [cond(300), cond(250), cond(350)] });
  const e = estimate({ target: { brand: 'A', mode: 'mill', series: 'T', type: 'square end mill' }, targetKey: 'T', cands: [{ key: 'a', tool: tool('X') }, { key: 'b', tool: tool('Y') }], mat: M('4140-ann'), d: .5, cool: 'flood' });
  assert.equal(e.sfm.sources.length, 2); assert.equal(e.sfm.n, 2); assert.equal(e.sfm.def, 250); assert.equal(e.fpt.sources.length, 2); }
// ME3: Thread before a TPI is entered says 'Enter TPI', not 'No manufacturer data'.
{ const fs = await import('node:fs'), app = fs.readFileSync('app.js', 'utf8'); assert.equal((app.match(/TH\(\)[^?]*!threadPitchIn\(\+\$\('tpi'\)\.value, \$\('pitchU'\)\.value\) \? [^:]*Enter TPI/g) ?? []).length, 3);
  const { threadPitchIn } = await import('./calc.js'); assert.ok(!threadPitchIn(0, 'tpi')); }
// ME4: Guhring 'Stainless steels, sulphured' is a 303-type row; flagged NOT 304. Plain austenitic / 304 rows are not flagged.
{ const { sulph303 } = await import('./calc.js');
  assert.ok(sulph303({ label: 'Stainless steels, sulphured (HRC < 28, BHN < 273)' })); assert.ok(sulph303({ label: 'Stainless, sulphured (e.g. 303) <180 HB' }));
  assert.ok(!sulph303({ label: 'Stainless steels, austenitic (304, 316)' })); assert.ok(!sulph303({ label: 'Grp 14 Austenitic stainless' })); }
{ // dia group after Brand/Type: published sizes per tool (ps) + placement code
  const fs = await import('fs'); const ix = JSON.parse(fs.readFileSync(new URL('./data/index.json', import.meta.url)));
  const ts = ix.files.flatMap(f => f.tools); const m = ts.filter(t => t.mode === 'mill' && t.ps);
  if (m.length < 50 || !m.every(t => t.ps.every((x, i) => x > 0 && (!i || x > t.ps[i - 1])))) throw 'ps missing/unsorted';
  if (!ts.some(t => t.ps && t.mode === 'drill')) throw 'ps missing on drills';
  const h = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8'), a = fs.readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  if (!/id="diaHome"><\/div><div id="diaGrp">/.test(h) || !/id="bkRow"/.test(h) || !/id="tapRow"/.test(h) || !/\$\('diaHome'\)\.after\(g\)/.test(a) || !/\$\('topL'\)\.after\(g\)/.test(a)) throw 'dia group placement';
  console.log('diaGrp ok');
}
{ const d = JSON.parse(fs.readFileSync('data/accupro-mill.json', 'utf8')); let n = 0;
  for (const t of d.tools) for (const c of t.conditions) { const m = c.materials || [];
    if (m.includes('4140-ann')) { n++; assert.ok(c.label.includes('41xx') && c.label.includes('<32 HRC') && c.strictMaterials, c.label); }
    if (m.includes('4140-ht')) assert.fail('accupro mill 4140-ht link ' + c.label);
    if ((m.includes('4340-ann')) ) assert.ok(c.label.includes('<32 HRC'), c.label); }
  assert.equal(n, 9, 'accupro mill 4140-ann links'); }
// classifyOverride boundaries: eps (2 SFM "same as default") must never widen the mfr range (bug: 526 showed amber for 459–525).
{ const { classifyOverride: C } = await import('./calc.js');
  const B = { min: 459, max: 525, def: 492 }, s = v => C(v, B, 2, 0);
  assert.equal(s(526).state, 'out'); assert.equal(s(526).side, 'above'); assert.equal(s(527).state, 'out');
  assert.equal(s(525).state, 'within'); assert.equal(s(525.4).state, 'out'); assert.equal(s(459).state, 'within');
  assert.equal(s(458).state, 'out'); assert.equal(s(457).state, 'out'); assert.equal(s(493).state, 'mfr');
  const U = { min: 458.6, max: 525.4, def: 492 }, u = v => C(v, U, 2, 0);
  assert.equal(u(525).state, 'within'); assert.equal(u(525.4).state, 'within'); assert.equal(u(525.6).state, 'out'); assert.equal(u(526).state, 'out');
  assert.match(u(500).label, /459–525/); assert.equal(u(458).state, 'out'); assert.equal(u(459).state, 'within');
  const V = { min: 459, max: 525.6, def: 492 }; assert.match(C(500, V, 2, 0).label, /459–525\b/); assert.equal(C(526, V, 2, 0).state, 'out'); assert.equal(C(525.6, V, 2, 0).state, 'within');
  const F = { min: 0.002, max: 0.00525, def: 0.004 }, g = v => C(v, F, 5e-5, 4);
  assert.equal(g(0.00525).state, 'within'); assert.equal(g(0.00526).state, 'out'); assert.equal(g(0.0053).state, 'out'); assert.equal(g(0.00199).state, 'out');
  assert.match(g(0.003).label, /0\.0020–0\.0052/);
  const M = { min: 300, max: null, def: 300 }; assert.equal(C(298.5, M, 2, 0).state, 'mfr'); assert.equal(C(297, M, 2, 0).state, 'out'); }
// Real case: Iscar BHR rough boring head 140–160 m/min = 459.3–524.9 SFM. 526 and 525 are above the maker's max -> red.
{ const { classifyOverride: C } = await import('./calc.js'); const k = 3.28084, p = { min: 140 * k, max: 160 * k, def: 150 * k };
  assert.equal(C(526, p, 2, 0).state, 'out'); assert.equal(C(525, p, 2, 0).state, 'out'); assert.equal(C(524, p, 2, 0).state, 'within');
  assert.equal(C(459, p, 2, 0).state, 'out'); assert.equal(C(460, p, 2, 0).state, 'within'); assert.match(C(500, p, 2, 0).label, /460–524/); }
// Accupro under-32 HRC High Strength row must not match 4340 heat-treated (Nathaniel, Oct 28): excludeMaterials wins over the printed grade name.
{ const { matchMat } = await import('./calc.js'); const MATS = JSON.parse(fs.readFileSync('data/materials.json')).materials, d = JSON.parse(fs.readFileSync('data/accupro-mill.json', 'utf8'));
  const c = d.tools.flatMap(t => t.conditions).find(c => /High Strength Steels--4340/.test(c.label) && /<32 HRC/.test(c.label));
  assert.ok(c.excludeMaterials?.includes('4340-ht')); assert.equal(matchMat(MATS.find(m => m.id === '4340-ht'), c), null); assert.equal(matchMat(MATS.find(m => m.id === '4340-ann'), c), 'named'); console.log('4340-ht unlink ok'); }
// Indexable bodies (Seco R220.43, catalog p.132/p.135/p.137/p.138).
{ const C = await import('./calc.js'); const { spawnSync } = await import('node:child_process');
  const T = f => C.withPairs(J('./data/seco-mill-r220-43-' + f + '.json').tools[0]), t7 = T('07'), t5 = T('05');
  const row = (t, sg) => t.conditions.find(c => c.kind === 'insert-selection' && c.subgroup === 'SMG v2 ' + sg);
  const b4 = C.bodyAt(t7, 3.94); assert.equal(b4.z, 6);
  const P = C.indexablePair(t7, row(t7, 'P1'), 'MP2500', 1); assert.deepEqual([P.sfm, P.fz], [830, .01]);
  const m = C.millIndexable({ sfm: P.sfm, body: b4, inserts: 6, fz: P.fz, woc: 1, ap: .12 }); assert.equal(Math.round(m.rpm), 805); assert.equal(+m.ipm.toFixed(1), 48.3); assert.equal(m.cappedBy, null);
  const m4 = C.millIndexable({ sfm: P.sfm, body: b4, inserts: 4, fz: P.fz, woc: 1, ap: .12 }); assert.equal(m4.fz, .01); assert.equal(+m4.ipm.toFixed(1), 32.2); // fewer inserts: fz unchanged
  assert.equal(C.millIndexable({ sfm: 830, body: b4, inserts: 9, fz: .01, woc: 1, ap: .1 }).inserts, 6); // can't exceed pockets
  const N = C.indexablePair(t7, row(t7, 'N1'), 'H15', .1), b2 = C.bodyAt(t7, 1.97), mc = C.millIndexable({ sfm: N.sfm, body: b2, inserts: 4, fz: N.fz, woc: .1, ap: .12 });
  assert.equal(mc.cappedBy, 'cutter'); assert.equal(mc.rpm, 6000); assert.ok(mc.rpmWanted > 7000); assert.equal(Math.round(mc.sfmActual), 3094); assert.equal(+mc.ipm.toFixed(0), 312);
  const nb = C.indexablePair(t7, row(t7, 'P1'), 'MP1500', 1); assert.equal(nb.sfm, 940); assert.equal(nb.fz, null); // no borrowing feed across grades
  assert.equal(C.indexablePair(t5, row(t5, 'N1'), 'H15', 1).sfm, null); // p.134 prints no H15 speed
  assert.ok(C.millIndexable({ sfm: 830, body: b4, inserts: 6, fz: .01, woc: 1, ap: .25 }).apWarn); assert.ok(!m.apWarn);
  assert.equal(C.millIndexable({ sfm: 830, body: b4, inserts: 6, fz: .01, woc: 1, ap: .1, maxRpm: 500 }).cappedBy, 'machine');
  assert.deepEqual(C.drillDepthStop({ family: 'Sandvik 880', body: { maxDepth: { value: 3 } }, depth: 9, d: 1 }), { enabled: false, stop: false });
  const bad = J('./data/seco-mill-r220-43-07.json'); bad.tools[0].bodies[0].z = 0; bad.tools[0].bodies[1].insert = 'XX..99'; bad.tools[0].bodies[2].kapr.deg = 5;
  fs.writeFileSync('/tmp/bad-bodies.json', JSON.stringify(bad)); const v = spawnSync('node', ['scripts/validate.mjs', '/tmp/bad-bodies.json'], { encoding: 'utf8' });
  assert.notEqual(v.status, 0); assert.match(v.stdout + v.stderr, /\bz\b/); assert.match(v.stdout + v.stderr, /insert/); assert.match(v.stdout + v.stderr, /kapr/);
  console.log('indexable ok'); }

{ const { usedFzParts } = await import('./calc.js'); // Item 19: Feed IPM card lists only factors that are not 1
  assert.deepEqual(usedFzParts(0.5, 0.5, 1.5), []);
  assert.deepEqual(usedFzParts(0.125, 0.5, 1.5), ['thinning +15%']);
  assert.deepEqual(usedFzParts(0.125, 0.5, 2.5), ['thinning +15%', 'stickout -20%']); }
// Live tooling profile (LIVE-TOOL-PLAN.md): user-entered only, lathe types only, old profiles unchanged
{ const { liveFrom, upsertMachine: up, dedupeMachines: dd } = await import('./recall.js');
  assert.equal(liveFrom({ type: 'mill', on: true, rpm: 6000 }), null); assert.equal(liveFrom({ type: 'lathe', on: false, rpm: 6000 }), null);
  assert.deepEqual(liveFrom({ type: 'lathe', on: true, rpm: '', hp: '', torque: '', holder: '' }), { rpm: null, hp: null, torqueNm: null, torqueU: 'nm', holder: null });
  assert.deepEqual(liveFrom({ type: 'swiss', on: true, rpm: '6000', hp: '5', torque: '20', torqueU: 'ftlb', holder: 'both' }), { rpm: 6000, hp: 5, torqueNm: 27.12, torqueU: 'ftlb', holder: 'both' });
  const L = { name: 'Shop lathe', type: 'lathe', rpm: 4000, hp: 20, thrIpm: null }, LL = { ...L, live: { rpm: 6000, hp: 5, torqueNm: 30, torqueU: 'nm', holder: 'axial' } };
  let a = up([L], LL); assert.equal(a.action, 'updated'); assert.equal(a.list.length, 1); assert.equal(a.list[0].live.rpm, 6000);
  a = up(a.list, { ...LL, live: { ...LL.live } }); assert.equal(a.action, 'existing');
  assert.equal(dd([L, { ...L }]).list.length, 1); assert.equal(dd([L, LL]).list.length, 2); console.log('live profile ok'); }
{ const { showMach, machLimits } = await import('./recall.js'); // live tooling: pickers + limits
  const L = { name: 'L', type: 'lathe', rpm: 4000, hp: 20 }, LL = { ...L, live: { rpm: 6000, hp: 5, torqueNm: null, holder: null } }, M = { name: 'M', type: 'mill', rpm: 8100, hp: 30 };
  assert.equal(showMach(L, 'mill', true), false); assert.equal(showMach(LL, 'mill', true), true); assert.equal(showMach(LL, 'drill', true), true); assert.equal(showMach(LL, 'mill', false), false);
  assert.equal(showMach(LL, 'turn', true), true); assert.equal(showMach(M, 'mill', true), true); assert.equal(showMach(M, 'turn', true), false);
  assert.deepEqual(machLimits(LL, 'mill', true), { rpm: 6000, hp: 5, live: LL.live }); assert.deepEqual(machLimits(LL, 'turn', true), { rpm: 4000, hp: 20, live: null });
  assert.deepEqual(machLimits(LL, 'mill', false), { rpm: 4000, hp: 20, live: null }); assert.deepEqual(machLimits(M, 'mill', true), { rpm: 8100, hp: 30, live: null });
  assert.equal(machLimits({ ...L, live: { rpm: null, hp: null } }, 'mill', true).rpm, null); console.log('live limits ok'); }
{ const { torqueNeedNm } = await import('./calc.js'); assert.ok(Math.abs(torqueNeedNm(1, 1000) - 7.12) < 0.01); assert.equal(torqueNeedNm(0, 1000), 0); assert.equal(torqueNeedNm(2, 0), 0); console.log('torque ok'); }
{ const { iprFromFz } = await import('./calc.js'); assert.ok(Math.abs(iprFromFz(0.0038, 4) - 0.0152) < 1e-9); assert.equal(iprFromFz(0, 4), 0); assert.equal(iprFromFz(0.002, 0), 0); console.log('ipr ok'); }
// Rung 3: another maker's row, only for a true no-data tool. Guards are each asserted below.
{ const { borrowOther } = await import('./estimate.js'); const M = id => IDX.materials.find(m => m.id === id);
  const src = (brand, page) => ({ kind: 'catalog', manufacturer: brand, catalog: 'Cat', edition: '2024', url: 'https://example.com/' + brand, page });
  const spec = (o = {}) => ({ substrate: 'carbide', flutes: 4, coatingClass: 'al-based', endShape: 'square', ...o });
  const row = (iso, sfm, feed, page, matId) => ({ label: matId, iso, materials: [matId], status: 'verified', coolant: 'flood', sfm: { min: sfm, max: sfm + 40, unit: 'ft/min' }, feed: { kind: 'fz', unit: 'in', byDiameter: { '0.5': { min: feed, max: feed + 0.001 } } }, source: src('D', page) });
  const tool = (brand, series, rows, sp = spec(), o = {}) => ({ mode: 'mill', brand, series, type: 'square end mill', specs: sp, diameters_in: [.25, .75], conditions: rows, ...o });
  const mat = M('4140-ann'), go = (target, donors, extra = {}) => borrowOther({ target, targetTool: target, targetKey: 'T', cands: donors.map((t, i) => ({ key: 'd' + i, tool: t })), mat, d: .5, ...extra });
  const donor = (series, sfm, feed, page = '10') => tool('Other', series, [row('P', sfm, feed, page, '4140-ann')]);
  const bare = (o = {}, sp) => tool('Mine', 'Mine series', [], sp, o);
  const hit = go(bare(), [donor('High', 200, 0.001, '1'), donor('Low', 80, 0.004, '2')]); // low speed row has the higher feed — must not mix
  assert.equal(hit.sfm.def, 80); assert.equal(hit.fpt.def, 0.004); assert.equal(hit.sfm.series, 'Low'); assert.equal(hit.fpt.series, hit.sfm.series); assert.equal(hit.sfm.page, hit.fpt.page); assert.equal(hit.sfm.page, 'p.2');
  assert.ok(hit.sfm.derived && hit.sfm.est && hit.sfm.rung === 3 && hit.sfm.url === hit.fpt.url);
  assert.equal(go(bare(), [tool('Other', 'Cross', [row('M', 50, 0.001, '3', '4140-ann')])]).sfm, null); // named 4140 on an M row is still a cross-ISO borrow
  assert.equal(go(bare(), [tool('Other', 'Star', [row('*', 50, 0.001, '4', '4140-ann')])]).sfm, null); // '*' is not an ISO group
  assert.equal(go(bare({ mode: 'turn', series: 'CNMG', type: 'turning insert' }), [donor('Low', 80, 0.004)]).sfm, null);
  assert.equal(go(bare({ mode: 'bore', series: 'Bar', type: 'boring bar' }), [donor('Low', 80, 0.004)]).sfm, null);
  assert.equal(go(bare({ series: 'Part-off blade', type: 'part-off' }), [donor('Low', 80, 0.004)]).sfm, null);
  assert.equal(go(bare({ mode: 'tap', series: 'Spiral', type: 'tap' }), [tool('Other', 'Tap donor', [row('P', 80, 0.004, '5', '4140-ann')], spec(), { mode: 'tap', type: 'tap', series: 'Tap donor' })]).sfm, null);
  assert.equal(go(bare(), [tool('Other', 'Cut-off', [row('P', 40, 0.0005, '6', '4140-ann')], spec(), { type: 'part-off' })]).sfm, null); // part-off donor never used
  const real = tool('Mine', 'Mine series', [row('P', 300, 0.002, '9', '4140-ann')]);
  assert.equal(go(real, [donor('Low', 80, 0.004)]).sfm, null); assert.equal(go(real, [donor('Low', 80, 0.004)]).fpt, null); // never overrides real data
  const speedOnly = tool('Mine', 'Mine series', [{ label: '4140-ann', iso: 'P', materials: ['4140-ann'], status: 'verified', sfm: { value: 250, unit: 'ft/min' }, source: src('Mine', '1') }]);
  assert.equal(go(speedOnly, [donor('Low', 80, 0.004)]).sfm, null);
  assert.equal(go(bare(), [donor('Low', 80, 0.004)], { on: false }).sfm, null); // kill switch
  assert.equal(go(bare(), [tool('Mine', 'Sibling', [row('P', 70, 0.003, '1', '4140-ann')])]).sfm, null); // same maker is not "other maker"
  assert.equal(go(bare({}, { substrate: 'carbide' }), [donor('Low', 80, 0.004)]).sfm, null); // no flutes tag
  assert.equal(go(bare(), [tool('Other', 'NoFl', [row('P', 80, 0.004, '7', '4140-ann')], { substrate: 'carbide', coatingClass: 'al-based', endShape: 'square' })]).sfm, null);
  assert.equal(go(bare(), [tool('Other', '2fl', [row('P', 80, 0.004, '8', '4140-ann')], spec({ flutes: 2 }))]).sfm, null);
  assert.equal(go(bare(), [tool('Other', 'Tin', [row('P', 80, 0.004, '8', '4140-ann')], spec({ coatingClass: 'tin' }))]).sfm, null);
  assert.equal(go(bare({}, spec({ endShape: 'ball' })), [donor('Low', 80, 0.004)]).sfm, null);
  const open = spec(); delete open.coatingClass; delete open.endShape;
  assert.equal(go(bare({}, open), [tool('Other', 'Any', [row('P', 90, 0.002, '11', '4140-ann')], spec({ coatingClass: 'tin', endShape: 'ball' }))]).sfm.def, 90); // coating and end shape apply only where tagged
  const app = fs.readFileSync('app.js', 'utf8'), html = fs.readFileSync('index.html', 'utf8');
  assert.match(app, /Estimate from other maker:/); assert.match(app, /get\('r3'\) !== '0'/); assert.match(html, /\.card\.r3\{/);
  console.log('rung 3 tests ok'); }
// Iscar parting speeds: the metric user-guide table (p.613), unit fixed by the inch edition's (SFM) title. Group 30 stays blank.
{ const { turnOpsOf, matPref } = await import('./calc.js');
  const d = JSON.parse(fs.readFileSync('data/iscar-parting-speeds.json', 'utf8'));
  const cell = (grade, g) => d.tools.find(t => t.grade === grade).conditions.find(c => c.subgroup === 'ISCAR ' + g);
  const g6 = cell('IC1010/IC908/808/1008', 6), g1 = cell('IC907/807', 1);
  assert.deepEqual(g6.sfm, { unit: 'm/min', min: 105, max: 160 });
  assert.equal(g6.feed, undefined); assert.equal(g6.iso, 'P'); assert.equal(g6.operation, 'parting');
  assert.ok(g6.source.url.endsWith('/files/page/615.jpg')); assert.match(g6.source.page, /^613\b/);
  assert.equal(g1.altSources[0].sfm.unit, 'ft/min'); assert.deepEqual([g1.altSources[0].sfm.min, g1.altSources[0].sfm.max], [525, 785]);
  assert.ok(g1.altSources[0].source.url.endsWith('/files/page/605.jpg'));
  assert.ok(d.tools.every(t => turnOpsOf(t).join() === 'Part' && t.conditions.every(c => c.subgroup !== 'ISCAR 30' && c.sfm && !c.feed)));
  assert.equal(d.tools.reduce((n, t) => n + t.conditions.length, 0), 207);
  assert.ok(matPref('4140-ann', g6) < matPref('4140-ann', g1));
  console.log('iscar parting speeds ok'); }
{ const { GRADE_ALIASES, matchMat } = await import('./calc.js');
  const mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, ids = new Set(mats.map(m => m.id));
  for (const g of GRADE_ALIASES) { assert.ok(ids.has(g.id), g.grade); assert.ok(['table','standard','near','alias'].includes(g.how), g.grade + ' ' + g.how); }
  const one = (grade, id, how) => assert.ok(GRADE_ALIASES.some(g => g.grade === grade && g.id === id && g.how === how), grade + ' ' + id);
  one('1045', 'p-med', 'table'); one('1050', 'p-med', 'table'); one('1030', 'p-med', 'table');
  assert.ok(!GRADE_ALIASES.some(g => g.grade === '7075'), '7075 is its own material now'); one('2024', 'al6061', 'table'); one('6063', 'al6061', 'table'); one('D2', 'd2-ann', 'table'); one('D2', 'd2-hard', 'table');
  one('304L', 'ss304', 'table'); one('316L', 'ss316', 'table'); one('321', 'ss304', 'table'); one('4130', 'p-alloy', 'table');
  one('4142', '4140-ann', 'standard'); one('4142', '4140-ht', 'standard');
  assert.ok(!GRADE_ALIASES.some(g => (g.grade === '1045' || g.grade === '1050') && g.id === 'p-mild'));
  assert.ok(!GRADE_ALIASES.some(g => g.grade === 'D2' && /^(h13|p20)/.test(g.id)));
  assert.ok(!GRADE_ALIASES.some(g => (g.grade === 'A2' || g.grade === 'D2' || g.grade === 'O1') && g.id === 'h13-hard'));
  assert.ok(!GRADE_ALIASES.some(g => (g.grade === 'A2' || g.grade === 'O1') && /^(h13|p20)/.test(g.id))); // A2/O1 are cold-work, not H13/P20 (ME, Dec 1)
  one('A2', 'd2-ann', 'near'); one('A2', 'd2-hard', 'near'); one('O1', 'd2-ann', 'near'); one('O1', 'd2-hard', 'near');
  one('4140 ht', '4140-ht', 'alias'); one('4340 ht', '4340-ht', 'alias'); one('ht', '4140-ht', 'alias'); one('heat treat', '4140-ht', 'alias');
  one('delrin', 'plastic', 'alias'); one('acetal', 'plastic', 'alias'); one('POM', 'plastic', 'alias');
  one('ss304', 'ss304', 'alias'); one('ss316', 'ss316', 'alias'); one('ss303', 'ss303', 'alias');
  const { filterOpts } = await import('./combo.js');
  const labels = ['4140 · pre-hard / heat-treated (28–40 HRC)', '4140 ht → 4140 · pre-hard / heat-treated · also called', '4340 ht → 4340 · pre-hard / heat-treated · also called', 'ht → 4140 · pre-hard / heat-treated · also called', 'heat treat → 4140 · pre-hard / heat-treated · also called', 'delrin → Plastics (acetal, Delrin, nylon, PEEK…) · also called', 'acetal → Plastics (acetal, Delrin, nylon, PEEK…) · also called', 'POM → Plastics (acetal, Delrin, nylon, PEEK…) · also called', 'Plastics (acetal, Delrin, nylon, PEEK…)', 'ss304 → Stainless, austenitic (304) · also called', 'ss316 → Stainless, austenitic (316) · also called', 'ss303 → Stainless, free-machining (303) · also called', 'Stainless, austenitic (304)', 'A2 → D2 · annealed · nearest printed class: cold-work tool steel (D2)', 'H13 · annealed (≤ ~20 HRC)', 'P20 · pre-hard 28–32 HRC', 'O1 → D2 · annealed · nearest printed class: cold-work tool steel (D2)'];
  const hits = q => filterOpts(labels, q).map(i => labels[i]);
  assert.ok(hits('4140 ht').some(x => x.startsWith('4140 ht'))); assert.ok(hits('4140 HT').some(x => x.startsWith('4140 ht')));
  assert.ok(hits('ht').some(x => x.startsWith('ht → 4140'))); assert.ok(hits('heat treat').some(x => /4140/.test(x)));
  assert.ok(hits('delrin').some(x => /[Dd]elrin/.test(x))); assert.ok(hits('POM').some(x => /POM/.test(x)));
  assert.ok(hits('ss304').some(x => x.startsWith('ss304'))); assert.ok(hits('ss316').some(x => /ss316/.test(x))); assert.ok(hits('ss303').some(x => /ss303/.test(x)));
  assert.ok(hits('A2').some(x => x.startsWith('A2 → D2'))); assert.ok(!hits('A2').some(x => /H13|P20/.test(x)));
  assert.ok(hits('O1').some(x => x.startsWith('O1 → D2'))); assert.ok(!hits('O1').some(x => /H13|P20/.test(x)));
  for (const [g, id] of [['1018', 'p-mild'], ['1045', 'p-med'], ['D2', 'd2-ann'], ['4140', '4140-ann'], ['316', 'ss316'], ['304', 'ss304'], ['6061', 'al6061'], ['H13', 'h13-ann']]) assert.match(mats.find(m => m.id === id).name, new RegExp(g));
  assert.doesNotMatch(mats.find(m => m.id === 'ss304').name, /316/);
  const mild = mats.find(m => m.id === 'p-mild');
  assert.equal(matchMat(mild, { label: 'Non-alloy steel (1018, A36, 1045)', iso: 'P', materials: ['p-mild'], sourceGroup: 'Non-alloy steel (1018, A36, 1045)' }), 'named');
  assert.ok(!mats.some(m => /4142/.test(`${m.name} ${m.named || ''}`)));
  console.log('grade alias tests pass'); }
// Item 12: 304 and 316 are separate grades. A 304-only row does not feed 316. A lumped row feeds both and keeps the maker's wording. Speeds and feeds are unchanged.
{ const { matchMat, resolveMatId, rpm } = await import('./calc.js');
  const { austeniticCover } = await import('./scripts/grade-cover.mjs');
  const crypto = await import('node:crypto');
  const mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, g = id => mats.find(m => m.id === id);
  assert.equal(resolveMatId('ss304'), 'ss304');
  assert.match(g(resolveMatId('ss304')).name, /304/); assert.doesNotMatch(g('ss304').name, /316/);
  assert.match(g('ss316').name, /316/); assert.equal(g('ss304').hb, undefined); assert.equal(g('ss316').hb, undefined);
  assert.match(g('p-mild').name, /A36/); assert.match(g('p-alloy').name, /4140/); assert.match(g('ss400').name, /400/); assert.match(g('ss303').name, /303/);
  const sand = JSON.parse(fs.readFileSync('data/sandvik-coromant-sandvik-coromill-390-pocket-guide-first-choice.json', 'utf8'));
  const s316 = sand.tools[0].conditions.find(c => c.sourceGroup === 'Stainless steel 316' && c.sfm?.value === 720);
  assert.deepEqual(s316.materials, ['ss316']); assert.equal(s316.sfm.value, 720);
  assert.equal(matchMat(g('ss316'), s316), 'named'); assert.equal(matchMat(g('ss304'), s316), null);
  assert.equal(Math.round(rpm(720, 0.5)), 5501);
  const xv = JSON.parse(fs.readFileSync('data/m-a-ford-maford-mill-xv7.json', 'utf8'));
  const lump = xv.tools.flatMap(t => t.conditions).find(c => c.sourceGroup === 'Stainless Steels - Austenitic 304, 316 (≤ 28 HRC) · ae 5% D' && c.sfm?.value === 525);
  assert.ok(lump.materials.includes('ss304') && lump.materials.includes('ss316'));
  assert.equal(matchMat(g('ss304'), lump), 'named'); assert.equal(matchMat(g('ss316'), lump), 'named');
  assert.equal(lump.sourceGroup, 'Stainless Steels - Austenitic 304, 316 (≤ 28 HRC) · ae 5% D');
  assert.equal(Math.round(rpm(525, 0.5)), 4011);
  const gu = JSON.parse(fs.readFileSync('data/guhring-tap.json', 'utf8')).tools[0].conditions.find(c => c.sourceGroup === 'Stainless, austenitic (304)');
  assert.deepEqual(gu.materials, ['ss304']); assert.deepEqual([gu.sfm.min, gu.sfm.max], [20, 30]);
  assert.equal(matchMat(g('ss304'), gu), 'named'); assert.equal(matchMat(g('ss316'), gu), null);
  const ford = JSON.parse(fs.readFileSync('data/m-a-ford-maford-mill-gp-metric.json', 'utf8')).tools[1];
  const mod = ford.conditions.find(c => /Moderately Difficult/.test(c.sourceGroup) && c.sfm.value === 75);
  const dif = ford.conditions.find(c => /Difficult to Machine/.test(c.sourceGroup) && c.sfm.value === 65);
  assert.ok(mod.materials.includes('ss304') && !mod.materials.includes('ss316'));
  assert.deepEqual(dif.materials, ['ss316']); assert.equal(dif.sfm.value, 65); assert.equal(mod.sfm.value, 75);
  assert.equal(matchMat(g('ss304'), dif), null); assert.equal(matchMat(g('ss316'), mod), null);
  const easy = ford.conditions.find(c => /Easy to Machine/.test(c.sourceGroup));
  assert.ok(!easy.materials.includes('ss304') && !easy.materials.includes('ss316'));
  const dataDir = 'data', files = fs.readdirSync(dataDir).filter(f => f.endsWith('.json') && !['index.json', 'materials.json', 'threads.json'].includes(f) && !f.startsWith('_')).sort();
  const h = crypto.createHash('sha256'); let n = 0;
  for (const f of files) { const doc = JSON.parse(fs.readFileSync(dataDir + '/' + f, 'utf8')); if (!doc.tools) continue;
    doc.tools.forEach((t, ti) => t.conditions.forEach((c, ci) => { n++;
      h.update(JSON.stringify([f, ti, ci, c.sfm ?? null, c.feed ?? null, c.fzPerD ?? null, c.printed ?? null, c.ap ?? null, c.ae ?? null, c.apx ?? null, c.aex ?? null]));
      if (!(c.materials || []).includes('ss304') && !(c.materials || []).includes('ss316')) return;
      const cover = austeniticCover(c.sourceGroup || c.material || c.label || '');
      if (cover === '316') assert.ok(c.materials.includes('ss316') && !c.materials.includes('ss304'), f);
      else if (cover === 'both') assert.ok(c.materials.includes('ss304') && c.materials.includes('ss316'), f + ' ' + (c.sourceGroup || '').slice(0, 60));
      else assert.ok(c.materials.includes('ss304') && !c.materials.includes('ss316'), cover + ' ' + f); })); }
  assert.equal(n, 139790);
  assert.equal(h.digest('hex'), '491b006dc1699e5d6a821a67e73155564b4baaef0b3077471fdac14607221a3f'); // all ranged Mitsubishi derived rows split per printed size (maker-once)
  console.log('304/316 split tests pass'); }
// Iscar CNMG 432-TF IC908 box label: ISO P range only. Midpoint of the printed range; no M/K/S/H/N numbers; TBD stub gone.
{ const { pick, matchMat } = await import('./calc.js');
  const mats = J('./data/materials.json').materials, g = id => mats.find(m => m.id === id);
  const doc = J('./data/iscar-turn.json');
  assert.ok(!doc.tools.some(t => /chipformer\/grade TBD|Not yet sourced/.test(`${t.series} ${t.notes ?? ''}`)));
  const hits = doc.tools.filter(t => /CNMG/.test(t.series));
  assert.equal(hits.length, 1);
  const t = hits[0];
  assert.match(t.series, /CNMG 432-TF IC908/); assert.match(t.series, /CNMG 120408-TF IC908/);
  assert.equal(t.mode, 'turn'); assert.equal(t.brand, 'Iscar'); assert.equal(t.conditions.length, 1);
  const c = t.conditions[0];
  assert.equal(c.iso, 'P'); assert.equal(c.materials, undefined); assert.equal(c.sourceGroup, 'ISO P');
  assert.equal(c.coolant, null); assert.equal(c.status, 'verified'); assert.equal(c.feed.kind, 'ipr');
  assert.equal(c.source.kind, 'label'); assert.equal(c.source.url, null); assert.equal(c.grade, 'IC908'); assert.equal(c.chipbreaker, 'TF');
  assert.deepEqual([c.sfm.min, c.sfm.max, c.sfm.unit], [120, 200, 'm/min']); assert.equal('start' in c.sfm, false);
  assert.deepEqual([c.feed.range.min, c.feed.range.max, c.feed.unit], [0.12, 0.35, 'mm']); assert.equal('start' in c.feed.range, false);
  assert.deepEqual([c.ap.min, c.ap.max, c.ap.unit], [1, 4, 'mm']); assert.equal((c.ap.min + c.ap.max) / 2, 2.5);
  const sp = pick(c.sfm, 3.2808), fd = pick(c.feed.range, 1 / 25.4);
  assert.match(sp.basis, /MIDPOINT/); assert.ok(Math.abs(sp.def - 160 * 3.2808) < 1e-9, String(sp.def)); assert.equal(Math.round(sp.def), 525);
  assert.match(fd.basis, /MIDPOINT/); assert.ok(Math.abs(fd.def * 25.4 - 0.235) < 1e-9); assert.ok(Math.abs(fd.def - 0.0093) < 0.0001, String(fd.def));
  const { matBad } = await import('./calc.js');
  for (const id of ['p-mild', '4140-ann']) { assert.equal(matchMat(g(id), c), 'group', id); assert.equal(matBad(g(id), c), false, id); }
  for (const id of ['ss304', 'ss316']) assert.equal(matchMat(g(id), c), null, id);
  const shown = (await import('./calc.js')).lowEnd(sp);
  assert.ok(Math.abs(shown.def - 120 * 3.2808) < 1e-9, String(shown.def)); assert.match(shown.basis, /^LOW END/);
  console.log('CNMG 432-TF IC908 box label tests pass'); }
// Mild steel must not silently take a medium/high-carbon row. Allied T-A HSS flat-bottom at 2.5 in used to pick "Medium-Carbon Steel 1030, 1040, 1050" (210 SFM).
{ const { carbonBand, medForMild, mildCarbonNote, dropMedWhenLow, matPref, matBad, matchMat, rowExcludes, turnOpOf, pick } = await import('./calc.js');
  const fs = await import('node:fs');
  const mild = JSON.parse(fs.readFileSync('data/materials.json')).materials.find(m => m.id === 'p-mild');
  assert.equal(carbonBand('Medium-Carbon Steel 1030, 1040, 1050'), 'med');
  assert.equal(carbonBand('Low-Carbon Steel 1010, 1020, 1025'), 'low');
  assert.equal(carbonBand('Non-alloy steel (1018, A36, 1045)'), 'low');
  assert.equal(carbonBand('Unalloyed steel: C = 0.25–0.55%'), 'med');
  assert.equal(carbonBand('Unalloyed steel: C = 0.1–0.25%'), 'low');
  assert.equal(carbonBand('C > 0.25…≤ 0.55 %'), 'med');
  assert.equal(carbonBand('Low & Medium Carbon Steels <0.55%C'), 'low');
  assert.equal(carbonBand('Titanium (Rm 1050)'), '');
  assert.equal(carbonBand('CARBON STEELS 1018, 1040, 1080'), 'low');
  const medRow = { label: 'Medium-Carbon Steel 1030, 1040, 1050', iso: 'P', materials: ['p-mild'], sourceGroup: 'Medium-Carbon Steel 1030, 1040, 1050', sfm: { value: 140, unit: 'ft/min' }, feed: { kind: 'ipr', unit: 'in', range: { value: 0.01 } }, status: 'verified', source: { kind: 'catalog', manufacturer: 'Allied' } };
  const lowRow = { label: 'Low-Carbon Steel 1010, 1020', iso: 'P', materials: ['p-mild'], sourceGroup: 'Low-Carbon Steel 1010, 1020', sfm: { value: 150, unit: 'ft/min' }, feed: { kind: 'ipr', unit: 'in', range: { value: 0.012 } }, status: 'verified', source: { kind: 'catalog', manufacturer: 'Allied' } };
  assert.equal(matchMat(mild, medRow), 'named');
  assert.equal(matBad(mild, medRow), false);
  assert.equal(matPref('p-mild', lowRow, mild), 0);
  assert.deepEqual(dropMedWhenLow([lowRow, medRow], 'p-mild'), [lowRow]);
  assert.deepEqual(dropMedWhenLow([medRow], 'p-mild'), [medRow]);
  const only = { conditions: [medRow] };
  assert.match(mildCarbonNote(mild, medRow, only), /Allied prints this for medium- or high-carbon steel, not 1018\/A36/);
  assert.match(mildCarbonNote(mild, medRow, only), /1030, 1040, 1050/);
  assert.match(mildCarbonNote(mild, medRow, { conditions: [medRow, lowRow] }), /pick it under Conditions/);
  assert.equal(mildCarbonNote(mild, lowRow, only), '');
  assert.match(fs.readFileSync('app.js', 'utf8'), /mildCarbonNote/);
  const pickRow = (tool, d) => {
    const ok = c => !!matchMat(mild, c) && !matBad(mild, c);
    const opts = tool.conditions.map((c, i) => [String(i), c]).filter(([, c]) => ok(c));
    const full = c => (c.printed || c.sfm && (c.feed || tool.mode === 'tap' || tool.mode === 'turn' && turnOpOf(tool, c) === 'Thread')) && c.status !== 'shop-proven' && !(d > 0 && tool.mode === 'drill' && rowExcludes(c, d));
    const cat = opts.filter(([, c]) => full(c) && c.source?.kind === 'catalog');
    const scored = cat.length ? cat : opts.filter(([, c]) => (c.sfm || c.feed || c.printed) && c.status !== 'shop-proven' && c.source?.kind === 'catalog' && !(d > 0 && tool.mode === 'drill' && rowExcludes(c, d)));
    const mp = c => matPref('p-mild', c, mild);
    let cat2 = scored.some(([, c]) => !c.paired && mp(c) < 2) ? scored.filter(([, c]) => !c.paired) : scored;
    if (cat2.some(([, c]) => mp(c) === 0)) cat2 = cat2.filter(([, c]) => mp(c) === 0);
    else if (cat2.some(([, c]) => mp(c) < 2)) cat2 = cat2.filter(([, c]) => mp(c) < 2);
    { const kept = new Set(dropMedWhenLow(cat2.map(([, c]) => c), 'p-mild')); cat2 = cat2.filter(([, c]) => kept.has(c)); }
    const pool = cat2.filter(([, c]) => c.iso === 'P').length ? cat2.filter(([, c]) => c.iso === 'P') : cat2;
    const sg = pool[0]?.[1].subgroup ?? pool[0]?.[1].label;
    const same = pool.filter(([, c]) => (c.subgroup ?? c.label) === sg);
    return same[Math.floor((same.length - 1) / 2)]?.[1];
  };
  const ta = JSON.parse(fs.readFileSync('data/allied-drill-ta-flatbottom-diamond.json')).tools[0];
  assert.match(ta.series, /T-A HSS insert, Flat Bottom/);
  const picked = pickRow(ta, 2.5);
  assert.ok(picked, 'a row is picked');
  assert.equal(medForMild(picked) && !mildCarbonNote(mild, picked, ta), false);
  assert.equal(medForMild(picked), false);
  assert.match(picked.label, /Low-Carbon Steel 1010, 1020, 1025/);
  assert.equal(picked.sfm.value, 225);
  const band = picked.feed.bands.find(([a, z]) => 2.5 >= a - 1e-4 && 2.5 <= z + 1e-4);
  assert.equal(band[2], 0.016);
  assert.match(picked.source.page, /A30:120-121/);
  const carb = JSON.parse(fs.readFileSync('data/allied-drill.json')).tools[0];
  const kept = pickRow(carb, 1);
  assert.match(kept.label, /Low-carbon 1010\/1020 \(mild\) 85-125 BHN · TiN/);
  assert.equal(kept.sfm.value, 300);
  assert.equal(kept.feed.bands.find(([a, z]) => 1 >= a - 1e-4 && 1 <= z + 1e-4)[2], 0.017);
  assert.equal(pick(kept.sfm).def, 300);
  console.log('mild vs medium-carbon tests pass'); }
// Chip-thinning cap, slot fallback, and the generic baseline. Stored catalog numbers are not changed.
{ const { compute, thinFactor, appliedThin } = await import('./calc.js');
  const { thinNote, resolveFeed, packTool, genericQuote, preferFinish, radialCovers } = await import('./fallback.js');
  const d = 0.625, fpt = 0.004, sfm = 100, z = 4, ae = 0.006;
  const light = compute({ sfm, d, fpt, z, ae, ap: d, stickout: 1.5, iso: 'P' });
  assert.ok(light.fpt <= fpt * 2 + 1e-9, 'capped fpt ' + light.fpt);
  assert.equal(light.thin.capped, true);
  assert.equal(+light.fpt.toFixed(4), 0.008);
  assert.equal(+light.ipm.toFixed(1), 19.6);
  const note = thinNote({ brand: 'Accupro', ae, d, fpt, th: light.thin });
  assert.match(note, /Thinning capped at 2× \(app limit, not Accupro's number\)/);
  assert.match(note, /Your WOC is 1% of D/);
  assert.match(note, /Uncapped would be 0\.0205 in\/t \(\+413%\)/);
  const raw = thinFactor(ae, d);
  assert.ok(Math.abs(raw - light.thin.raw) < 1e-9);
  const w25 = compute({ sfm, d, fpt, z, ae: 0.25 * d, ap: d, stickout: 1.5, iso: 'P' });
  assert.equal(w25.thin.capped, false);
  assert.ok(Math.abs(w25.fpt - fpt * thinFactor(0.25 * d, d)) < 1e-12);
  assert.equal(+w25.ipm.toFixed(1), 11.3);
  assert.equal(appliedThin(0.25 * d, d).factor.toFixed(3), '1.155');
  const w50 = compute({ sfm, d, fpt, z, ae: 0.5 * d, ap: d, stickout: 1.5, iso: 'P' });
  assert.equal(w50.thin.factor, 1);
  assert.equal(+w50.ipm.toFixed(1), 9.8);
  const acc = JSON.parse(fs.readFileSync('data/accupro-mill.json', 'utf8'));
  const gp = acc.tools[0], ph = acc.tools[1];
  const mat = IDX.materials.find(m => m.id === 'p-mild');
  const packed = packTool(gp, 'accupro-mill.json#0');
  const slot = resolveFeed({ tool: packed, mat, iso: 'P', mode: 'mill', cut: 'Slot', d, pool: [], baseline: null, maxStep: 2 });
  assert.equal(slot.step, 2);
  assert.equal(slot.estimate, true);
  assert.ok(Math.abs(slot.fpt - 0.003) < 1e-9, String(slot.fpt));
  assert.equal(slot.sfm, 100);
  assert.match(slot.text, /chip load ×0\.75 for slotting/);
  assert.match(slot.text, /p\. 5/);
  assert.match(slot.text, /not Accupro's number/);
  assert.ok(slot.url.includes('accupro-general-purpose'));
  const side = resolveFeed({ tool: packed, mat, iso: 'P', mode: 'mill', cut: '', d, pool: [], baseline: null });
  assert.equal(side.step, 1);
  assert.equal(side.estimate, false);
  assert.equal(side.fpt, 0.004);
  const fin = ph.conditions.findIndex(c => /<\s*\.010 radial/.test(c.operation || '') && c.materials?.includes('p-mild'));
  assert.ok(fin >= 0);
  assert.equal(radialCovers(ph.conditions[fin], 0.006, d), true);
  assert.equal(preferFinish(ph.conditions, 0.006, d, c => c.materials?.includes('p-mild')), fin);
  const html = fs.readFileSync('index.html', 'utf8');
  const appSrc = fs.readFileSync('app.js', 'utf8');
  assert.match(appSrc, /Generic \/ Unknown/);
  assert.match(html, /Carbide is noticeably heavier and dull gray\. HSS is lighter and often shiny\./);
  assert.match(html, /Shop guide, colour is a hint, not proof/);
  assert.match(html, /<summary>What color is it\?<\/summary>/); for (const k of ['tin', 'zrn', 'ticn', 'altin', 'dlc', 'uncoated']) assert.match(html, new RegExp(`class="cg" data-coat="${k}"`)); // one tappable line per coating
  // guide folded behind a tap
  assert.match(html, /data-path="gen">Generic tool</); assert.match(html, /data-path="label">Known tool</);
  // Max RPM box (main screen, next to Coolant): remembered on the phone, lower of it and the machine profile, labeled cap, no-limit warning only when both are empty.
  assert.match(html, /<label>Max RPM <small>\(your spindle\)<\/small><input id="myRpm" type="number"[^>]*min-height:56px/); assert.ok(html.indexOf('id="myRpm"') < html.indexOf('id="cool"'));
  assert.match(appSrc, /LS\.set\('myRpm'/); assert.match(appSrc, /LS\.get\('myRpm'/); assert.doesNotMatch(appSrc, /LS\.set\('(mat|lastMat)/);
  assert.match(appSrc, /Math\.min\(a, b\)/); assert.match(appSrc, /RPM capped at your max \(\$\{MYRPM\(\)\}\)/);
  assert.match(appSrc, /function noLimit\(\) \{ return !\$\('mach'\)\.value && !MYRPM\(\); \}/);
  assert.match(appSrc, /if \(BAR\.capped\) \$\('bar'\)\.innerHTML \+= `<span class="warn" id="barCap"/); assert.match(appSrc, /if \(o\.capped\) BAR\.capped = true;/); assert.match(appSrc, /if \(r\.capped\) BAR\.capped = true;/); assert.doesNotMatch(appSrc, /'capped at machine max RPM<\/span>'/);
  { const { compute } = await import('./calc.js'); const free = compute({ sfm: 1000, d: 0.25, fpt: 0.002, z: 3, ae: 0.0625, ap: 0.25, stickout: 0, maxRpm: 0, maxHp: 0, iso: 'N' }), cap = compute({ sfm: 1000, d: 0.25, fpt: 0.002, z: 3, ae: 0.0625, ap: 0.25, stickout: 0, maxRpm: 4000, maxHp: 0, iso: 'N' });
    assert.ok(free.rpm > 15000 && !free.capped); assert.ok(cap.capped && Math.abs(cap.rpm - 4000) < 1e-6); assert.ok(Math.abs(cap.ipm / free.ipm - 4000 / free.rpm) < 1e-6, 'IPM recomputed at the capped RPM'); }
  assert.match(appSrc, /ESTIMATE · source/); // short tag on each generic card
  assert.match(appSrc, /id="srcOnce"/); // full source sentence once, under the cards
  assert.match(appSrc, /\$\('setup'\)\.hidden/); // hide manufacturer-condition setup on the generic path
  assert.doesNotMatch(html + appSrc, /Advanced/i); assert.doesNotMatch(appSrc, /\$\('mat'\)\.value = 'p-mild'/); // material never defaulted (fresh pick every open)
  assert.doesNotMatch(appSrc, /\$\('pn'\)\.focus\(\)/); // Known tool must not jump past Material
  assert.doesNotMatch(appSrc, /CALCULATED:/);
  assert.ok(html.indexOf('id="mach"') < html.indexOf('id="refine"') && html.indexOf('id="ae"') < html.indexOf('id="refine"') && html.indexOf('id="cut"') < html.indexOf('id="refine"')); // machine, cut, WOC/DOC up top
  assert.match(html, /Gold = TiN \(general purpose\)/);
  assert.match(html, /Pale champagne gold = ZrN/);
  assert.match(html, /Blue-gray to rose-violet = TiCN/);
  assert.match(html, /Violet, dark gray, or near-black = TiAlN\/AlTiN/); assert.match(html, /Carbide tools only\. Black on HSS is black oxide\./); assert.match(html, /data-coat="uncoated"><i[^>]*><\/i><span>Dull black on HSS = black oxide\. Run it as uncoated\./);
  assert.match(html, /Dark gray with a rainbow sheen = DLC\/diamond/);
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8'));
  assert.ok(base.cells.length > 20, 'baseline cells ' + base.cells.length);
  const g = (over = {}) => genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'uncoated', d: 0.5, z: 3, iso: 'P', ae: 0.125, ...over });
  const carb = g();
  assert.ok(carb.rpm > 0 && carb.ipm > 0, JSON.stringify(carb));
  assert.match(carb.text, /Generic carbide 3-fl baseline/);
  assert.match(carb.text, /Source:/);
  assert.ok(carb.url || carb.page);
  const drillAl = genericQuote({ baseline: base, mode: 'drill', kind: 'Drill', sub: 'hss', coat: 'uncoated', d: 0.25, z: 2, iso: 'N' });
  assert.ok(drillAl.rpm > 0 && drillAl.ipm > 0);
  assert.match(drillAl.text, /Generic HSS baseline/);
  const hss304 = genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'hss', coat: 'uncoated', d: 0.375, z: 4, iso: 'M', ae: 0.375 * 0.25 });
  assert.ok(hss304.rpm > 0 && hss304.ipm > 0);
  const unsure = genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'uncoated', unsure: true, d: 0.5, z: 3, iso: 'P', ae: 0.125 });
  const hssSame = genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'hss', coat: 'uncoated', d: 0.5, z: 3, iso: 'P', ae: 0.125 });
  assert.match(unsure.text, /Generic HSS uncoated \(tool material unknown\)/);
  assert.equal(+unsure.rpm.toFixed(4), +hssSame.rpm.toFixed(4));
  assert.equal(+unsure.ipm.toFixed(4), +hssSame.ipm.toFixed(4));
  const unk = g({ coat: 'unknown', sub: 'carbide' });
  const tin = g({ coat: 'tin', sub: 'carbide' });
  const unc = g({ coat: 'uncoated', sub: 'carbide' });
  if (unk.coatUsed === 'tin') { assert.match(unk.coatNote, /using TiN numbers/); assert.equal(+unk.rpm.toFixed(4), +tin.rpm.toFixed(4)); assert.equal(+unk.ipm.toFixed(4), +tin.ipm.toFixed(4)); }
  else { assert.equal(unk.coatUsed, 'uncoated'); assert.match(unk.coatNote, /using uncoated numbers/); assert.equal(+unk.rpm.toFixed(4), +unc.rpm.toFixed(4)); assert.equal(+unk.ipm.toFixed(4), +unc.ipm.toFixed(4)); }
  const unkDrill = genericQuote({ baseline: base, mode: 'drill', kind: 'Drill', sub: 'hss', coat: 'unknown', d: 0.25, z: 2, iso: 'P' });
  const tinDrill = genericQuote({ baseline: base, mode: 'drill', kind: 'Drill', sub: 'hss', coat: 'tin', d: 0.25, z: 2, iso: 'P' });
  assert.equal(unkDrill.coatUsed, 'tin');
  assert.match(unkDrill.coatNote, /coating unknown, using TiN numbers/);
  assert.equal(+unkDrill.rpm.toFixed(4), +tinDrill.rpm.toFixed(4));
  assert.equal(+unkDrill.ipm.toFixed(4), +tinDrill.ipm.toFixed(4));
  console.log('thinning cap, slot estimate, generic baseline tests pass', { coatUnknown: unk.coatUsed, cells: base.cells.length, coats: base.coats });
  const mats = ['p-mild', 'ss304', 'gray-iron', 'al6061', 'ti64', 'h13-hard'].map(id => IDX.materials.find(m => m.id === id));
  const files = fs.readdirSync('data').filter(f => f.endsWith('.json') && !['index.json', 'materials.json', 'threads.json', '_baseline.json'].includes(f) && !f.startsWith('_'));
  const pool = []; const seen = new Set();
  for (const f of files) { const doc = JSON.parse(fs.readFileSync('data/' + f, 'utf8')); if (!doc.tools) continue;
    doc.tools.forEach((t, i) => { const p = packTool(t, f + '#' + i); if (!p) return; pool.push(p); const k = p.mode + '|' + p.kind; if (!seen.has(k)) seen.add(k); }); }
  const sample = [];
  for (const k of seen) { const hit = pool.find(p => p.mode + '|' + p.kind === k); if (hit) sample.push(hit); }
  const before = { 1: 0, none: 0 }, after = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const ex = { 4: null, 5: null };
  for (const tool of sample) for (const mat of mats) for (const cut of (tool.mode === 'mill' ? ['', 'Slot', 'Side', 'HEM'] : [''])) for (const dia of [0.25, 0.5, 0.625]) {
    const q = { tool, mat, iso: mat.iso, mode: tool.mode, cut, d: dia, pool, baseline: base };
    const old = resolveFeed({ ...q, maxStep: 1 });
    if (old?.step === 1) before[1]++; else before.none++;
    const now = resolveFeed(q);
    if (!now) { after.none = (after.none || 0) + 1; continue; }
    assert.ok(now.sfm > 0, tool.kind + ' ' + mat.id + ' ' + cut + ' ' + dia);
    if (tool.mode !== 'tap') assert.ok(now.fpt > 0, tool.series);
    if (now.step > 1) { assert.equal(now.estimate, true); assert.match(now.text, /^Estimate:/); assert.ok(now.url || now.page, now.text); }
    if (now.step >= 3 && tool.sub && tool.sub !== 'unspecified' && now.sub && now.sub !== 'unspecified') assert.equal(now.sub, tool.sub);
    after[now.step]++;
    if (!ex[now.step]) ex[now.step] = { key: tool.key, mat: mat.id, cut, d: dia, text: now.text.slice(0, 160) };
  }
  console.log('fallback steps before', before, 'after', after);
  console.log('step examples', JSON.stringify(ex));
  console.log('fallback ladder sample pass'); }
{ const { resolveFeed, packTool, matchPart, noRowLine } = await import('./fallback.js');
  const { rpm } = await import('./calc.js');
  const mild = IDX.materials.find(m => m.id === 'p-mild');
  const ss = IDX.materials.find(m => m.id === 'ss304');
  const gdoc = JSON.parse(fs.readFileSync('data/guhring-drill-ipr-v2.json', 'utf8'));
  const raw205 = gdoc.tools.find(t => /205/.test(t.series));
  const t205 = packTool(raw205, 'guhring-drill-ipr-v2.json#205');
  assert.equal(t205.sub, 'hss');
  assert.match(noRowLine(t205, ss), /Guhring 205 \/ 206 prints no stainless row/);
  const files = fs.readdirSync('data').filter(f => f.endsWith('.json') && !['index.json', 'materials.json', 'threads.json', '_baseline.json'].includes(f) && !f.startsWith('_'));
  const pool = [];
  for (const f of files) { const doc = JSON.parse(fs.readFileSync('data/' + f, 'utf8')); if (!doc.tools) continue;
    doc.tools.forEach((t, i) => { const p = packTool(t, f + '#' + i); if (p && (p.mode === 'mill' || p.mode === 'drill')) pool.push(p); }); }
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8'));
  const hit = resolveFeed({ tool: t205, mat: ss, iso: 'M', mode: 'drill', d: 0.719, pool, baseline: base });
  assert.ok(hit && hit.sfm > 0 && hit.fpt > 0, JSON.stringify(hit));
  assert.notEqual(hit.sub, 'carbide');
  assert.equal(hit.estimate, true);
  assert.match(hit.text, /Estimate:/);
  const r = rpm(hit.sfm, 0.719);
  assert.ok(hit.sfm >= 20 && hit.sfm <= 80, 'sfm ' + hit.sfm);
  assert.ok(r >= 100 && r <= 400, 'rpm ' + r);
  assert.ok(hit.fpt >= 0.004 && hit.fpt <= 0.016, 'ipr ' + hit.fpt);
  console.log('205/304 HSS borrow', { step: hit.step, sub: hit.sub, sfm: hit.sfm, ipr: hit.fpt, rpm: +r.toFixed(1), from: hit.brand + ' ' + hit.series });
  assert.ok(hit.sfm >= 25 && hit.sfm <= 50, '205 sfm ' + hit.sfm);
  assert.equal(hit.sub, 'hss');
  const { genericQuote, medianRow } = await import('./fallback.js');
  assert.equal(medianRow([{ sfm: 10, feed: 1, brand: 'a', series: 'a' }, { sfm: 30, feed: 1, brand: 'b', series: 'b' }, { sfm: 20, feed: 1, brand: 'c', series: 'c' }]).sfm, 20);
  assert.equal(medianRow([{ sfm: 10, feed: 1, brand: 'a', series: 'a' }, { sfm: 40, feed: 1, brand: 'b', series: 'b' }, { sfm: 20, feed: 1, brand: 'c', series: 'c' }, { sfm: 30, feed: 1, brand: 'd', series: 'd' }]).sfm, 20);
  const mill = genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'hss', coat: 'uncoated', unsure: true, d: 0.5, z: 4, iso: 'P', ae: 0.125 });
  const drillAl = genericQuote({ baseline: base, mode: 'drill', kind: 'Drill', sub: 'hss', coat: 'uncoated', d: 0.25, z: 2, iso: 'N' });
  const flag = (name, sfm, lo, hi) => { const off = sfm < lo || sfm > hi; console.log(`${off ? 'FLAG' : 'ok'} ${name}: ${sfm} SFM, sanity ${lo}-${hi}`); assert.ok(sfm > lo * 0.75 && sfm < hi * 1.5, name + ' far off ' + sfm); };
  flag('HSS 1/2 end mill mild', mill.sfm, 60, 100);
  // iso-N-only lands on brass 130 (Guhring 235/245 p.1), which trips the 150-300 sanity window. Named 6061 uses the printed aluminum row (Guhring 549/550 p.1, 260 SFM, 1/4 in .0100).
  flag('HSS 1/4 drill ISO N (brass group)', drillAl.sfm, 90, 180);
  assert.equal(drillAl.sfm, 130); assert.match(drillAl.text, /Brass, long-chipping/); assert.match(drillAl.caution, /not aluminum/);
  { const al = genericQuote({ baseline: base, mode: 'drill', kind: 'Drill', sub: 'hss', coat: 'uncoated', d: 0.25, z: 2, iso: 'N', mat: JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials.find(m => m.id === 'al6061') });
    flag('HSS 1/4 drill aluminum 6061', al.sfm, 150, 300);
    assert.equal(al.sfm, 260); assert.equal(al.fpt, 0.01); assert.match(al.text, /Al wrought alloys/); assert.equal(al.caution || '', ''); }
  console.log('baseline sanity', { mill: { sfm: mill.sfm, fpt: mill.fpt, rpm: +mill.rpm.toFixed(0), ipm: +mill.ipm.toFixed(2), from: mill.brand + ' ' + mill.series }, drillAl: { sfm: drillAl.sfm, fpt: drillAl.fpt, rpm: +drillAl.rpm.toFixed(0), ipm: +drillAl.ipm.toFixed(2), from: drillAl.brand + ' ' + drillAl.series } });
  // Generic by material (ME test items 1-3): material rows first, hardness enforced, every pick gets a printed page.
  { const mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, g = id => mats.find(m => m.id === id);
    const gq = (mode, sub, id, d, x = {}) => genericQuote({ baseline: base, mode, kind: { mill: 'End mill', drill: 'Drill', turn: 'Insert', tap: 'Tap' }[mode], sub, coat: 'uncoated', d, z: mode === 'mill' ? 4 : 2, iso: g(id).iso, mat: g(id), ...x });
    const ht = gq('mill', 'carbide', '4140-ht', 0.5), mild = gq('mill', 'carbide', 'p-mild', 0.5);
    assert.ok(ht.sfm < mild.sfm, `4140 HT carbide ${ht.sfm} should be below mild ${mild.sfm}`);
    assert.doesNotMatch(ht.text, /Group number/);
    const inc = gq('mill', 'hss', 'in718', 0.5);
    assert.ok(inc.sfm <= 15 && /Hertel/.test(inc.brand), 'Inconel HSS ' + inc.sfm + ' ' + inc.brand); // Hertel HSS p.1 prints 7-8 / 12-15 SFM
    const h13 = gq('mill', 'hss', 'h13-hard', 0.5);
    assert.match(h13.warn, /No maker prints HSS above ~40 HRC/); assert.match(h13.text, /carbide/);
    const t304 = gq('turn', 'carbide', 'ss304', 3, { ap: 0.04 }), tap = gq('tap', 'hss', 'p-mild', 0.25, { pitch: 0.05 });
    assert.ok(t304.rpm > 0 && t304.fpt > 0 && t304.ipm > 0, 'turn 304 ' + JSON.stringify(t304));
    assert.ok(tap.rpm > 0 && tap.fpt === 0.05 && tap.ipm > 0, 'tap 1/4-20 ' + JSON.stringify(tap));
    { const c304 = gq('drill', 'cobalt', 'ss304', 0.25); assert.ok(!/Coated-tool number/.test(c304.caution || '')); assert.match(c304.text, /uncoated HSS row for it used/); } // only coated cobalt rows printed for 304: uncoated HSS row used instead (ME, Dec 1)
    const d15 = gq('drill', 'hss', 'p-mild', 15 / 64);
    assert.doesNotMatch(d15.text, /\balloy/i, 'mild-steel drill used an alloy row: ' + d15.text); // "Unalloyed" rows are mild steel
    // Generic pick fix (ME): one printed row near the middle, low-end speed, middle chip load, no light/ball/derived rows.
    const s304 = gq('mill', 'carbide', 'ss304', 0.5);
    assert.ok(Math.abs(s304.fpt - 0.0019) < 0.0002, '304 carbide 1/2 fpt ' + s304.fpt);
    assert.equal(s304.note, "Don't go lighter than this, rubbing work-hardens it.");
    assert.equal(gq('mill', 'carbide', 'ss316', 0.5).note, "Don't go lighter than this, rubbing work-hardens it.");
    assert.equal(mild.note, ''); assert.equal(ht.note, "Annealed and heat-treated numbers come from different makers' charts.");
    assert.ok(ht.fpt >= 0.0015, '4140 HT fpt ' + ht.fpt);
    const h13c = gq('mill', 'carbide', 'h13-hard', 0.5);
    assert.doesNotMatch(`${h13c.series} ${h13c.text}`, /56B|ball|HSM|Fin\b|finish/i, 'H13 hard from a light-cut row: ' + h13c.text);
    assert.ok(h13c.fpt >= 0.002 && h13c.sfm <= 250, 'H13 hard carbide ' + h13c.sfm + ' ' + h13c.fpt);
    assert.match(h13.warn, /use carbide/);
    const hssMild = gq('mill', 'hss', 'p-mild', 0.5);
    // HSS in 4140 never runs faster than HSS in mild steel (capped and labeled when the row prints more), and HT never faster than annealed.
    { const qa = gq('mill', 'hss', '4140-ann', 0.5), qh = gq('mill', 'hss', '4140-ht', 0.5);
      for (const q of [qa, qh]) { assert.ok(q.sfm <= hssMild.sfm, 'HSS 4140 ' + q.sfm); if (q.capped) assert.match(q.text, /Capped at mild steel/); assert.doesNotMatch(q.text, /Group number/); }
      assert.ok(qh.sfm <= qa.sfm, `HSS 4140 HT ${qh.sfm} above annealed ${qa.sfm}`); }
    // Generic capping still labels: a row printing above mild steel is capped (synthetic baseline).
    { const cell = (mat, sfm) => ({ mode: 'mill', kind: 'End mill', sub: 'hss', coat: 'uncoated', iso: 'P', dia: 0.5, sfm, feed: 0.002, feedKind: 'fz', at: 0.5, brand: 'X', series: 'S', page: '9', mat, tier: 0 });
      const q = genericQuote({ baseline: { cells: [cell('p-mild', 100), cell('4140-ann', 140)] }, mode: 'mill', kind: 'End mill', sub: 'hss', coat: 'uncoated', d: 0.5, z: 4, iso: 'P', mat: g('4140-ann') });
      assert.equal(q.sfm, 100); assert.ok(q.capped); assert.match(q.text, /Capped at mild steel: 100 SFM .*4140 row prints 140/); }
    // HSS picks never cite a carbide or cobalt/PM tool (ME: YG-1 ONLY ONE is coated PM60 cobalt HSS, p.2; GYG67 is a ball nose, p.17).
    { const { substrateOf } = await import('./fallback.js'), bySeries = new Map();
      for (const f of fs.readdirSync('data').filter(f => f.endsWith('.json') && !f.startsWith('_') && !['index.json', 'materials.json', 'threads.json'].includes(f))) { let dd; try { dd = JSON.parse(fs.readFileSync('data/' + f, 'utf8')); } catch { continue; } for (const t of dd.tools || []) if (t.mode === 'mill' || t.mode === 'drill') bySeries.set(`${t.mode}|${t.series}`, substrateOf(t)); }
      const yg = JSON.parse(fs.readFileSync('data/yg-1-onlyone-pm60.json', 'utf8')).tools;
      assert.ok(yg.every(t => substrateOf(t) === 'cobalt'), 'ONLY ONE PM60 is cobalt HSS'); assert.match(yg.find(t => /GYG67/.test(t.series)).series, /ball nose/);
      for (const m of mats) for (const mode of ['mill', 'drill']) for (const d of [0.125, 0.25, 0.5]) {
        const q = gq(mode, 'hss', m.id, d); if (q.warn || /row used/.test(q.text)) continue; // HSS-above-40-HRC carbide warning, or a labeled substitute
        assert.equal(bySeries.get(`${mode}|${q.series}`), 'hss', `HSS ${mode} ${m.id} ${d} cites ${q.series}`); } }
    // Drill feed column (ME): the column printed for the drill size, else the nearest printed column below it. Never a bigger column when a smaller one is printed.
    { const d15 = gq('drill', 'hss', 'p-mild', 15 / 64);
      assert.ok(d15.fpt <= 0.0045, '15/64 HSS mild ipr ' + d15.fpt); assert.match(d15.text, /Drill feed from the printed [\d.]+ in \([\d.]+ mm\) column/);
      const cb = gq('drill', 'carbide', 'p-mild', 0.125); assert.match(cb.text, /Drill feed from the printed 0\.1(25|18) in/);
      for (const m of mats) for (const sub of ['hss', 'cobalt', 'carbide']) for (const d of [0.1, 0.201, 15 / 64, 0.3, 0.45, 0.6]) {
        const q = gq('drill', sub, m.id, d), at = q.text.match(/printed ([\d.]+) in \([\d.]+ mm\) column/);
        if (!at) continue; assert.ok(+at[1] <= d * 1.01 + 0.0005 || /smallest size printed/.test(q.text), `drill ${sub} ${m.id} ${d} used the ${at[1]} column`); }
      const base1 = { cells: [{ mode: 'drill', kind: 'Drill', sub: 'hss', coat: 'uncoated', iso: 'P', dia: 0.1875, sfm: 80, feed: 0.004, feedKind: 'ipr', at: 0.125, cols: [[0.0625, 0.0015], [0.125, 0.004], [0.25, 0.0065]], brand: 'G', series: 'S', page: '1', mat: 'p-mild', tier: 0 }] };
      const one = dd => genericQuote({ baseline: base1, mode: 'drill', kind: 'Drill', sub: 'hss', coat: 'uncoated', d: dd, z: 2, iso: 'P', mat: g('p-mild') });
      assert.equal(one(15 / 64).fpt, 0.004); assert.equal(one(0.25).fpt, 0.0065); assert.equal(one(0.249).fpt, 0.0065); assert.equal(one(0.05).fpt, 0.0015); }
    assert.equal(gq('mill', 'hss', 'plastic', 0.5).capped, false);
    for (const q of [s304, ht, h13c]) assert.match(q.text, /Speed: (low end of printed range [^;]+|as printed); chip load: (middle of printed range|as printed)/);
    // Dormer pages: each tool cites its PDF page (verified +1 fix), e.g. S212 on p.20, S221 on p.24.
    { const dd = JSON.parse(fs.readFileSync('data/dormer-pramet-mill-endmills.json', 'utf8')), pgOf = sr => new Set(dd.tools.find(t => new RegExp(`\\b${sr}\\b`).test(t.series)).conditions.map(c => String(c.source.page).match(/\d+/)[0]));
      assert.deepEqual([...pgOf('S212')], ['20']); assert.deepEqual([...pgOf('S221')], ['24']);
      assert.ok(dd.tools.filter(t => /^S2/.test(t.series.replace(/^Dormer /, '')) && !/S20[67]/.test(t.series)).every(t => /AlTiN/.test(t.coating)), 'Dormer S2xx AlTiN'); }
    // Mitsubishi MS2MD derived rows: one speed per printed size (12 mm hardened = 143.3 m/min, not the 100.5 of the 1 mm size).
    { const md = JSON.parse(fs.readFileSync('data/mitsubishi-materials-mitsubishi-mill-solid-endmills.json', 'utf8')).tools.find(t => t.series === 'MS2MD');
      const r12 = md.conditions.find(c => c.status === 'derived' && /45-55HRC/.test(c.label) && c.feed.byDiameter['12']);
      assert.equal(r12.sfm.value, 143.3); assert.equal(Object.keys(r12.feed.byDiameter).length, 1); }
    // Every ranged Mitsubishi DERIVED row is split per printed size (maker-once): one speed, at most one size each, still derived.
    { const mm = JSON.parse(fs.readFileSync('data/mitsubishi-materials-mitsubishi-mill-solid-endmills.json', 'utf8')).tools, der = mm.flatMap(t => t.conditions.filter(c => c.status === 'derived').map(c => ({ t, c })));
      assert.ok(der.length > 800 && der.every(({ c }) => c.sfm.min == null && c.sfm.value > 0 && Object.keys(c.feed?.byDiameter ?? {}).length <= 1 && / · DC .* · DERIVED/.test(c.label)), 'Mitsubishi derived rows not split');
      const ls12 = der.find(({ t, c }) => t.series === 'MS2LS' && c.operation === 'Slotting' && c.feed?.byDiameter['12']);
      assert.equal(ls12.c.sfm.value, 75.4); assert.equal(ls12.c.feed.byDiameter['12'], 0.05);
      assert.ok(!base.cells.some(c => c.brand === 'Mitsubishi Materials' && /DERIVED/.test(c.row ?? c.label ?? '')), 'derived rows stay out of generic'); }
    // Each maker counts once: its own middle row first, then the middle across makers. Two makers tie, so the heavier printed chip wins.
    { const { makerMiddle } = await import('./fallback.js'), r = (brand, sfm, feed) => ({ brand, series: brand + sfm, sfm, feed });
      assert.equal(makerMiddle([r('A', 100, 0.002), r('A', 105, 0.002), r('A', 110, 0.002), r('A', 95, 0.002), r('B', 200, 0.002), r('C', 300, 0.002)]).brand, 'B');
      assert.equal(makerMiddle([r('Dormer', 197, 0.0011), r('Hertel', 250, 0.0035), r('Hertel', 600, 0.0085)]).sfm, 250); }
    // Combo tools (drill/end mills, chamfer, countersink...) never feed the no-brand numbers.
    assert.ok(!base.cells.some(c => /drill\s*\/\s*end\s*mill|drill[- ]?mill|chamfer|countersink|dovetail|keyseat|engrav/i.test(`${c.series} ${c.row ?? ''}`)), 'combo tool in baseline');
    { const ti = gq('mill', 'carbide', 'ti64', 0.5, { coat: 'altin' });
      assert.equal(ti.sfm, 160); assert.ok(Math.abs(ti.fpt - 0.0019) < 0.00005, 'Ti AlTiN ' + ti.fpt); assert.match(ti.text, /TitaNox/);
      const al = gq('mill', 'hss', 'al6061', 0.5);
      assert.equal(al.sfm, 250); assert.ok(Math.abs(al.fpt - 0.0035) < 0.00005, 'HSS 6061 ' + al.fpt); assert.match(al.text, /Hertel/); }
    // 4340 (and 4140) heat treated never runs faster than annealed, HSS or carbide.
    // Same maker: HT never faster than annealed. Different makers' charts (printed numbers kept, ME): both cards must say so.
    const MIX = "Annealed and heat-treated numbers come from different makers' charts.";
    for (const sub of ['hss', 'carbide']) for (const a of ['4140', '4340']) { const qa = gq('mill', sub, a + '-ann', 0.5), qh = gq('mill', sub, a + '-ht', 0.5);
      if (qa.brand === qh.brand) { assert.ok(qh.sfm <= qa.sfm, `${sub} ${a} HT ${qh.sfm} above annealed ${qa.sfm}`); assert.ok(!qa.note.includes(MIX) && !qh.note.includes(MIX)); }
      else { assert.ok(qa.note.includes(MIX) && qh.note.includes(MIX), `${sub} ${a} different makers without the line`); } }
    // Size-band boundary (ME): 1/2 in on Kodiak's 1/4-1/2 and 1/2-1 bands takes the 1/2-1 band at every hardness.
    { const a = gq('mill', 'carbide', '4340-ann', 0.5), h = gq('mill', 'carbide', '4340-ht', 0.5);
      assert.deepEqual([a.sfm, a.fpt, h.sfm, h.fpt], [225, 0.003, 125, 0.002]); assert.match(a.brand + h.brand, /^Kodiak.*Kodiak/);
      assert.match(a.text, /middle of printed range \.0020–\.0040/); assert.match(h.text, /middle of printed range \.0010–\.0030/);
      const q4 = gq('mill', 'carbide', '4140-ann', 0.5), h4 = gq('mill', 'carbide', '4140-ht', 0.5);
      assert.equal(q4.note, MIX); assert.equal(h4.note, MIX); assert.notEqual(q4.brand, h4.brand);
      const { diaSpan } = await import('./fallback.js'); assert.deepEqual(diaSpan('X (Rc under 32) — dia 1/2"-1"'), [0.5, 1]);
      assert.ok(!base.cells.some(c => /^Kodiak/.test(c.brand) && c.dia === 0.5 && c.fRange && c.fRange[0] === 0.0008 && c.fRange[1] === 0.002), 'Kodiak 1/4-1/2 band used at 1/2'); }
    // Light printed chip load (ME): HSS/cobalt end mill in steel at .0010 ipt or less gets a gray note; range rows point to the top of the printed range. No new number.
    { const single = 'Light printed chip load; watch for rubbing.', ranged = 'Light printed chip load. If it rubs or squeals, step up toward the top of the printed range.';
      for (const id of ['4140-ann', '4140-ht', '4340-ann', '4340-ht']) { const q = gq('mill', 'hss', id, 0.5); assert.equal(q.note, single, id); assert.ok(q.fpt <= 0.001); assert.match(q.text, /Dormer/); }
      assert.equal(gq('mill', 'hss', 'p-mild', 0.5).note, ''); assert.doesNotMatch(gq('mill', 'carbide', '4140-ann', 0.5).note, /Light printed/);
      for (const d of [0.125, 0.1875, 0.25]) assert.doesNotMatch(gq('mill', 'hss', '4140-ann', d).note, /Light printed/, 'light-chip note under 3/8 at ' + d); // 3/8 and up only (ME)
      assert.match(gq('mill', 'hss', '4140-ann', 0.375).note, /Light printed/);
      assert.match(gq('mill', 'hss', 'ss304', 0.5).note, /rubbing work-hardens/);
      const cell = (feed, fRange) => ({ mode: 'mill', kind: 'End mill', sub: 'hss', coat: 'uncoated', iso: 'P', dia: 0.5, sfm: 80, feed, feedKind: 'fz', at: 0.5, ...(fRange ? { fRange } : {}), brand: 'X', series: 'S', page: '3', mat: '4140-ann', tier: 0 });
      const syn = (c) => genericQuote({ baseline: { cells: [c] }, mode: 'mill', kind: 'End mill', sub: 'hss', coat: 'uncoated', d: 0.5, z: 4, iso: 'P', mat: g('4140-ann') });
      const r = syn(cell(0.0008, [0.0006, 0.001])); assert.equal(r.note, ranged); assert.equal(r.fpt, 0.0008);
      assert.equal(syn(cell(0.0008)).note, single); assert.equal(syn(cell(0.0015, [0.001, 0.002])).note, ''); }
    // 1/8 carbide drill: Guhring 6489 p.1 prints no coolant type, so no through-coolant label is shown.
    { const g6489 = JSON.parse(fs.readFileSync('data/guhring-drill-ipr-v2.json', 'utf8')).tools.find(t => /6489/.test(t.series));
      assert.ok(g6489.conditions.every(c => c.coolant == null));
      const cb = gq('drill', 'carbide', 'p-mild', 0.125); assert.match(cb.text, /6489/); assert.doesNotMatch(`${cb.text} ${cb.note} ${cb.caution ?? ''}`, /through-coolant/i); }
    // Medium-carbon (1045/1050) and D2 are their own materials. D2 never falls back to an H13/P20-only row.
    { const { matchMat, matBad, matPref, carbonBand, GRADE_ALIASES } = await import('./calc.js');
      const { matTier } = await import('./fallback.js');
      const med = g('p-med'), d2a = g('d2-ann'), d2h = g('d2-hard');
      assert.ok(med && d2a && d2h);
      assert.equal(d2a.iso, 'P'); assert.equal(d2h.iso, 'H');
      const hertelMed = { label: 'Steel: AISI 1030-1055 Rc 32, 102,000 psi, 275-325 BHN · Slot Milling', iso: 'P', sourceGroup: 'Steel: AISI 1030-1055 Rc 32, 102,000 psi, 275-325 BHN', source: { manufacturer: 'Hertel' } };
      const osgMed = { label: 'General Drilling Operations · Steels 1035, 1045', iso: 'P', sourceGroup: 'Steels 1035, 1045', source: { manufacturer: 'OSG' } };
      const low = { label: 'Steel: Soft Carbon Steel, 1029, Also Leaded · Slot Milling', iso: 'P', sourceGroup: 'Steel: Soft Carbon Steel, 1029, Also Leaded', materials: ['p-mild'], source: { manufacturer: 'Hertel' } };
      const hertelD2 = { label: 'Tool Steels: D2-D7 Annealed, 200-250 BHN · Slot Milling', iso: 'P', sourceGroup: 'Tool Steels: D2-D7 Annealed, 200-250 BHN', source: { manufacturer: 'Hertel' } };
      const h13Only = { label: 'Tool Steels: H13 annealed, 175-225 BHN', iso: 'P', sourceGroup: 'Tool Steels: H13 annealed, 175-225 BHN', source: { manufacturer: 'Hertel' } };
      const p20Only = { label: 'Tool Steel (A2, H13, L6, P20, S7) 21 - 36 HRC - Rgh', iso: 'P', sourceGroup: 'Tool Steel (A2, H13, L6, P20, S7) 21 - 36 HRC', source: { manufacturer: 'Helical' } };
      assert.equal(matchMat(med, hertelMed), 'named'); assert.equal(matchMat(med, osgMed), 'named');
      assert.equal(carbonBand(hertelMed.label), 'med'); assert.ok(matTier(med, hertelMed) != null && matTier(med, hertelMed) < 2);
      assert.equal(matTier(med, low), null); assert.ok(!matchMat(med, low) || matTier(g('p-mild'), hertelMed) == null);
      assert.equal(matchMat(d2a, hertelD2), 'named'); assert.ok(matTier(d2a, hertelD2) != null);
      assert.ok(matBad(d2a, h13Only) || matchMat(d2a, h13Only) !== 'named'); assert.equal(matTier(d2a, h13Only), null);
      assert.ok(matBad(d2a, p20Only) || matchMat(d2a, p20Only) !== 'named'); assert.equal(matTier(d2a, p20Only), null);
      const q1045h = gq('mill', 'hss', 'p-med', 0.5), q1045c = gq('mill', 'carbide', 'p-med', 0.5);
      const qD2h = gq('mill', 'hss', 'd2-ann', 0.5), qD2c = gq('mill', 'carbide', 'd2-ann', 0.5);
      for (const [n, q] of [['1045 HSS', q1045h], ['1045 carbide', q1045c], ['D2 HSS', qD2h], ['D2 carbide', qD2c]]) {
        assert.ok(q && q.sfm > 0 && q.fpt > 0, n + ' missing'); assert.match(q.text, / p\. \d+/, n + ' ' + q.text); assert.doesNotMatch(q.text, /Group number/, n + ' used ISO-group fallback: ' + q.text);
      }
      assert.match(q1045h.text, /1030|1035|1040|1045|1050|1055|medium[- ]carbon/i, '1045 HSS not a medium-carbon row: ' + q1045h.text);
      assert.match(qD2h.text, /D2|1\.2379|SKD ?11|high[- ]chrom/i, 'D2 HSS not a D2 row: ' + qD2h.text);
      assert.match(qD2c.text, /D2|1\.2379|SKD ?11|high[- ]chrom/i, 'D2 carbide not a D2 row: ' + qD2c.text);
      const qD2hard = gq('mill', 'hss', 'd2-hard', 0.5);
      assert.match(qD2hard.warn, /No maker prints HSS above ~40 HRC/);
      // No D2 row: labeled ISO-group fallback, not an H13/P20 material cell.
      { const isoCell = { mode: 'mill', kind: 'End mill', sub: 'hss', coat: 'uncoated', iso: 'P', dia: 0.5, sfm: 80, feed: 0.002, feedKind: 'fz', brand: 'X', series: 'Y', page: '9', row: 'Steel' };
        const h13Cell = { ...isoCell, mat: 'h13-ann', sfm: 50, brand: 'H13Maker', series: 'H13Only', page: '3', row: 'H13 annealed', tier: 0 };
        const q = genericQuote({ baseline: { cells: [isoCell, h13Cell] }, mode: 'mill', kind: 'End mill', sub: 'hss', coat: 'uncoated', d: 0.5, z: 4, iso: 'P', mat: d2a });
        assert.ok(q && q.group, 'D2 with no D2 row should use the ISO-group fallback');
        assert.match(q.text, /Group number \(ISO P\)/);
        assert.doesNotMatch(q.text, /H13Maker|H13Only/); }
      // D2 cobalt end mill: Hertel's plain-HSS D2 row (35 SFM printed, +25% for cobalt = 44), labeled, never the ISO-P low-alloy / 41xx roughing row (115-128 SFM).
      for (const coat of ['uncoated', 'altin']) for (const d of [0.125, 0.5, 1]) { const q = gq('mill', 'cobalt', 'd2-ann', d, { coat });
        assert.ok(q && !q.group, 'D2 cobalt group fallback ' + d); assert.match(q.text, /D2/); assert.match(q.text, /plain HSS row for it used/); assert.equal(Math.round(q.sfm), 44); /* Hertel +25% for cobalt, coated too (ME, Dec 1) */ assert.doesNotMatch(q.text, /41xx|WMG P2/); }
      // D2 tap: the maker's die-steel line (nearest printed class, labeled), not the 1035/1045 row.
      for (const coat of ['uncoated', 'altin']) { const q = gq('tap', 'hss', 'd2-ann', 0.25, { coat, pitch: 0.05 });
        assert.match(q.text, /Die Steel/); assert.match(q.text, /Nearest printed class \(tool steel row\)/); assert.doesNotMatch(q.text, /1035|1045|Group number/); }
      // Near rows never take H13/P20/mold lines.
      const near = { label: 'Tool steel (H13, P20) · Slot', iso: 'P', sourceGroup: 'Tool steel (H13, P20)' }; assert.equal(matTier(d2a, near), null);
      assert.equal(matTier(d2a, { label: 'Die Steel', iso: 'P', sourceGroup: 'Die Steel' }), 6);
      // Cobalt with no cobalt row for the material: the plain-HSS row printed for it (never faster), not a whole-ISO-group cobalt row from another material.
      // Hertel p.1: 1030-1055 60-70 SFM .002-.0025; Gray As Cast 55-60 .002-.003; Inconel X, 718 7-8 .002-.003. Before: Dormer WMG P2.1 (<0.25%C), K2.3 (malleable), S1.2 (titanium).
      for (const [id, sfm, fz, rx] of [['p-med', 60, 0.00225, /1030-1055/], ['gray-iron', 55, 0.0025, /Gray, As Cast/], ['in718', 7, 0.0025, /Inconel X, 718/]])
        for (const coat of ['uncoated', 'altin']) for (const d of [0.25, 0.5, 1]) { const q = gq('mill', 'cobalt', id, d, { coat }), n = `${id} cobalt ${coat} ${d}`;
          assert.ok(q && !q.group, n); assert.match(q.text, /No cobalt row printed for this material; plain HSS row for it used/, n); assert.match(q.text, rx, n + ': ' + q.text);
          assert.equal(Math.round(q.sfm), Math.round(sfm * 1.25), n); assert.equal(+q.fpt.toFixed(5), fz, n); assert.doesNotMatch(q.text, /WMG|Titanium|GYG69/, n);
          // Hertel p.1 prints "Uncoated Cobalt End Mills: Increase speed by 25%": speed only, labeled DERIVED. AlTiN cobalt gets the same number, no extra coating bump (ME, Dec 1).
          assert.match(q.sfmAdj, /^Hertel \+25% for cobalt \(p\. 1: "Uncoated Cobalt End Mills: Increase speed by 25%"\)/, n); assert.match(q.text, /DERIVED speed: Hertel \+25% for cobalt/, n);
          if (coat === 'uncoated') assert.doesNotMatch(q.sfmAdj, /coating bump/, n); else assert.match(q.sfmAdj, /\(no extra coating bump\)$/, n); }
      { const h = gq('mill', 'hss', 'in718', 0.5); assert.equal(Math.round(h.sfm), 7); assert.equal(h.sfmAdj, ''); } // the Hertel Inconel HSS row itself is unchanged
      // Small-tool note (ME, Dec 1): Hertel prints one chip load for every size. On 1/8 in and under keep the printed number, flag it, give ME's half as shop advice.
      { const s = gq('mill', 'hss', 'ti64', 0.125);
        assert.equal(s.brand, 'Hertel'); assert.equal(+s.fpt.toFixed(5), 0.0045); assert.equal(Math.round(s.sfm), 55);
        assert.equal(s.smallNote, 'Maker prints one chip load for all sizes — heavy for small tools.');
        assert.equal(s.shopHalf, 'Shop advice (ME): start about half — .00225 in/tooth. Not a catalog number.');
        assert.ok(gq('mill', 'hss', 'ti64', 0.0625).smallNote);
        const big = gq('mill', 'hss', 'ti64', 0.1875); assert.equal(big.smallNote, ''); assert.equal(big.shopHalf, '');
        assert.equal(gq('mill', 'hss', 'in718', 0.5).smallNote, '');
        for (const id of ['ti64', 'p-mild', 'al6061', 'ss304']) assert.equal(gq('mill', 'carbide', id, 0.125).smallNote, '', id); // carbide rows print per size
        assert.equal(gq('drill', 'hss', 'ti64', 0.125).smallNote ?? '', '');
        assert.match(fs.readFileSync('app.js', 'utf8'), /gq\?\.smallNote\) w \+= `<div class="out" id="smallNote"><span class="amb">\$\{esc\(gq\.smallNote\)\}<\/span><br><span class="mut">\$\{esc\(gq\.shopHalf\)\}/); }
      assert.match(fs.readFileSync("app.js", "utf8"), /gq\?\.sfmAdj \? `<span class="r3w">ESTIMATE · DERIVED: \$\{esc\(gq\.sfmAdj\)\}/);
      // HSS never takes a (faster) cobalt row unless the material asks (sibFirst, D2 only): ductile HSS stays on its ISO-K HSS rows.
      { const q = gq('mill', 'hss', 'ductile-iron', 0.5); assert.doesNotMatch(q.text, /HSS-Co \(cobalt\) row for it used/); assert.ok(q.sfm <= 120); }
    }
    // Ductile iron: Guhring prints it as "Spheroidal graphite iron" — that row names ductile (was the ISO-K "Cast iron" row).
    { const { matchMat } = await import('./calc.js'); assert.equal(matchMat(g('ductile-iron'), { label: 'Spheroidal graphite iron and malleable cast iron (HRC < 23, BHN < 242)', iso: 'K' }), 'named');
      assert.notEqual(matchMat(g('gray-iron'), { label: 'Spheroidal graphite iron and malleable cast iron (HRC < 23, BHN < 242)', iso: 'K' }), 'named');
      for (const sub of ['hss', 'cobalt', 'carbide']) for (const d of [0.125, 0.25, 0.5]) { const q = gq('drill', sub, 'ductile-iron', d), n = `ductile ${sub} ${d}`; assert.ok(q && !q.group, n + ': ' + q.text); }
      { const q = gq('drill', 'hss', 'ductile-iron', 0.125); assert.equal(Math.round(q.sfm), 65); assert.equal(q.fpt, 0.004); assert.match(q.text, /Spheroidal graphite/); } // Guhring 235: 65 SFM, 1/8 .0040
      { const q = gq('drill', 'carbide', 'ductile-iron', 0.25); assert.equal(Math.round(q.sfm), 260); assert.equal(q.fpt, 0.008); assert.match(q.text, /6068/); } // Guhring 6068: 260 SFM (<354 BHN), 1/4 .0080
      { const q = gq('drill', 'carbide', 'ductile-iron', 0.25, { coat: 'altin' }); assert.equal(Math.round(q.sfm), 425); assert.equal(q.fpt, 0.01); assert.match(q.text, /5499/); } // Guhring 5499: 425, 1/4 .0100 (<354 BHN)
    }
    // Brass C360: every no-brand card is a brass / free-cutting copper row from the maker's own chart, never aluminum, magnesium or the ISO-N group.
    { const { matTier } = await import('./fallback.js'); const br = g('brass-c360');
      for (const [mode, subs, ds] of [['mill', ['hss', 'cobalt', 'carbide'], [0.125, 0.25, 0.5, 1]], ['drill', ['hss', 'cobalt', 'carbide'], [0.125, 0.25, 0.5, 0.75]], ['tap', ['hss'], [0.25]]])
        for (const sub of subs) for (const coat of ['uncoated', 'altin']) for (const d of ds) { const q = gq(mode, sub, 'brass-c360', d, { coat, pitch: 0.05 }), n = `${mode} ${sub} ${coat} ${d}`;
          assert.ok(q && q.sfm > 0, n); assert.doesNotMatch(q.text, /Group number/, n + ': ' + q.text);
          assert.match(q.text, /row “[^”]*(brass|free-cutting copper)/i, n + ': ' + q.text); assert.doesNotMatch(q.text, /row “[^”]*(Magnesium|Cast Alum|Al cast|Al wrought|Wrought, Solution)/i, n + ': ' + q.text); }
      // Printed values, hand-checked: Hertel brass slot 165-185 SFM .004-.005; Guhring 235 brass short-chipping 145 SFM, 1/4 in .0050; Guhring 5768 445 SFM .0070 at 6 mm; Kodiak M42 brass 131 SFM, 1/4 in .0043-.0068.
      { const q = gq('mill', 'hss', 'brass-c360', 0.5); assert.equal(Math.round(q.sfm), 165); assert.equal(+q.fpt.toFixed(4), 0.0045); assert.match(q.text, /Hertel/); }
      { const q = gq('drill', 'hss', 'brass-c360', 0.25); assert.equal(Math.round(q.sfm), 145); assert.equal(q.fpt, 0.005); assert.match(q.text, /Guhring Series 235/); }
      { const q = gq('drill', 'carbide', 'brass-c360', 0.25); assert.equal(Math.round(q.sfm), 445); assert.equal(q.fpt, 0.007); assert.match(q.text, /5768/); }
      { const q = gq('drill', 'cobalt', 'brass-c360', 0.25); assert.equal(Math.round(q.sfm), 131); assert.equal(+q.fpt.toFixed(5), 0.00555); assert.match(q.text, /Kodiak/); }
      // Alloyed / hard / long-chip brass sits behind short-chip and free-cutting brass; bronze/copper-only rows are near rows only.
      const sc = { label: 'Brass, short-chipping', iso: 'N', sourceGroup: 'Brass, short-chipping' }, al = { label: 'Copper: Brass Alloyed Cu+Al+Fe, Long Chipping', iso: 'N', sourceGroup: 'Copper: Brass Alloyed Cu+Al+Fe, Long Chipping' };
      assert.ok(matTier(br, sc) < matTier(br, al)); assert.equal(matTier(br, { label: 'Bronze, short-chipping', iso: 'N', sourceGroup: 'Bronze, short-chipping' }), 6);
      assert.equal(matTier(br, { label: 'Magnesium alloys', iso: 'N', sourceGroup: 'Magnesium alloys' }), null);
    }
    let n = 0;
    for (const m of mats) for (const [mode, subs, ds] of [['mill', ['hss', 'cobalt', 'carbide'], [0.125, 0.5, 1]], ['drill', ['hss', 'cobalt', 'carbide'], [0.125, 0.5]], ['turn', ['carbide'], [1, 3]], ['tap', ['hss'], [0.25]]])
      for (const sub of subs) for (const d of ds) for (const coat of ['uncoated', 'altin']) {
        const q = gq(mode, sub, m.id, d, { coat, pitch: mode === 'tap' ? 0.05 : undefined }); n++;
        assert.ok(q && q.sfm > 0 && q.rpm > 0 && q.ipm > 0, `no generic number: ${mode} ${sub} ${coat} ${m.id} ${d}`);
        assert.match(q.text, / p\. \d+/, `generic without a page: ${mode} ${sub} ${m.id} ${d}: ${q.text}`);
        if (q.caution && !/No maker prints a tap speed for D2|No maker prints an HSS end-mill row for ductile|OSG prints \S+ SFM for ~35 HRC/.test(q.caution)) assert.equal(coat, 'uncoated');
      }
    console.log('generic by material pass', n, { ht: ht.sfm, mild: mild.sfm, inconelHSS: inc.sfm, turn304: [t304.sfm, t304.fpt], tap: [tap.sfm, tap.rpm.toFixed(0)] }); }
  const gTools = gdoc.tools.map((t, i) => ({ key: 'guhring-drill-ipr-v2.json#' + i, brand: t.brand, series: t.series, mode: t.mode }));
  const part = matchPart('205-18,260', gTools);
  assert.equal(part.brand, 'Guhring');
  assert.equal(part.series, 'Series 205 / 206');
  assert.equal(matchPart('9999-1', gTools), null);
  assert.equal(part.mode, 'drill');
  const appSrc = fs.readFileSync('app.js', 'utf8');
  assert.match(appSrc, /Not found - using generic numbers/);
  assert.match(appSrc, /matchPart\(\$\('pn'\)\.value, SUM\)/);
  const mats = ['p-mild', 'ss304', 'gray-iron', 'al6061', 'ti64', 'h13-hard'].map(id => IDX.materials.find(m => m.id === id));
  const metalTools = pool.filter(t => t.sub === 'hss' || t.sub === 'cobalt' || t.sub === 'carbide');
  const before = { cross: 0, ok: 0 }, after = { cross: 0, ok: 0 };
  const cross = (tool, res) => !!(res && res.step >= 3 && res.sub && res.sub !== 'unspecified' && tool.sub !== res.sub);
  for (const tool of metalTools) for (const mat of mats) {
    const q = { tool, mat, iso: mat.iso, mode: tool.mode, d: 0.5, pool, baseline: base };
    const old = resolveFeed({ ...q, strictMetal: false });
    if (cross(tool, old)) before.cross++; else before.ok++;
    const now = resolveFeed(q);
    if (cross(tool, now)) after.cross++; else after.ok++;
    assert.equal(cross(tool, now), false, tool.series + ' ' + mat.id + ' ' + now?.sub);
  }
  console.log('metal borrow sweep', { tools: metalTools.length, before, after });
  const listed = [{ key: 'a', brand: 'Guhring', series: 'Series 205 / 206', mode: 'drill' }, { key: 'b', brand: 'Guhring', series: 'Series 6065', mode: 'drill' }];
  assert.equal(matchPart('205-18,260', listed).key, 'a');
  assert.equal(matchPart('6065', listed).series, 'Series 6065');
  assert.equal(matchPart('nope', listed), null);
  console.log('part number and metal-borrow tests pass'); }
{ // OSG drill rows re-paired to their printed columns (stage 2). Rows still under review give no numbers anywhere, and the card says Check catalog.
  const C = await import('./calc.js'), F = await import('./fallback.js');
  const doc = J('./data/osg-drill-catalog-v2.json'), onPage = p => doc.tools.find(t => t.conditions.some(c => new RegExp('page=' + p + '$').test(c.source.url)));
  const row = (p, re) => onPage(p).conditions.filter(c => re.test(c.label)), first = c => c.source.notes.match(/: ([^;|]+)/)[1].trim();
  // p.314 (ADO-MICRO): each material now holds its own printed column (it used to hold the next column's numbers)
  const s3 = row(314, /300 Series Austenitic/)[0], al = row(314, /Aluminum Alloy 5025/)[0], a41 = row(314, /Alloy Steels 4140/)[0];
  assert.equal(first(s3), '0.7mm: 13,600 0.0003-0.0008'); assert.deepEqual([s3.sfm.min, s3.sfm.max], [65, 195]); assert.deepEqual(s3.feed.byDiameter['0.0394'], { min: 0.0004, max: 0.0012 });
  assert.equal(first(al), '0.7mm: 18,200 0.0003-0.0008'); assert.equal(first(a41), '0.7mm: 18,200 0.0006-0.0011');
  assert.ok(!s3.review && !al.review && !a41.review);
  // p.354 (EX-SPOT) and p.342 (VPH): stainless rows used to carry Cast Iron numbers (about 3x too fast); now the printed stainless column
  const sp = row(354, /Stainless Steels 300SS/)[0]; assert.deepEqual([sp.sfm.min, sp.sfm.max], [25, 40]); assert.equal(first(sp), '3mm: 1,060 0.001-0.003');
  const vph = row(342, /400SS, 17-4PH/)[0]; assert.deepEqual([vph.sfm.min, vph.sfm.max], [40, 60]); assert.equal(vph.feed.byDiameter['0.25'].max, 0.006);
  const ci317 = row(317, /· Cast Iron$/)[0]; assert.deepEqual([ci317.sfm.min, ci317.sfm.max], [200, 400]); assert.equal(first(ci317), '3mm: 10,650 0.002-0.004');
  // what is still held back: p.344 D2/H13 (OSG's own RPM column does not match its printed SFM)
  const rv = doc.tools.flatMap(t => t.conditions).filter(c => c.review);
  assert.equal(rv.length, 2); assert.ok(rv.every(c => /^OSG p\.344 /.test(c.review) && /Tool Steels D2, H13/.test(c.label)));
  const vp = onPage(344), held = C.holdReview(vp);
  assert.equal(held.conditions.length, vp.conditions.length); // row positions unchanged
  for (const c of held.conditions.filter(c => c.review)) { assert.equal(c.sfm, undefined); assert.equal(c.feed, undefined); assert.equal(c.printed, undefined); assert.ok(!C.rowUsable(held, c)); }
  const only = { ...vp, conditions: vp.conditions.filter(c => c.review) };
  assert.equal(F.packTool(C.holdReview(only)), null); assert.ok(F.packTool(only)); // no other-maker or baseline borrowing from a held row
  F.resetBaseline(); F.noteBaseline(C.holdReview(only)); assert.equal(F.baselineDoc().cells.length, 0); F.resetBaseline();
  const ent = IDX.files.find(f => f.file === 'osg-drill-catalog-v2.json').tools[doc.tools.indexOf(onPage(314))];
  assert.ok(ent.fullIsos.includes('N') && ent.fullIsos.includes('M')); // ADO-MICRO p.314 prints aluminum and stainless again
  const appSrc = fs.readFileSync('app.js', 'utf8');
  assert.match(appSrc, /withPairs\(holdReview\(t\)\)/); assert.match(appSrc, /Check catalog: \$\{esc\(rv\.join/); assert.match(appSrc, /if \(!c\.review && okC\(c\)/);
  assert.match(appSrc, /let best = null, gap = 0\.02/); // nearest printed size: 1 mm reads the 1 mm row, not the 0.7 mm row 0.012 in away
  console.log('OSG drill re-pair tests pass', rv.length); }
{ const { execFileSync } = await import('node:child_process');
  const files = execFileSync('git', ['ls-files', '-z', '--', '*.js', '*.json', '*.html'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const marks = ['<'.repeat(7), '>'.repeat(7)];
  const bad = files.filter(f => { const s = fs.readFileSync(f, 'utf8'); return marks.some(m => s.includes(m)); });
  assert.deepEqual(bad, []);
  console.log('conflict marker tests pass'); }
{ // Tab change resets the tool type, tool/grade, flutes and the last tab's SFM/feed (ME test, Dec 1: Turn->Mill put 394 SFM/.0158 on an end mill; Bore->Mill left 1 flute and "Criterion MBS").
  const src = fs.readFileSync('app.js', 'utf8'), sm = src.slice(src.indexOf('function setMode('), src.indexOf('const toolOk ='));
  assert.match(sm, /if \(m === 'bore'\) \$\('z'\)\.value = 1; else if \(m === 'mill'\) \$\('z'\)\.value = 4;/);
  assert.match(sm, /\$\('kind'\)\.length = 0; \$\('grade'\)\.length = 0; \$\('tn'\)\.textContent = ''; setIn\('sfm', ''\); setIn\('fpt', ''\); defs = \{\}; GENQ = null; SP = null; FD = null;/);
  assert.ok(sm.indexOf("$('kind').length = 0") < sm.indexOf('return fillBrand()'));
  console.log('tab reset tests pass'); }
{ // Diameter updates live while typing (ME test, Dec 1): an input handler like Flutes and Max RPM; leaving the box still re-ranks tools.
  const src = fs.readFileSync('app.js', 'utf8');
  assert.match(src, /\$\('d'\)\.oninput = \(\) => \{ if \(!\(inV\('d'\) > 0\)\) \{[^]*?return; \} TUSER_D = true; if \(mode === 'mill'\) showEng\(\); if \(isGen\(\)\) return fillGeneric\(\); run\(\); \};/);
  assert.match(src, /\$\('d'\)\.onchange = \(\) =>/);
  console.log('live diameter tests pass'); }
{ // Bore has no generic baseline, so it offers no Generic / Unknown brand (ME test, Dec 1)
  const src = fs.readFileSync('app.js', 'utf8');
  assert.match(src, /if \(mode !== 'bore'\) \$\('brand'\)\.add\(new Option\('Generic \/ Unknown', GENERIC\)\)/);
  console.log('bore no-generic tests pass'); }
{ // Generic end mill + Cut = Slot (ME test, Dec 1): WOC 100% (no chip thinning, power recomputed); Side/HEM on a slot row says so.
  const src = fs.readFileSync('app.js', 'utf8');
  assert.match(src, /if \(slot && ENG\.ae !== 'yours' && !ENG\.slotAe\) \{ frac\.ae = 1; ENG\.ae = 'default'; ENG\.slotAe = true; showEng\(\); \}/);
  assert.match(src, /else if \(!slot && ENG\.slotAe\) \{ if \(ENG\.ae !== 'yours'\) \{ frac\.ae = 0\.25;/);
  assert.match(src, /The row used is printed for slotting/);
  console.log('generic slot tests pass'); }
{ // Uncoated cobalt drill never takes a coated speed (ME test, Dec 1): 304 had only TiN/AM200 T-A spade-insert cobalt rows (75 SFM); now Guhring 390/501 uncoated HSS p.1 (30 SFM), labeled.
  const { genericQuote } = await import('./fallback.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8')), mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, g = id => mats.find(m => m.id === id);
  const q = genericQuote({ baseline: base, mode: 'drill', kind: 'Drill', sub: 'cobalt', coat: 'uncoated', d: 0.5, z: 2, iso: 'M', mat: g('ss304') });
  assert.ok(q && !q.group); assert.equal(q.sfm, 30); assert.equal(q.fpt, 0.0065); assert.match(q.text, /Guhring/); assert.match(q.text, /No uncoated cobalt row printed for this material \(only coated ones\); uncoated HSS row for it used/);
  assert.ok(!q.caution || !/Coated-tool number/.test(q.caution));
  for (const m of mats) for (const mode of ['drill', 'mill']) for (const d of [0.125, 0.25, 0.5, 1]) { const x = genericQuote({ baseline: base, mode, kind: mode === 'drill' ? 'Drill' : 'End mill', sub: 'cobalt', coat: 'uncoated', d, z: mode === 'drill' ? 2 : 4, iso: m.iso, mat: m, ae: d / 4, ap: d });
    if (x && x.caution) assert.doesNotMatch(x.caution, /Coated-tool number/, `${mode} ${m.id} ${d}`); }
  console.log('uncoated cobalt drill tests pass'); }
{ // Hardened D2 taps: no 58+ HRC tap row is printed (ME, Dec 1). Keep the nearest printed row, say so plainly.
  const { genericQuote } = await import('./fallback.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8')), mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, d2h = mats.find(m => m.id === 'd2-hard');
  const q = genericQuote({ baseline: base, mode: 'tap', kind: 'Tap', sub: 'hss', coat: 'uncoated', d: 0.25, z: 2, iso: d2h.iso, mat: d2h, pitch: 0.05 });
  assert.equal(q.sfm, 8); assert.match(q.text, /Hardened Steel 35-45 HRC/); assert.match(q.text, /OSG List 13014/); assert.match(q.caution, /No maker prints a tap speed for D2 at 50–62 HRC \(nothing at 58\+ HRC\)/);
  const src = fs.readFileSync('app.js', 'utf8');
  assert.match(src, /No maker prints a tap speed for D2 at 50–62 HRC/);
  console.log('hardened D2 tap note tests pass'); }
{ // ~35 HRC printed tap columns (ME, Dec 1): printed ~35 HRC speed serves only ~35 HRC material; generic hardened-steel cards (40+ HRC too) keep the slower 35-45 HRC row and say what OSG prints for ~35 HRC.
  const { genericQuote } = await import('./fallback.js'), { matBad, hardnessBand } = await import('./calc.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8')), mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, g = id => mats.find(m => m.id === id);
  const tap = JSON.parse(fs.readFileSync('data/osg-tap.json', 'utf8')).tools;
  const t13014 = tap.find(t => t.series === 'List 13014'), c35 = t13014.conditions.find(c => c.label === 'Hardened Steel ~35 HRC'), c3545 = t13014.conditions.find(c => c.label === 'Hardened Steel 35-45 HRC');
  assert.deepEqual([c35.sfm.min, c35.sfm.max, c35.source.page], [15, 35, '515']); assert.deepEqual([c3545.sfm.min, c3545.sfm.max], [8, 15]);
  // ~35 HRC gets the printed ~35 column: its band is the 35 HRC point; ~35 HRC material takes it, 40 HRC and up does not.
  assert.deepEqual(hardnessBand(c35.label).map(Math.round), [327, 327]);
  assert.equal(matBad({ id: 'x35', iso: 'H', hb: [320, 335] }, c35), false);
  assert.equal(matBad({ id: 'x40', iso: 'H', hb: [371, 420] }, c35), true); assert.equal(matBad(g('h13-hard'), c35), true); assert.equal(matBad(g('d2-hard'), c35), true);
  // Pinned: no ISO-group or material baseline cell is ever a ~35 row, so 40+ HRC cards keep the 35-45 HRC row (8 SFM on 13014).
  assert.ok(!base.cells.some(c => /~\s*\d+\s*HRC/.test(c.row || '')));
  for (const id of ['d2-hard', 'h13-hard']) { const q = genericQuote({ baseline: base, mode: 'tap', kind: 'Tap', sub: 'hss', coat: 'uncoated', d: 0.25, z: 2, iso: 'H', mat: g(id), pitch: 0.05 });
    assert.equal(q.sfm, 8, id); assert.match(q.text, /Hardened Steel 35-45 HRC/); assert.match(q.caution, /OSG prints 15–35 SFM for ~35 HRC \(p\. 515\)/); assert.match(q.caution, /35–45 HRC/); }
  const qg = genericQuote({ baseline: base, mode: 'tap', kind: 'Tap', sub: 'hss', coat: 'uncoated', d: 0.25, z: 2, iso: 'H', pitch: 0.05 });
  assert.equal(qg.sfm, 8); assert.match(qg.caution, /OSG prints 15–35 SFM for ~35 HRC/);
  // data: the ~35 column is stored for every tool that prints one (24 lists beyond the 16xxx forming taps + the 8 forming lists)
  assert.equal(tap.filter(t => t.conditions.some(c => c.label === 'Hardened Steel ~35 HRC')).length, 32);
  console.log('~35 HRC tap column tests pass'); }
{ // Ductile HSS end mills: no maker prints a ductile-specific HSS row (ME, Dec 1). Keep the ISO K group number, say so plainly, never invent.
  const { genericQuote } = await import('./fallback.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8')), mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, du = mats.find(m => m.id === 'ductile-iron');
  const q = genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'hss', coat: 'uncoated', d: 0.5, z: 4, iso: du.iso, mat: du, ae: 0.125, ap: 0.5 });
  assert.ok(q.group); assert.match(q.text, /Group number \(ISO K\)/); assert.match(q.caution, /No maker prints an HSS end-mill row for ductile iron/);
  assert.ok(q.sfm > 0 && q.fpt > 0); // still a printed group number, never a blank card
  const src = fs.readFileSync('app.js', 'utf8');
  assert.match(src, /No maker prints an HSS end-mill row for ductile iron/);
  console.log('ductile HSS end mill note tests pass', q.sfm, q.brand, q.series); }
{ // Dormer WMG p.7 text is for the known-tool path only; generic cells are not built from those rows. Suspect matches follow Dormer's p.7 table (ME, Dec 1).
  const { matTier } = await import('./fallback.js');
  const { matchMat } = await import('./calc.js');
  const mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, g = id => mats.find(m => m.id === id);
  const doc = JSON.parse(fs.readFileSync('data/dormer-pramet-mill-endmills.json', 'utf8'));
  const t = doc.tools.find(x => /S121/.test(x.series));
  const best = (id) => t.conditions.filter(c => matTier(g(id), c) != null).sort((a, b) => matTier(g(id), a) - matTier(g(id), b))[0];
  assert.equal(best('ss304')?.subgroup, 'M3.1'); assert.equal(best('ss316')?.subgroup, 'M3.1'); assert.equal(best('ss303')?.subgroup, 'M3.1');
  assert.equal(best('p-mild')?.subgroup, 'P2.1'); assert.equal(best('p-med')?.subgroup, 'P2.2');
  assert.equal(best('gray-iron')?.subgroup, 'K1.2'); assert.equal(best('al6061')?.subgroup, 'N1.2');
  assert.equal(best('d2-ann')?.subgroup, 'P4.1'); assert.equal(matTier(g('d2-ann'), best('d2-ann')), 6);
  assert.ok(!best('ss17-4ph')); // S121 has no M4.2 row; do not fall to martensitic M2.1
  const t2 = doc.tools.find(x => x.series === 'Dormer S116');
  const c42 = t2.conditions.find(c => c.subgroup === 'M4.2');
  assert.equal(matTier(g('ss17-4ph'), c42), 0); assert.equal(matchMat(g('ss17-4ph'), c42), 'named');
  assert.match(fs.readFileSync('fallback.js', 'utf8'), /dormerWmg \? \[\]/);
  console.log('Dormer p.7 known-path match tests pass'); }
{ // YG-1 E2F64 p.5 has no 1/8 in column (ME, Dec 1): diameters are 3/4, 1, 1-1/4, 1-1/2, 2. Difficult 304/316 slotting Fz 0.0025 is the 3/4 in column; product table p.4 also starts at 3/4. Generic 1/8 in uncoated cobalt must not use that load.
  const { genericQuote } = await import('./fallback.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8')), mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, g = id => mats.find(m => m.id === id);
  for (const id of ['ss304', 'ss316']) {
    const q = genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'cobalt', coat: 'uncoated', d: 0.125, z: 4, iso: 'M', mat: g(id) });
    assert.ok(q && q.fpt > 0, id);
    assert.ok(q.fpt < 0.0025 - 1e-9, id + ' still has the 3/4 in E2F64 slotting load ' + q.fpt + ' ' + q.series);
    assert.doesNotMatch(q.series || '', /E2F64/);
    assert.ok(!q.smallNote && !q.shopHalf); // replacement is a per-size 1/8 in column, not a one-load-for-all heavy number
  }
  const at34 = genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'cobalt', coat: 'uncoated', d: 0.75, z: 4, iso: 'M', mat: g('ss304') });
  assert.equal(at34.series, 'Sine-Power E2F64 (4-flute)'); assert.equal(at34.sfm, 64); assert.equal(at34.fpt, 0.0025);
  console.log('YG-1 E2F64 1/8 in size-column tests pass', genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'cobalt', coat: 'uncoated', d: 0.125, z: 4, iso: 'M', mat: g('ss304') }).series); }

{ // Harvey slitting saws (SF_SNA0000 p.1, SF_SFR p.1) print 1–4 in diameters and a constant IPT, but they are slitting saws, not end mills (ME, Dec 1). Generic end-mill cards must not use them.
  const { genericQuote } = await import('./fallback.js');
  const { kindOf } = await import('./calc.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8')), mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, g = id => mats.find(m => m.id === id);
  assert.equal(kindOf({ type: 'Slitting Saws - For Non-Ferrous Materials', series: 'SNAxxxx' }), 'Slitting saw');
  assert.equal(kindOf({ type: 'Slitting Saws - Full Radius', series: 'SFRxxxx' }), 'Slitting saw');
  assert.ok(!base.cells.some(c => /slitting.?saw/i.test(`${c.series} ${c.type || ''} ${c.brand}`)));
  for (const [id, d] of [['plastic', 2], ['ss17-4ph', 2], ['plastic', 1], ['ss17-4ph', 1]]) {
    const q = genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'uncoated', d, z: 4, iso: g(id).iso, mat: g(id) });
    assert.ok(q && q.sfm > 0, id + ' ' + d);
    assert.doesNotMatch(`${q.brand} ${q.series}`, /Harvey Tool SN[A-G]|Harvey Tool SF[R]|SAKxxxx|SAHxxxx/i, id + ' ' + d + ' still on a slitting-saw series: ' + q.series);
  }
  const hss = genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'hss', coat: 'uncoated', d: 1, z: 4, iso: g('al6061').iso, mat: g('al6061') });
  assert.match(hss.text, /Nearest printed size 1\/2"/);
  const brass = genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'cobalt', coat: 'uncoated', d: 1, z: 4, iso: g('brass-c360').iso, mat: g('brass-c360') });
  assert.equal(brass.sfm, 80); assert.equal(brass.fpt, 0.0056); assert.match(brass.series, /HSS-CO End Mills 2 Flute Standard/); assert.match(brass.text, /Mild Steels Brass Bronze/);
  console.log('Harvey slitting-saw exclusion and nearest-size note tests pass', genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'uncoated', d: 2, z: 4, iso: g('plastic').iso, mat: g('plastic') }).series); }
{ // Ball nose (Nathaniel, Dec 8: "Make the app better. Do what needs to be done."). Deff = 2·√(ap·(D−ap)) for ap < D/2, D at ap ≥ D/2. RPM holds SFM at Deff.
  const { ballEffDia, scallopHeight, compute, isBallNose } = await import('./calc.js');
  const { ballQuote } = await import('./fallback.js');
  assert.ok(Math.abs(ballEffDia(0.5, 0.05) - 0.3) < 1e-9); assert.equal(ballEffDia(0.5, 0.25), 0.5); assert.equal(ballEffDia(0.5, 0.5), 0.5);
  assert.ok(Math.abs(scallopHeight(0.5, 0.05) - (0.25 - Math.sqrt(0.0625 - 0.000625))) < 1e-12); assert.equal(scallopHeight(0.5, 0.5), 0);
  const a = compute({ sfm: 76, d: 0.5, fpt: 0.002, z: 4, ae: 0.125, ap: 0.05 }), b = compute({ sfm: 76, d: 0.5, fpt: 0.002, z: 4, ae: 0.125, ap: 0.05, rpmD: 0.3 });
  assert.ok(Math.abs(b.rpm / a.rpm - 0.5 / 0.3) < 1e-9); assert.equal(compute({ sfm: 76, d: 0.5, fpt: 0.002, z: 4, ae: 0.125, ap: 0.05, rpmD: 0.3, maxRpm: 800 }).rpm, 800);
  assert.ok(isBallNose({ type: 'End Mills - Ball - Reduced Shank' })); assert.ok(!isBallNose({ type: 'End Mills - Corner Radius' }));
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8')), mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, g = id => mats.find(m => m.id === id);
  // Printed ball-nose row: YG-1 ONLY ONE GYG67 (4-flute ball nose) p.17, stainless profiling 76–114 SFM, low end 76.
  const q = ballQuote({ baseline: base, mode: 'mill', kind: 'Ball nose', sub: 'hss', coat: 'uncoated', d: 0.5, z: 4, iso: 'M', mat: g('ss304') });
  assert.match(q.series, /GYG67 \(4-flute ball nose\)/); assert.equal(q.sfm, 76); assert.ok(!q.ballNote);
  // No printed ball-nose row for HSS in 6061: square end-mill row (Hertel p.1, 250 SFM), labeled DERIVED.
  const f = ballQuote({ baseline: base, mode: 'mill', kind: 'Ball nose', sub: 'hss', coat: 'uncoated', d: 0.5, z: 4, iso: 'N', mat: g('al6061') });
  assert.match(f.ballNote, /DERIVED: no ball-nose row printed/); assert.match(f.series, /Hertel/);
  console.log('ball nose tests pass', q.sfm, f.sfm); }
{ // Hotfix (ME shop test, Dec 8): generic Drill, Tap and Turn went blank ("No baseline is loaded") because ballQuote asked for kind Ball nose in every mode.
  const { ballQuote, genericQuote } = await import('./fallback.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8')), mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, g = id => mats.find(m => m.id === id);
  for (const [mode, kind] of [['drill', 'Drill'], ['tap', 'Tap'], ['turn', 'Insert']]) {
    const args = { baseline: base, mode, kind, sub: mode === 'turn' ? 'carbide' : 'hss', coat: 'uncoated', d: 0.5, z: 2, iso: 'M', mat: g('ss304'), pitch: 0.05 };
    const b = ballQuote(args), q = genericQuote(args);
    assert.ok(b && b.sfm > 0, mode + ' generic via ballQuote has a speed');
    assert.equal(b.sfm, q.sfm); assert.equal(b.fpt, q.fpt); assert.equal(b.series, q.series); assert.ok(!b.ballNote, mode + ' has no ball-nose note');
  }
  // Flat end-mill generic picks never take a ball-nose row either.
  const e = ballQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'uncoated', d: 0.5, z: 4, iso: 'N', mat: g('al6061') });
  assert.ok(!e.ballNote); assert.doesNotMatch(e.series, /S138|S238|ball/i);
  console.log('generic drill/tap/turn hotfix tests pass'); }
{ // Item 2 (ME shop test, Dec 8): Part/Groove generic never reuses the turning chip load; printed parting/grooving rows, low end of printed feed range.
  const { genericQuote } = await import('./fallback.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8')), mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, g = id => mats.find(m => m.id === id);
  const Q = (mid, op) => genericQuote({ baseline: base, mode: 'turn', kind: 'Insert', sub: 'carbide', coat: 'uncoated', d: 4, iso: g(mid).iso, mat: g(mid), op });
  const turn304 = Q('ss304', null), part304 = Q('ss304', 'Part');
  assert.equal(Math.round(turn304.sfm), 262); assert.ok(Math.abs(turn304.fpt - 0.0138) < 1e-4, 'Turn 304 unchanged');
  // Dec 8 parting re-check: Tungaloy DuoForceCut prints 0.01-0.05 mm/rev (p.13 metric; inch edition p.13 prints 0.00039-0.0020 ipr), but it is a Swiss small-part line
  // (p.1 "small parts of 12 mm or smaller", JVPN parting inserts CW 0.5-1 mm, p.10). Generic 304 parting uses Seco's 3 mm cut-off row for SMG M2 (304, p.770): f .0048 ipr, 390 SFM (p.556).
  assert.match(part304.series, /Cut-off TGP45/); assert.match(part304.text, /SMG M2 .* w 3 mm/);
  assert.ok(Math.abs(part304.fpt - 0.0048) < 1e-6, 'Part 304 = Seco printed start feed .0048 ipr, 3 mm insert width');
  assert.equal(Math.round(part304.sfm), 390);
  assert.match(part304.text, /Blade width: this row is printed for a 3 mm insert width/);
  // Dec 8 cleanup: Swiss small-part lines (DuoForceCut, DuoJustCut, TetraForce-Cut, TinyMini-Turn, MiniV-LockGroove ...) and printed insert widths
  // under 2 mm are out of generic Part/Groove. Generic cells use a row with a printed blade width at or nearest 3 mm.
  // 304 groove: Seco Grooving CP500 SMG M2, w 0.079-0.157 in (2.01-3.99 mm), f .0055 ipr, 355 SFM (p.535).
  const gr304 = Q('ss304', 'Groove'); assert.match(gr304.series, /Grooving CP500/); assert.match(gr304.text, /SMG M2 .* w 0\.079-0\.157 in/);
  assert.ok(Math.abs(gr304.fpt - 0.0055) < 1e-6); assert.equal(Math.round(gr304.sfm), 355);
  const sw = /duoforcecut|duojustcut|tetraforce|tinymini|tinyinternal|faceminicut|addinternalcut|miniv-lockgroove/i;
  for (const m of [...mats, { id: null, iso: 'M' }, { id: null, iso: 'P' }]) for (const op of ['Part', 'Groove']) {
    const q = genericQuote({ baseline: base, mode: 'turn', kind: 'Insert', sub: 'carbide', coat: 'uncoated', d: 4, iso: m.iso, mat: m.id ? m : null, op });
    if (!q || q.noBaseline) continue;
    assert.ok(!sw.test(q.series), `Swiss small-part line on generic ${op} ${m.id ?? m.iso}: ${q.series}`);
    assert.ok(!(q.fpt < 0.0005), `.0004-level feed on generic ${op} ${m.id ?? m.iso}`);
  }
  // 316 never uses Sandvik "Austenitic, cast: PH-hardened — CMC 15.22, 330 HB".
  for (const op of ['Part', 'Groove', null]) assert.ok(!/15\.22|PH-hardened/.test(Q('ss316', op).text ?? ''), `316 ${op} uses Sandvik PH-hardened cast row`);
  // Seco SMG codes follow Seco's own p.770 table: M1 = 303, so a Seco SMG M1 row is not a 304/316 row.
  const { matchMat } = await import('./calc.js');
  assert.equal(matchMat(g('ss304'), { label: 'Grooving CP500 · SMG M1 · w 0.079-0.157 in', iso: 'M' }), null);
  assert.equal(matchMat(g('ss303'), { label: 'Grooving CP500 · SMG M1 · w 0.079-0.157 in', iso: 'M' }), 'group');
  // Seco SMG N1 (aluminum Si < 9%, reference 7075-T6) serves the wrought aluminums; N11 (copper) never serves an aluminum; N2 (9-16% Si) is not 6061.
  assert.equal(matchMat(g('al7075'), { label: 'Cut-off HX · SMG N1 · cb -14 · w 3 mm', iso: 'N' }), 'group');
  assert.equal(matchMat(g('al6061'), { label: 'Cut-off HX · SMG N1 · cb -14 · w 3 mm', iso: 'N' }), 'group');
  assert.equal(matchMat(g('al7075'), { label: 'Cut-off HX · SMG N11 · cb -14 · w 3 mm', iso: 'N' }), null);
  assert.equal(matchMat(g('al6061'), { label: 'Cut-off HX · SMG N2 · cb -14 · w 3 mm', iso: 'N' }), null);
  assert.equal(matchMat(g('ss316'), { label: 'Cut-off TGP45 · SMG M3 · w 3 mm', iso: 'M' }), 'group');
  for (const m of mats) for (const op of ['Part', 'Groove']) { const q = Q(m.id, op); if (!q || q.noBaseline) continue; assert.ok(!/turning/i.test(q.series) || /parting|grooving/i.test(q.series), `${op} ${m.id} uses ${q.series}`); }
  // Never a blank card (standing rule, Dec 23): every generic Part/Groove card shows an RPM and an IPM.
  for (const iso of ['P', 'M', 'N']) for (const op of ['Part', 'Groove']) { const q = genericQuote({ baseline: base, mode: 'turn', kind: 'Insert', sub: 'carbide', coat: 'uncoated', d: 4, iso, mat: null, op }); assert.ok(q && !q.noBaseline && q.rpm > 0 && q.ipm > 0, 'blank generic ' + op + ' ISO ' + iso); }
  for (const m of mats.map(m => m.id)) for (const op of ['Part', 'Groove']) { const q = Q(m, op); assert.ok(q && !q.noBaseline && q.rpm > 0 && q.ipm > 0 && q.sfm > 0 && q.fpt > 0, 'blank generic ' + op + ' card for ' + m); }
  // 7075/7050 Groove: no printed external grooving row fits (Sandvik GC1125 p.26 CMC 30.11 is printed "non-aging"); the card uses the material's own
  // printed aluminum cut-off row (Seco Cut-off HX SMG N1 p.559, 3 mm), labeled as a cut-off row used for grooving. Never copper, never face grooving.
  for (const id of ['al7075', 'al7050']) { const q = Q(id, 'Groove'); assert.match(q.text, /SMG N1\b/); assert.match(q.text, /cut-off \(parting\) row, used for grooving/); assert.equal(Math.round(q.sfm), 1100); assert.ok(Math.abs(q.fpt - 0.0065) < 1e-6); }
  assert.match(Q('al6061', 'Groove').text, /CMC 30\.11/);
  // Plastics: Iscar parting speed p.613 (ISCAR 29, IC908/808, 40 m/min low end) with Iscar DGN p.539 f groove, DGN 3102C, 0.10 mm/rev low end, labeled not plastic-specific.
  for (const op of ['Part', 'Groove']) { const q = Q('plastic', op); assert.equal(Math.round(q.sfm), 131); assert.ok(Math.abs(q.fpt - 0.1 / 25.4) < 1e-6); assert.match(q.text, /Iscar Parting cutting speeds p\. 613/); assert.match(q.text, /Iscar DGN inserts p\. 539/); assert.match(q.caution, /printed for all materials/); }
  // ME, Dec 23: the generic OD Groove card never uses face-grooving or internal-grooving rows.
  const fi = /face[\s-]*groov|internal[\s-]*groov|GFQR|MIFR|S-SL5N|tinyinternal|TCF18L/i;
  for (const m of mats) { const q = Q(m.id, 'Groove'); if (!q || q.noBaseline) continue; assert.ok(!fi.test(q.series + ' ' + (q.text ?? '')), `Groove ${m.id} uses face/internal grooving row ${q.series}`); }
  // 7075 / 7050 never use a copper row, and never fall back to the ISO N group cell (Seco N11 copper).
  for (const id of ['al7075', 'al7050']) for (const op of ['Part', 'Groove']) { const q = Q(id, op); assert.ok(q.noBaseline || !/copper|brass|N11|Group number/i.test((q.text ?? '') + ' ' + (q.series ?? '')), `${id} ${op} uses copper/group row`); }
  const p7075 = Q('al7075', 'Part'); assert.match(p7075.text, /SMG N1\b/); assert.ok(Math.abs(p7075.fpt - 0.0065) < 1e-6); assert.equal(Math.round(p7075.sfm), 1100);
  const p6061 = Q('al6061', 'Part'); assert.match(p6061.text, /SMG N1\b/); assert.equal(Math.round(p6061.sfm), 1100);
  console.log('parting/grooving tests pass'); }
{ // Item 3: generic Thread must keep a speed (Turn row) so the TPI/pitch field can set the feed.
  const { ballQuote } = await import('./fallback.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8')), mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials;
  const q = ballQuote({ baseline: base, mode: 'turn', kind: 'Insert', sub: 'hss', coat: 'uncoated', d: 4, iso: 'M', mat: mats.find(m => m.id === 'ss304'), op: null });
  assert.ok(q && q.sfm > 0);
  const src = fs.readFileSync('app.js', 'utf8');
  assert.match(src, /op: mode === 'turn' && \/\^\(Part\|Groove\)\$\/\.test\(\$\('top'\)\.value\)/);
  assert.ok(src.includes("if (TH() && q.text) q.text = q.text.replace(/; chip load: .*?(?=\\. Source)/"), 'generic thread source drops the turning chip load');
  console.log('generic thread tests pass'); }
{ // Item 5 (ME shop test, Dec 8): HSM / Rough rows are flagged amber unless the cut matches (Cut = HEM, or Pass = Rough).
  // Dec 10 (Nathaniel "Do it"): also Helical "- Rgh", Harvey "- Roughing", Niagara "ROUGHING", Seco "… roughing ae/Dc", SGS "HSM 2.5xD", Helical "- HEM".
  const { rowCutTag, genericQuote } = await import('./fallback.js');
  const src = fs.readFileSync('app.js', 'utf8');
  assert.ok(src.includes('const hrTag = rowCutTag(rowTxt);'), 'generic path flags HSM/roughing rows');
  assert.ok(/const hr = rowCutTag\(c\.label\)[^;]*;/.test(src), 'known-tool path flags HSM/roughing rows');
  assert.ok(/import \{[^}]*\browCutTag\b[^}]*\} from '\.\/fallback\.js';/.test(src), 'app imports rowCutTag');
  const rough = ['Wrought Aluminum Alloy (2014, 5062, 6061, 7050, 7075, 7475) - Rgh', 'x - Rgh.', 'x (Rgh)',
    'TOOL STEELS MOLD AND DIE STEEL 300M · ≤ 375 Bhn or ≤ 40 HRc · Rough', 'PLASTICS - Unfilled 5% - 20% Filled - Roughing',
    'SMG 19 · SIDE MILLING - ROUGHING · Zn=4', 'STAINLESS STEELS … 38-45 Rc - Roughing (Ø0.015-0.047)',
    'Jabro SOLID2 – JS554 · SMG H8 · JS554 Side milling roughing ae/Dc 0.2', 'Carbon Steel, Alloy Steel 180─280HB · VP30RT · Light─Rough Cutting',
    'Jabro SOLID2 – JS554 – 3C · SMG S1 · JS554..3C Optirough ae/Dc = 0.05'];
  const hsm = ['TOOL STEELS MOLD AND DIE STEEL · ≤ 655 Bhn or ≤ 60 HRc · HSM', 'ALLOY STEELS 4140 · ≤ 375 Bhn or ≤ 40 HRc · HSM 2.5xD', 'Wrought Aluminum Alloy (2014, 5062, 6061, 7050, 7075, 7475) - HEM'];
  const none = ['ALUMINUM ALLOYS 2017, 2024, 356, 6061, 7075 · ≤ 150 Bhn or ≤ 88 HRb · Slot', 'ALUMINUM ALLOYS B 2024, 5052, 5086, or 6061, 6063, 7075 · Profile', 'Wrought Aluminum Alloy (2014, 5062, 6061, 7050, 7075, 7475) - Fin',
    'Wrought aluminum alloys, full hard tempered 100-150 HB (Dormer WMG table, PDF p.7)', 'Aluminum Alloys: Wrought, Solution Treated, Aged · Slot Milling',
    'Alloy steel (C>0.3) · BL: Left hand flute (for through holes), Tool dia. ø10 - ø16, 6 flutes',
    'Jabro HSM/TORNADO – JH910 · SMG GR1 · JH910 Slotting', 'Jabro HSM – JH410 · SMG N1 · JH410 Slotting', 'Alloy steels 41xx/43xx/51xx/86xx, 20-30 HRC · Side Cutting', ''];
  for (const l of rough) assert.equal(rowCutTag(l), 'rough', 'rough: ' + l);
  for (const l of hsm) assert.equal(rowCutTag(l), 'hsm', 'hsm: ' + l);
  for (const l of none) assert.equal(rowCutTag(l), null, 'none: ' + l);
  // The 7050 generic 1/2" carbide end mill uses Helical's Rgh column (16044 RPM / 378 IPM); numbers unchanged, warning now shows.
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8'));
  const mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, A7 = mats.find(m => m.id === 'al7050');
  const q = genericQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'uncoated', d: 0.5, z: 4, iso: 'N', mat: A7, ae: 0.125, ap: 0.5 });
  assert.equal(Math.round(q.rpm), 16044); assert.equal(Math.round(q.ipm), 378);
  const row = q.text.match(/row “([^”]*)”/)[1]; assert.match(row, / - Rgh$/); assert.equal(rowCutTag(row), 'rough');
  console.log('HSM/Rough amber-flag tests pass'); }
{ // Items 6-9 (ME shop test, Dec 8)
  const { matchPart } = await import('./fallback.js');
  const idx = JSON.parse(fs.readFileSync('data/index.json', 'utf8')), SUM = idx.files.flatMap(f => f.tools.map(t => ({ ...t, key: f.file + '#' + t.i })));
  assert.equal(matchPart('390', SUM).brand, 'Guhring');
  assert.equal(matchPart('E2F64', SUM).brand, 'YG-1');
  assert.ok(matchPart('CNMG 120408', SUM).multi?.length > 1, 'CNMG lists matching tools');
  const src = fs.readFileSync('app.js', 'utf8'), fb = fs.readFileSync('fallback.js', 'utf8');
  assert.ok(src.includes('const fracNum ='), 'fraction diameters');
  assert.ok(src.includes('Enter a diameter above 0'), 'diameter <= 0 clears RPM');
  assert.ok(src.includes("Using the Turn numbers for ${c ? 'this insert' : 'the generic turning card'}"), 'generic Face shows Turn numbers');
  assert.ok(fb.includes('Generic carbide insert, turning baseline'), 'Turn generic labeled carbide');
  console.log('items 6-9 tests pass'); }

{ // Aluminum 7075 and 7050 are their own materials (Nathaniel, Dec 10). A row that names the grade wins; a wrought-aluminum row is a labeled shared row; other grades, cast, non-aging and DIN 0.7050 never match.
  const { matchMat } = await import('./calc.js'); const { genericQuote } = await import('./fallback.js');
  const mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials, g = id => mats.find(m => m.id === id), A5 = g('al7075'), A7 = g('al7050');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8')), ids = IDX.materials.map(m => m.id), i6 = ids.indexOf('al6061');
  assert.equal(A5.name, 'Aluminum 7075'); assert.equal(A7.name, 'Aluminum 7050'); assert.equal(A5.iso, 'N'); assert.equal(A7.iso, 'N');
  assert.deepEqual(ids.slice(i6, i6 + 3), ['al6061', 'al7075', 'al7050'], 'picker order: next to 6061');
  const row = (label, iso = 'N', x = {}) => ({ label, iso, ...x });
  assert.equal(matchMat(A5, row('Duralumin-based aluminum alloy Al-Zn-Mg type (7075) · L/D = 3D')), 'named');
  assert.equal(matchMat(A5, row('General Drilling Operations · Aluminum Alloy 5025,7075')), 'named');
  assert.equal(matchMat(A5, row('Aluminum Alloys 6061-T6, 7075-T6, 440, 356')), 'named');
  assert.equal(matchMat(A5, row('Aluminium Alloy （A6061, A7075） Si<5%')), 'named');
  assert.equal(matchMat(A7, row('Duralumin-based aluminum alloy Al-Zn-Mg type (7075) · L/D = 3D')), null, '7075-only row is not a 7050 number');
  assert.equal(matchMat(A7, row('Wrought Aluminum Alloy (2014, 5062, 6061, 7050, 7075, 7475) - Rgh')), 'named');
  assert.equal(matchMat(A5, row('Wrought Aluminum Alloy (2014, 5062, 6061, 7050, 7075, 7475) - Rgh')), 'named');
  assert.equal(matchMat(A7, row('VDI 3323 22 · Aluminum-wrought alloy, curable, hardened · Hardened · 100 HB · examples SAE 7050, AlCuMg 1, 3.1325')), 'named');
  assert.equal(matchMat(A5, row('VDI 3323 22 · Aluminum-wrought alloy, curable, hardened · 100 HB · examples SAE 7050, AlCuMg 1')), null, 'a row whose examples name only 7050 is not a 7075 number');
  // DIN material number 0.7050 (GGG50 ductile iron) is not aluminum 7050
  for (const iso of ['K', 'N']) for (const lab of ['nodular cast iron, class 65-45-12 / 0.7050 (GGG50), 200 HB', 'DIN 0.7050 (GGG50)']) { assert.equal(matchMat(A7, row(lab, iso)), null, lab); assert.equal(matchMat(A5, row(lab, iso)), null, lab); }
  assert.equal(matchMat(A7, row('examples SAE 7050', 'N')), null, '7050 needs aluminum context');
  // Rows printed for another grade, cast, non-aging or pure aluminum never stand in
  for (const lab of ['Wrought aluminum alloy Al-Mg type (5052) · L/D = 3D', 'Aluminum 6061-T6', 'Aluminum, Magnesium: 6061, T6', 'Aluminum alloy casting / die cast material ADC, AC', 'ALUMINUM ALLOYS - Casting - 8%-12% Si (3xx, A3xx)',
    'Aluminium alloys: Wrought or wrought and coldworked, non-aging — CMC 30.11, 60 HB', 'Aluminium alloys, Wrought: Non-aged · Hardness: 60 HB', 'Aluminium alloys: Al >99% — CMC 30.3', 'Commercially pure wrought aluminum < 60 HB',
    'Aluminium alloys Si ≥ 13%', 'COPPER ALLOYS - Aluminum Bronzes', 'Aluminum Alloys: Magnesium Alloys · Slot Milling', 'Wrought aluminium 30 BHN', 'ALUMINUM ALLOYS - Wrought - 8%-12% Si (4xxx) ≤ 28 Rc']) { assert.equal(matchMat(A5, row(lab)), null, '7075: ' + lab); assert.equal(matchMat(A7, row(lab)), null, '7050: ' + lab); }
  for (const lab of ['Wrought aluminium alloys, hardenable, hardened', 'Aluminium alloys: Wrought or wrought and aged — CMC 30.12, 100 HB', 'Aluminum-wrought alloys, hardenable, 100 HB', 'ALUMINUM ALLOYS - Wrought (1xxx, 2xxx, 3xxx, 5xxx, 6xxx, 7xxx, 8xxx) ≤ 28 Rc']) { assert.equal(matchMat(A5, row(lab)), 'group', lab); assert.equal(matchMat(A7, row(lab)), 'group', lab); }
  assert.equal(matchMat(g('al6061'), row('Wrought aluminum alloy Al-Mg type (5052) · L/D = 3D')), 'group', '6061 matching is unchanged');
  assert.equal(matchMat(g('al6061'), row('Duralumin-based aluminum alloy Al-Zn-Mg type (7075)')), 'group');
  // Real rows: nothing printed for iso K/ductile ever matches 7050; every matched row is aluminum (ISO N)
  const nodRows = []; let named7075 = 0, named7050 = 0;
  for (const f of IDX.files) for (const t of J('./data/' + f.file).tools) for (const c of t.conditions) { const txt = [c.label, c.sourceGroup, c.subgroup, c.material].filter(Boolean).join(' ');
    if (/0\.7050/.test(txt)) nodRows.push(c);
    for (const m of [A5, A7]) { const r = matchMat(m, c); if (r) assert.equal(c.iso, 'N', `${m.id} matched a non-N row: ${txt}`); }
    if (matchMat(A5, c) === 'named') named7075++; if (matchMat(A7, c) === 'named') named7050++; }
  assert.ok(nodRows.length >= 5, 'Iscar 0.7050 (GGG50) rows exist'); for (const c of nodRows) { assert.equal(matchMat(A7, c), null); assert.equal(matchMat(A5, c), null); }
  assert.ok(named7075 > 100 && named7050 >= 20, `named rows ${named7075} / ${named7050}`);
  const duc = g('ductile-iron'); assert.ok(nodRows.some(c => matchMat(duc, c) === 'named'), 'ductile iron still takes its 0.7050 (GGG50) rows');
  // Sumitomo MDA: 7075 has its own printed row; the 5052-only row is not a 7075 number
  { const sm = J('./data/' + IDX.files.find(f => /sumitomo/i.test(f.brand) && /drill/i.test(f.file)).file).tools.flatMap(t => t.conditions);
    const r75 = sm.filter(c => /Al-Zn-Mg type \(7075\)/.test(c.label)), r52 = sm.filter(c => /Al-Mg type \(5052\)/.test(c.label)); assert.ok(r75.length && r52.length);
    for (const c of r75) assert.equal(matchMat(A5, c), 'named'); for (const c of r52) assert.equal(matchMat(A5, c), null); }
  // Generic cards: never blank (RPM and IPM) in Mill, Drill, Tap, Turn for both grades; named rows beat shared ones; shared rows say so
  const kinds = { mill: 'End mill', drill: 'Drill', turn: 'Insert', tap: 'Tap' };
  for (const m of [A5, A7]) for (const mode of Object.keys(kinds)) for (const sub of ['hss', 'cobalt', 'carbide']) for (const coat of ['uncoated', 'tin', 'unknown']) for (const d of [0.0625, 0.25, 0.5, 1, 2]) {
    const q = genericQuote({ baseline: base, mode, kind: kinds[mode], sub, coat, d, z: mode === 'mill' ? 4 : 2, iso: 'N', mat: m, pitch: mode === 'tap' ? 0.05 : undefined });
    assert.ok(q && q.rpm > 0 && q.ipm > 0, `${m.id} ${mode} ${sub} ${coat} ${d} blank`); assert.match(q.text, /Source: .* p\. \d+/, `${m.id} ${mode} source+page`); }
  const gq = (m, mode, sub, d) => genericQuote({ baseline: base, mode, kind: kinds[mode], sub, coat: 'uncoated', d, z: mode === 'mill' ? 4 : 2, iso: 'N', mat: m, pitch: mode === 'tap' ? 0.05 : undefined });
  { const q = gq(A5, 'drill', 'hss', 0.5); assert.equal(q.sfm, 105); assert.match(q.text, /Aluminum 7075 row/); assert.match(q.text, /OSG .* p\. 351/); assert.match(q.text, /Aluminum Alloy 5052, 7075/);
    assert.equal(gq(g('al6061'), 'drill', 'hss', 0.5).sfm, 260, '6061 drill stays on Guhring 549/550'); }
  { const q = gq(A5, 'tap', 'hss', 0.5); assert.equal(q.sfm, 40); assert.match(q.text, /OSG List 11118 p\. 628/); assert.match(q.text, /Aluminum \(6061, 7075\)/); }
  { const q = gq(A5, 'mill', 'hss', 0.5); assert.equal(q.sfm, 250); assert.match(q.text, /Shared wrought-aluminum row \(it names no 7075\), not Aluminum 7075-specific/); assert.match(q.text, /Hertel .* p\. 1/); }
  { const q = gq(A7, 'mill', 'carbide', 0.5); assert.equal(q.sfm, 2100); assert.match(q.text, /Aluminum 7050 row/); assert.match(q.text, /Helical Solutions .* p\. 1, row “Wrought Aluminum Alloy \(2014, 5062, 6061, 7050, 7075, 7475\)/); }
  { const q = gq(A7, 'turn', 'carbide', 2); assert.match(q.text, /Shared wrought-aluminum row \(it names no 7050\)/); assert.match(q.text, /Sandvik Coromant .* p\. 564/); }
  for (const m of [A5, A7]) for (const mode of Object.keys(kinds)) for (const sub of ['hss', 'carbide']) { const q = gq(m, mode, sub, 0.5), s = gq(g('al6061'), mode, sub, 0.5); assert.ok(q && s); }
  const src = fs.readFileSync('app.js', 'utf8'); assert.ok(src.includes("matSel()?.sharedRow && matchMat(matSel(), c) === 'group'"), 'known-tool card says SHARED ROW');
  console.log('aluminum 7075 / 7050 tests pass'); }

{ // HSM / HEM upgrade (ME rules 1-4, Dec 29 2026)
  const { hemQuote, genericQuote, hemRow, hemRadialLimit, thinIncluded, thinIncludedNote, packTool } = await import('./fallback.js');
  const { compute, thinFactor, appliedThin } = await import('./calc.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8'));
  const mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials;
  const M = id => mats.find(m => m.id === id);

  // Rule 1: printed HEM/HSM rows used first with printed WOC/DOC; Jabro HSM stays out of hemRow
  assert.equal(hemRow({ label: 'Jabro HSM – JH410 · SMG N1 · JH410 Slotting' }, { series: 'Jabro HSM – JH410' }), false);
  assert.equal(hemRow({ label: 'Wrought Aluminum Alloy - HEM' }, { series: 'HVAL-5' }), true);
  assert.equal(hemRow({ label: 'ALLOY STEELS 4140 · HSM' }, { series: 'V-Carb 55' }), true);

  // Live bug fix: 3/4" 3-flute 6061 Cut=HEM picks printed HEM row, not general side-cut row
  const q6061Unc = hemQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'uncoated', d: 0.75, z: 3, iso: 'N', mat: M('al6061') });
  assert.equal(q6061Unc.hem, true);
  assert.equal(q6061Unc.brand, 'YG-1');
  assert.equal(q6061Unc.hemAe, 0.05);
  assert.equal(q6061Unc.hemAp, 2);
  assert.equal(q6061Unc.thinIn, true);
  assert.equal(Math.round(q6061Unc.rpm), 40747);
  assert.equal(+q6061Unc.ipm.toFixed(1), 2017.0); // matches YG-1 p.1 printed 2015 IPM (no double thinning)

  // Coated 6061 HEM picks Helical HVAL-5 p.1 (10% printed WOC, no printed numeric DOC, bare printed chip load)
  const q6061Coat = hemQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'altin', d: 0.5, z: 4, iso: 'N', mat: M('al6061') });
  assert.equal(q6061Coat.hem, true);
  assert.equal(q6061Coat.brand, 'Helical Solutions');
  assert.equal(q6061Coat.series, 'HVAL-5');
  assert.equal(q6061Coat.hemAe, 0.1);
  assert.equal(q6061Coat.hemAp, null);
  assert.equal(q6061Coat.thinIn, false);
  assert.equal(Math.round(q6061Coat.rpm), 16044);
  assert.equal(+q6061Coat.ipm.toFixed(1), 378.6);

  // 4140 annealed & 304 HEM pick Garr Tool TMS / TMR p.304 (2% WOC printed, chip thinning already applied)
  const q4140 = hemQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'altin', d: 0.5, z: 4, iso: 'P', mat: M('4140-ann') });
  assert.equal(q4140.hem, true);
  assert.equal(q4140.brand, 'Garr Tool');
  assert.equal(q4140.hemAe, 0.02);
  assert.equal(q4140.thinIn, true);
  assert.equal(Math.round(q4140.rpm), 1910);
  assert.equal(+q4140.ipm.toFixed(1), 32.5);

  const q304 = hemQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'altin', d: 0.5, z: 4, iso: 'M', mat: M('ss304') });
  assert.equal(q304.hem, true);
  assert.equal(q304.brand, 'Garr Tool');
  assert.equal(q304.hemAe, 0.02);
  assert.equal(q304.thinIn, true);
  assert.equal(Math.round(q304.rpm), 1719);
  assert.equal(+q304.ipm.toFixed(1), 34.4);

  // Rule 2: no printed HEM row falls back to End mill with DERIVED hemNote; defaults 10% WOC, 2xD DOC
  const qD2 = hemQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'altin', d: 0.5, z: 4, iso: 'H', mat: M('d2-hard') });
  assert.equal(!!qD2.hem, false);
  assert.match(qD2.hemNote, /DERIVED/);

  // Rule 3: WOC-derived chip thinning 1/sqrt(1-(1-2*ae/D)^2) = 1.6667x at 10% WOC
  assert.ok(Math.abs(thinFactor(0.10 * 0.5, 0.5) - 1 / Math.sqrt(1 - (1 - 0.2) ** 2)) < 1e-9);
  assert.ok(Math.abs(appliedThin(0.05, 0.5).factor - 5 / 3) < 1e-9);
  assert.match(thinIncludedNote('Garr Tool'), /Garr Tool.*already include the chip-thinning adjustment/);

  // Rule 4: Max RPM and Max HP caps stay in force on HEM
  const qCapRpm = hemQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'uncoated', d: 0.75, z: 3, iso: 'N', mat: M('al6061'), maxRpm: 12000 });
  assert.equal(Math.round(qCapRpm.rpm), 12000);
  const qCapHp = hemQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'altin', d: 0.5, z: 4, iso: 'N', mat: M('al6061'), maxHp: 5 });
  assert.ok(qCapHp.ipm < q6061Coat.ipm, 'Max HP cap reduces HEM feed');

  // Known-tool packTool marks printed HEM rows as cut='HEM'; app.js has hemdef DERIVED shop default tag
  const garr = JSON.parse(fs.readFileSync('data/garr-tool-tms-tmr.json', 'utf8')).tools[0];
  assert.ok(packTool(garr).rows.every(r => r.cut === 'HEM'), 'Garr TMS rows packed as HEM');
  const src = fs.readFileSync('app.js', 'utf8');
  assert.match(src, /hemdef: ' · DERIVED shop default/);
  console.log('HSM/HEM rules 1-4 tests pass'); }
{ // HEM follow-ups (ME re-run of the mill jobs, Dec 29 2026)
  const { hemQuote } = await import('./fallback.js');
  const { compute } = await import('./calc.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8'));
  const mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials;
  const M = id => mats.find(m => m.id === id);
  const app = fs.readFileSync('app.js', 'utf8');

  // Fix 1: red line when no machine profile and no Max RPM, and RPM > 15,000 or HP > 20; all mill modes; text only.
  assert.match(app, /const BEYOND = 'Set your Max RPM; this is beyond most spindles\.';/);
  assert.match(app, /function beyondWarn\(\) \{\s*if \(mode !== 'mill' \|\| !MILLRUN \|\| !noLimit\(\)\) return;\s*if \(!\(MILLRUN\.rpm > 15000 \|\| MILLRUN\.hp > 20\)\) return;/);
  assert.match(app, /insertAdjacentHTML\('afterbegin'/, 'warning goes at the top of the cards');
  assert.equal((app.match(/beyondWarn\(\);/g) ?? []).length, 2, 'called for solid and indexable mill cards');
  assert.doesNotMatch(app, /BEYOND[\s\S]{0,400}maxRpm\s*=\s*\d/, 'no invented RPM cap');
  // 3/4" 3-flute uncoated 6061 HEM: 40,747 RPM / 2,017 IPM uncapped -> over both limits
  const unc = hemQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'uncoated', d: 0.75, z: 3, iso: 'N', mat: M('al6061') });
  assert.ok(unc.rpm > 15000);
  // Entering Max RPM 12000 caps RPM and scales IPM by the same ratio (same chip load)
  const cap = hemQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'uncoated', d: 0.75, z: 3, iso: 'N', mat: M('al6061'), maxRpm: 12000 });
  assert.equal(Math.round(cap.rpm), 12000);
  assert.ok(Math.abs(cap.ipm - unc.ipm * 12000 / unc.rpm) < 1e-6, 'IPM scaled to capped RPM');
  assert.equal(+cap.ipm.toFixed(1), 594.0);
  const c0 = compute({ sfm: 8000, d: 0.75, fpt: 0.0165, z: 3, ae: 0.0375, ap: 1.5, stickout: 0, iso: 'N' });
  const c1 = compute({ sfm: 8000, d: 0.75, fpt: 0.0165, z: 3, ae: 0.0375, ap: 1.5, stickout: 0, iso: 'N', maxRpm: 12000 });
  assert.ok(c1.capped && Math.abs(c1.fpt - c0.fpt) < 1e-12 && Math.abs(c1.ipm / c0.ipm - 12000 / c0.rpm) < 1e-9);

  // Fix 2: Garr TMS/TMR p.304 prints the chip load at 2% radial engagement only, no WOC range: keep 2% and say so.
  const g4140 = hemQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'altin', d: 0.5, z: 4, iso: 'P', mat: M('4140-ann') });
  assert.equal(g4140.brand, 'Garr Tool'); assert.equal(g4140.hemAe, 0.02); assert.equal(g4140.hemAeOnly, true); assert.equal(g4140.thinIn, true);
  assert.equal(Math.round(g4140.rpm), 1910); assert.equal(+g4140.ipm.toFixed(1), 32.5);
  const g304 = hemQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'altin', d: 0.5, z: 4, iso: 'M', mat: M('ss304') });
  assert.equal(g304.hemAeOnly, true);
  assert.match(app, /prints this chip load at 2% radial engagement only/);
  const hv = hemQuote({ baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'altin', d: 0.75, z: 3, iso: 'N', mat: M('al6061') });
  assert.equal(hv.hemAeOnly, false);

  // Fix 3: Helical HVAL-5 p.1 is a 5-flute line and does not print that its HEM IPT already includes chip thinning.
  assert.equal(hv.series, 'HVAL-5'); assert.equal(hv.hemFl, 5); assert.equal(hv.thinIn, false);
  assert.equal(unc.hemFl, 3, 'YG-1 ALU-POWER HPC is a 3-flute line');
  assert.match(app, /This HEM row is printed for a \$\{gq\.hemFl\}-flute tool/);
  const hval = JSON.parse(fs.readFileSync('data/helical-solutions-hval-5.json', 'utf8')).tools[0];
  assert.ok(!hval.conditions.some(c => /thin/i.test(c.source?.notes ?? '')), 'Helical HVAL-5 sheet says nothing about chip thinning');
  console.log('HEM follow-up tests pass'); }

{ // WOC rescale safety fix (ME, Dec 29 2026): chip load printed at one WOC is rescaled when the user enters another WOC.
  const { hemQuote, ballQuote, printedAe } = await import('./fallback.js');
  const { compute, wocRescale, thinFactor } = await import('./calc.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8'));
  const mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials;
  const M = id => mats.find(m => m.id === id);
  const th = x => 1 / Math.sqrt(1 - (1 - 2 * x) ** 2);
  const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, msg + ': ' + a + ' vs ' + b);

  const garr = { baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'altin', d: 0.5, z: 4, iso: 'P', mat: M('4140-ann') };
  const g0 = hemQuote(garr);
  assert.equal(g0.brand, 'Garr Tool'); assert.equal(g0.aePrinted, 0.02); close(g0.fpt, 0.00425, 'Garr printed midpoint');
  const gqAt = x => hemQuote({ ...garr, ae: x * 0.5, ap: 1, userWoc: true });
  const g2 = gqAt(0.02), g10 = gqAt(0.10), g25 = gqAt(0.25), g1 = gqAt(0.01);
  close(g2.ipm, g2.rpm * 4 * 0.00425, 'Garr 2% unchanged');
  close(g10.ipm, g10.rpm * 4 * 0.00425 * th(0.10) / th(0.02), 'Garr 10%');
  close(g25.ipm, g25.rpm * 4 * 0.00425 * th(0.25) / th(0.02), 'Garr 25%');
  assert.equal(+(g10.ipm / (g10.rpm * 4)).toFixed(4), 0.0020);
  assert.equal(+(g25.ipm / (g25.rpm * 4)).toFixed(4), 0.0014);
  assert.equal(g25.text, g0.text, 'source line keeps the printed value and page');
  assert.match(g25.text, /Garr Tool .* p\. 304/);
  close(g1.ipm, g2.ipm, 'below printed WOC: capped at printed chip load');
  assert.equal(wocRescale(0.01, 0.02).state, 'capped');
  close(thinFactor(1, 1), 1, 'full slot');
  close(wocRescale(1, 0.02).factor, 1 / th(0.02), 'full width uses thin = 1');

  // Known Garr tool path
  const gt = JSON.parse(fs.readFileSync('data/garr-tool-tms-tmr.json', 'utf8')).tools[0];
  const gc = gt.conditions.find(c => c.label === '4140, D2, S7');
  assert.equal(printedAe(gc, gt), 0.02);
  for (const x of [0.10, 0.25]) {
    const o = compute({ sfm: 250, d: 0.5, fpt: 0.003, z: 4, ae: x * 0.5, ap: 1, stickout: 0, iso: 'P', thin: false, rescale: wocRescale(x, printedAe(gc, gt)) });
    close(o.fpt, 0.003 * th(x) / th(0.02), 'known Garr ' + x);
  }

  // YG-1 ALU-POWER HPC: 5% HEM row at 10%
  const y = { baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'uncoated', d: 0.75, z: 3, iso: 'N', mat: M('al6061') };
  const y5 = hemQuote({ ...y, ae: 0.05 * 0.75, ap: 1.5, userWoc: true }), y10 = hemQuote({ ...y, ae: 0.10 * 0.75, ap: 1.5, userWoc: true });
  assert.equal(y10.brand, 'YG-1'); assert.equal(y10.aePrinted, 0.05);
  close(y5.ipm, y5.rpm * 3 * 0.0165, 'YG-1 5%');
  close(y10.ipm / (y10.rpm * 3), 0.0165 * th(0.10) / th(0.05), 'YG-1 10%');

  // Helical: HEM row has the 10% limit; its Rgh/Fin rows only copy the table into their notes
  const ht = JSON.parse(fs.readFileSync('data/helical-solutions-hval-5.json', 'utf8')).tools[0];
  assert.equal(printedAe(ht.conditions.find(c => / - HEM$/.test(c.label)), ht), 0.10);
  assert.equal(printedAe(ht.conditions.find(c => / - Rgh$/.test(c.label)), ht), null);

  // No-change case: a row with no printed engagement keeps the old thinning
  const side = { ...garr, ae: 0.25 * 0.5, ap: 0.5 };
  const s0 = ballQuote(side), s1 = ballQuote({ ...side, userWoc: true });
  assert.ok(!s0.aePrinted, 'generic 4140 Side row has no printed engagement');
  close(s1.ipm, s0.ipm, 'no printed engagement');
  close(s1.ipm / (s1.rpm * 4), s1.fpt * th(0.25), 'old thinning kept');
  const d2 = { baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'altin', d: 0.5, z: 4, iso: 'H', mat: M('d2-hard'), ae: 0.125, ap: 1 };
  // A default WOC wider than the printed WOC is rescaled too
  close(hemQuote({ ...garr, ae: 0.125, ap: 1 }).ipm, g25.ipm, 'wider default WOC is rescaled');

  const app = fs.readFileSync('app.js', 'utf8');
  assert.match(app, /const rs0 = aePrinted > 0 \? wocRescale/);
  assert.match(app, /DERIVED: /);
  assert.match(app, /const kt = curTool\(\), kf = \+\(kt\.flutes/);
  console.log('WOC rescale tests pass'); }

{ // ME, Dec 29 2026: a chip load printed with its own WOC gets no extra thinning.
  const { hemQuote, genericQuote, hemRow, printedAe, printedWocNote } = await import('./fallback.js');
  const { compute, wocRescale } = await import('./calc.js');
  const base = JSON.parse(fs.readFileSync('data/_baseline.json', 'utf8'));
  const mats = JSON.parse(fs.readFileSync('data/materials.json', 'utf8')).materials;
  const mat = mats.find(m => m.id === 'al6061');
  const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, msg + ': ' + a + ' vs ' + b);
  const th = x => x >= 0.5 ? 1 : 1 / Math.sqrt(1 - (1 - 2 * x) ** 2);

  const h = { baseline: base, mode: 'mill', kind: 'End mill', sub: 'carbide', coat: 'altin', d: 0.75, z: 3, iso: 'N', mat };
  const def = hemQuote(h);
  assert.equal(def.series, 'HVAL-5'); assert.equal(def.aePrinted, 0.1);
  assert.equal(Math.round(def.rpm), 10696);
  close(def.fpt, 0.0084, 'Helical printed chip load');
  assert.equal(+def.ipm.toFixed(1), 269.5);
  for (const [x, factor] of [[0.05, 1], [0.10, 1], [0.25, th(0.25) / th(0.10)]]) {
    const q = hemQuote({ ...h, ae: x * 0.75, ap: 1.5, userWoc: true });
    close(q.ipm, q.rpm * 3 * 0.0084 * factor, 'Helical at WOC ' + x);
  }
  const wide = hemQuote({ ...h, ae: 0.25 * 0.75, ap: 1.5 });
  close(wide.ipm, wide.rpm * 3 * 0.0084 * th(0.25) / th(0.1), 'wider default WOC');

  // Every Helical HEM/HSM baseline cell and every other printed-engagement cell uses its printed chip load at that engagement.
  let n = 0; const helical = new Set();
  for (const c of base.cells.filter(c => c.mode === 'mill' && c.feedKind === 'fz' && c.aePrinted > 0 && c.feed > 0)) {
    const single = { ...base, cells: [c] };
    const d = c.at || c.dia;
    const m = c.mat ? mats.find(x => x.id === c.mat) ?? null : null;
    const q = genericQuote({ baseline: single, mode: 'mill', kind: c.kind, sub: c.sub === 'unspecified' ? 'carbide' : c.sub, coat: c.coat, d, z: 4, iso: c.iso, mat: m, ae: c.aePrinted * d, ap: d, userWoc: true });
    if (!q || !(q.rpm > 0) || !(q.ipm > 0)) continue;
    close(q.ipm, q.rpm * 4 * q.fpt, c.brand + ' ' + c.series + ' at its printed WOC');
    n++;
    if (c.brand === 'Helical Solutions') helical.add(c.series);
  }
  assert.ok(n > 100, 'checked printed-engagement cells: ' + n);
  assert.ok(helical.has('HVAL-5'));

  const idx = JSON.parse(fs.readFileSync('data/index.json', 'utf8'));
  const seen = new Set();
  for (const f of idx.files) {
    if (!/helical-solutions-(hval|hvti)/.test(f.file) && f.brand !== 'Helical Solutions') continue;
    for (const t of JSON.parse(fs.readFileSync('data/' + f.file, 'utf8')).tools) for (const c of t.conditions || []) {
      if (!hemRow(c, t) || !printedAe(c, t)) continue;
      assert.equal(printedAe(c, t), 0.1); seen.add(t.series);
      const o = compute({ sfm: 300, d: 0.5, fpt: 0.0059, z: +(t.flutes || t.specs?.flutes) || 4, ae: 0.05, ap: 1, stickout: 0, thin: false, rescale: wocRescale(0.25, printedAe(c, t)) });
      close(o.fpt, 0.0059 * th(0.25) / th(0.1), t.series + ' wider WOC');
    }
  }
  for (const s of ['HVAL-5', 'HVAL-C-5', 'HVTI-6', 'HVTIC-C-6']) assert.ok(seen.has(s), s + ' has a printed HEM WOC');

  // Absolute printed radial width divided by the diameter printed for that row.
  close(printedAe({ ae: { value: 0.6, unit: 'mm' }, feed: { unit: 'mm', byDiameter: { 3: 0.012 } } }, {}), 0.2, 'FRAISA absolute ae');
  close(printedAe({ ae: { value: 0.8, unit: 'mm' }, feed: { unit: 'mm' } }, { diameters_mm: [2] }), 0.4, 'Union Tool absolute ae');
  assert.equal(printedAe({ ae: { max: 0.4, unit: 'mm' }, feed: { unit: 'mm' } }, {}), null, 'no printed diameter: no assumed ratio');

  // No printed engagement: unchanged thinning.
  const plain = compute({ sfm: 500, d: 0.5, fpt: 0.003, z: 4, ae: 0.05, ap: 1, stickout: 0 });
  close(plain.fpt, 0.003 * th(0.1), 'no printed WOC keeps thinning');

  assert.equal(printedWocNote(true), "Maker's HEM chip load is printed for its own WOC; no extra thinning");
  const app = fs.readFileSync('app.js', 'utf8');
  assert.match(app, /skipThin = aePrinted > 0 \|\| thinIn/);
  assert.match(app, /id="printedWoc"/);
  console.log('Printed WOC, no extra thinning tests pass', n);
}
