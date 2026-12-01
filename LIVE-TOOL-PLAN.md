# Live tooling on lathe turrets: plan (items 2 + 2a). Plan only, no code yet.

## What exists today
- The saved profile (localStorage `machines`, saved in app.js `mSave`) is `{name, type, rpm, hp, thrIpm, preset?, source?, user?}`. The types are mill, lathe, mill-turn, swiss, grinder, manual-*.
- The Mill/Drill pickers hide lathe/swiss profiles (`machines()` filter). Only mill-turn shows in every mode.
- `compute()`/`drill()` cap RPM at `maxRpm`. `compute()` cuts feed to `maxHp`. There is no torque check anywhere.
- In the builder presets (data/machines, validate-machines.mjs), every model already has `"live_tool": null`, and the validator does not check it. Four sourced presets list a live spindle as a `spindles[]` option: Okuma "M-spindle (live tool)", 6000 rpm / 7.1 kW peak; two DN/Haas "BMT … live tool" options; Citizen "Rotary tool (live)".

## 1. Profile fields (all blank/null until the user types them from their manual)
`live: {rpm, hp, torqueNm, holder: 'axial'|'radial'|'both'|null}`. These are only shown when the type is lathe, swiss or mill-turn. The form gets one "Live tooling" checkbox and four inputs. Nothing is prefilled. No invented specs: an empty field means no limit and no warning. Torque is entered in N·m or ft·lb (the unit is stored).

## 2. Clamping (Mill and Drill cards)
- If a lathe-type profile has `live` set, it appears in the Mill/Drill pickers labelled "(live tooling)".
- **RPM:** `maxRpm = live.rpm`. The existing cap is reused, and the label becomes "capped at live-tool max RPM (YOUR VALUE)".
- **Power:** `maxHp = live.hp`, through the existing HP feed cut. The label says "live-tool HP".
- **Holder:** if the chosen operation needs a holder the profile doesn't have, show an info line only (e.g. a radial-only holder for a face drill). It never blocks.

## 3. Torque warning (only when the user entered torqueNm)
Torque needed (N·m) = 9549 × kW / RPM, with kW from the existing power estimate. Warn in red when it is over the entered torque: "needs ~X N·m at N RPM, your live tool max Y N·m (DERIVED)". It does not change the numbers. If no torque was entered, show nothing.

## 4. IPR on Mill (2a)
Shown only when the selected profile is lathe-type and has live tooling. Card "IPR" = printed chip load × flutes, labelled DERIVED (printed chip load × Z), with the IPM card directly under it. In metric it shows mm/rev. On mill profiles nothing changes.

## 5. Files and tests touched
- **app.js:** machine form, `machines()` filter, `mSave`, `applyMachine`, Mill/Drill cards.
- **index.html:** form fields.
- **recall.js:** `upsertMachine`/`dedupeMachines` keep `live`.
- **calc.js:** new pure `torqueNeed()` and `iprFromFz()`. `compute()` is unchanged.
- **test.mjs:** asserts for the new helpers, a dedupe round-trip with `live`, and that the old profiles without `live` load unchanged.
- **No data/machines edits** and no validator change unless Q1 is a yes.

## 6. Commits (one per change; r3 after each; index + cache commit last)
1. Profile fields, save/dedupe, tests.
2. Picker filter and RPM/HP clamp from `live`.
3. Torque warning, with a test.
4. Mill IPR card (2a).
5. Kill switch `?live=0`: hides the fields and ignores `live` everywhere, and the app behaves exactly as today. The switch goes in with commit 1 and is wired up as each part lands.
6. index + cache, then push.

## 7. Proof (390px screenshots, /workspace/shots/ui/live/)
- Lathe profile with no live fields: Mill picker unchanged.
- Live 6000 rpm: RPM capped, label shown.
- HP cut.
- Torque warning at low RPM / big cutter; no warning when torque is blank.
- IPR card above IPM; metric version.
- `?live=0` matches today's screenshots.
- A mill profile shows no IPR.

## Open questions for Nathaniel
1. Prefill live RPM/kW from the 4 sourced builder presets (marked "builder spec"), or always leave them blank for you to type?
2. Torque: is one value at max RPM fine, or does your manual give a torque curve / low-speed rating?
3. If a turret has both axial and radial holders, do they have different RPM limits on your machine?
4. Should a lathe without live tooling disappear from Mill/Drill (today's behaviour), or show greyed out?
