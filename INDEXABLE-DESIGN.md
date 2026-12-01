# Indexable cutters: design (draft, 2026-10-29, not approved for build)

Scope: face/shell, square-shoulder, high-feed, round-insert mills and indexable drills, all brands. No app code changed.

## 1. What exists today
Indexable data already sits in `data/*.json` as ordinary `mode: mill` / `mode: drill` tools. The condition fields `insert`, `grade`, `chipbreaker`, `geometry`, `leadAngle`, `ap`, `kind`, `woc` are already allowed by `scripts/validate.mjs` (line 33). What's missing is the **cutter body**: diameter, number of pockets, max ap and max rpm aren't stored anywhere. The app treats each series as one tool and takes `z` from the Flutes box.

| Brand | Mill tools / conds (insert-coded) | Drill tools / conds | How stored |
|---|---|---|---|
| Seco | 60 / 32,575 (2,873) | — | Split by Navigator page: `kind: vc-by-grade` (SFM by grade, ISO SMG and ae%) plus `kind: insert-selection` (fz `byWoc` 100/30/10% and recommended ap, per insert + grade) |
| Iscar / ISCAR | 76 / 842 (388) | 88 / 2,795 | Mixed: speed tables by grade, fz per insert family |
| Kyocera | 22 / 1,050 | 8 / 1,104 | sfm + fz per row |
| Mitsubishi | 14 / 1,113 (0 insert codes) | — | sfm + fz, some `printed` |
| Tungaloy | 40 / 902 (164) | 3 / 103 | sfm + fz |
| Sandvik | 3 / 342 (390 pocket guide, GC1130) | 59 / 147 (880, no page cited) | first-choice insert per material |
| Kennametal, Sumitomo, Ingersoll | 6 / 59 | 10 / 1,406 | sfm + fz / ipr |

(Counted with a script over mill/drill tools whose type/series says indexable/insert or whose conditions carry an insert code.)

## 2. Schema additions (optional fields only, so older records stay valid)
- New tool key `bodies`: an array of `{ part, dc:{value,unit}, z, apMax:{value,unit}, kapr, maxRpm?, insert, page }`, each value exactly as printed in the maker's body table. Add it to `TOOL_KEYS`. The validator checks that z is a positive integer, kapr is in 10–90°, units are in/mm, and page is present, and that each `insert` prefix matches at least one condition's `insert`/`geometry` (for example OF..07 → OFMR0704…).
- Condition `fzCorrection` (optional): `{ byKapr:{ "45":1.41, … }, page }`, only where the maker prints it. If a table is already printed per cutter (Seco's is), it isn't needed.
- Drill conditions: `maxDepth:{value, unit:'xD'}` (printed LxD) and `feed.byDiameter` ranges, both of which already exist. Add a validator rule that an indexable drill record without `maxDepth` gets a warning, not an error.
- `validate.mjs` reports how many bodies each brand has, so gaps show.

## 3. Calculator changes (calc.js)
- `millIndexable({ sfm, dc, z, fz, kapr, ae, corr })`: RPM = SFM × 3.82 / Dc, IPM = RPM × z × fz. z is the user's inserts installed (default = printed pockets). Radial thinning uses the existing `thinFactor` **only** if the row's fz isn't already printed per ae (if `byWoc` exists, pick the column and skip thinning). Entering-angle correction applies only from the maker's `fzCorrection`, labeled DERIVED (maker factor). With no maker factor, nothing changes and the note says "No maker correction printed".
- ap check: entered ap > `apMax` gives an amber warning "above maker max ap". The recommended-ap column shows as a reference.
- Drill: if depth > `maxDepth` × D, that's a **hard stop**: the result cards are replaced by "Exceeds maker max depth nxD". IPR comes from the `byDiameter` range at the entered D, and nothing outside a printed range.
- Machine RPM/HP caps and `classifyOverride` amber/red apply unchanged. A grade with no SFM row shows "No data". It never borrows from a sibling grade.

## 4. UI flow (same order: Material, Brand, Type, Dia, Series)
Type gains Face/Shell, Shoulder, High-feed, Round-insert, Indexable drill (from body `kapr`/type). Dia lists the **printed body diameters** for the series, so free entry gets flagged as not a catalog size. Series is the cutter family. Then two new rows show only for indexable types: **Inserts installed** (prefilled with the printed z, editable, can't exceed pockets) and **Insert** (insert code + chipbreaker, then **Grade**, filtered to rows that have data for the material first, the way `gradeList` already does). Cards cite two pages: the SFM page (grade) and the fz page (insert).

## 5. First family: Seco Octomill R220.43 face mill (43°)
Why: the Seco Indexable Milling Navigator (Inch, PDF 2023-10-03, stoughtoolsales.com copy, 664 pp.) prints a single clean chain for every family. I checked it this turn:
- **Body table p.134 (printed):** R220.43-02.50/-03.00/-04.00-07W, Dc 1.97/2.48/3.94 in, ap 0.197 in, z 4/5/6, max rpm 6000/5000/4400, insert OF..07. -05 bodies are on the prior spread (R220.43-01.50-05: 3 teeth, ap 0.138, 13,200 rpm).
- **Insert selection p.135:** insert + grade per SMG (P1–S11), recommended ap, fz at 100/30/10% ae. Example: P1 OFMR070405TR-ME13 MP2500, 0.010/0.012/0.017 in.
- **vc by grade p.136–138:** SFM by grade × SMG × ae.

That makes it a 45°-class face mill, the most common indexable, and the fz is already printed per cutter, so the full chain is maker-printed with no derived correction. The speed and feed rows are **already loaded** (`seco-mill-r220-43-05/07.json`: 699 conds for -07, of which 36 are insert rows and 663 are vc rows). The build adds about **7 body records** (3 × -07W, ~4 × -05) and the UI/calc plumbing. Next would be Seco R220.53 shoulder (p.149) and R220.29, then other brands one at a time.

## 6. Test plan
1. `validate.mjs`, `test.mjs`, `validate-machines.mjs`, `build-index` stay green. New unit tests: RPM/IPM at each body, z override, byWoc column pick, ap warning, drill hard stop.
2. **Before/after proof:** dump every existing (tool, condition, material, Ø) → SFM/RPM/IPM output with the feature flag off and on. The diff must be empty for all non-indexable records and for indexable records when no body is picked.
3. Spot checks: 5 rows (P1, M2, K1, N1, S1) against the printed pages and against Seco's Suggest/My Pages calculator for the same insert, grade and Dc. Recorded with screenshots in /workspace/shots/indexable/.
4. Kill switch: `INDEXABLE=false` hides the new rows and restores today's behavior.
5. Phone check at 390×844, then Nathaniel tests before any more brands.

## 7. Risks and open questions for Nathaniel
- Each body's rpm is printed as the body max. Do you want it as an extra cap below the machine max? (I'd say yes.)
- Seco data comes from a distributor-hosted PDF (2023). Do we accept that or need seco.com's copy?
- Sandvik 880 drill rows have no page cited. They need a page before the drill hard stop goes live.
- Many brands print fz per insert but no body table in the same document, so those cutters would stay "pick Dc and z yourself" until bodies are loaded.
- Entering-angle correction factors aren't printed in the Seco Navigator text I searched. Other makers (Sandvik hex tables) may need their own `fzCorrection` source.
