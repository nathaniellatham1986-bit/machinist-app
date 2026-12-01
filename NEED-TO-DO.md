# Need-to-do list (2026-10-29)
Approved = Nathaniel said go. Parked = not approved.

## New (asked Oct 29)
1. Indexable cutters (shell/face mills, high feed, round insert, indexable drills): body = type, dia, teeth installed (he enters), entering angle; insert = maker grade + chipbreaker; maker-cited numbers; chip thinning by entering angle; drill depth is a hard stop. All brands, not just the shop's. NOT started.
2. Live tooling on lathe turrets (milling/drilling): machine profile gets live-tool max RPM, HP/torque, axial/radial holder; blank until user enters from manual; caps RPM/power. NOT started.
   2a. (ME spec, Oct 30) On Mill, show IPR (printed chip load x flutes, marked DERIVED) only when the machine profile is a lathe with live tooling; IPM stays directly under it. Clamp speed to live-tool max RPM and torque from the profile. Builds with item 2, not before. Awaiting Nathaniel go on live-tool order.

## Data (in progress, approved)
3. Finish real-tag pass on everyday tools (substrate, flutes, coating, end shape): done Guhring, OSG, Harvey, Fraisa, Seco, Iscar, Kyocera SGS, Walter, Dormer Pramet, Emuge, Helical. Left: Mitsubishi (32), rest of Seco/OSG/Guhring where not printed, Iscar tap flute/hole codes, other brands.
4. Fix tagger bug: "4-5 flutes" read as 5.
5. Taps: cut/form, flute style, hole type tags; thin cells (taps 3-5 brands).
6. Purple rung 3 fallback, after tags exist, with agreed guards, kill switch, before/after proof. Taps excluded until tags.

## Open fixes
7. Iscar Part-off has no speed data; "feed only/speed only" label miss on Iscar Part-off and Kennametal/Kyocera Turn.
8. Sandvik 390 / Mitsubishi full insert codes so MSC search matches; Sandvik 880 sizes 1.2-1.65in.
9. REVIEW3 items 13-15.

## Library expansion
10. Tool library: next brands after Niagara/Accupro (YG-1, Vargus, Seco Perfomax, threading) - needs his approval per batch; machines after tooling.

## Parked (not approved)
11. Rung 4 generic table; "what I have" picker; loosened borrowed estimate; real separate stainless grades with sourced hardness; monetization/affiliates (research in AFFILIATE-RESEARCH.md).

## Added from Manufacturing Engineer's list (not yet approved by Nathaniel)
12. Split lumped materials (e.g. "Stainless, austenitic 304/316") into real grades, only where a maker's own table prints the grade, with sourced hardness.
13. Review 3: Bore tab, materials by name, one-screen quick path.
14. Sandvik CoroDrill 880 and Seco data loads (see 8, 10).

## Logged Oct 29 (not approved to build)
15. Insert grade pick/warn: when a tool has insert grades (e.g. Allied T-A carbide inserts, 15/16" dia, 1010/1020 shows 300 SFM / 0.0130 from grade C5 for ISO P; Nathaniel runs C2/AM300), let the user pick the grade, or show the grade the number applies to on the main card and warn when it differs from the insert in hand. Numbers unchanged. (From Manufacturing Engineer, Nathaniel's live-app finding.)
16. Source links: ~440 records still lack a verified printed page (osg-tap 155, guhring-drill-ipr-v2 119, 158 PDF links with no page across Dormer/Emuge/Kennametal/Seco/Guhring/Sandvik/Iscar/Kyocera, iscar-turn 6). One commit per brand, no guessing. Sandvik 880 needs page cites before the drill hard stop.
17. DONE Nov 23 (PR #16, fs-7ee9292623): 148 OSG Vol1 mill records fixed. LEFT: OSG drill catalog p.314-354 column shifts; osg-mill-carbide-wxl 0.015in row at 2290 RPM unchecked. Original: OSG data errors found in link audit: p.1347 (4 records stored SFM 20, OSG prints 360-425); p.331 micro drills (2 records, feeds keyed to wrong diameters).
18. (ME claim, VERIFY against Allied A30-TAS before acting) Gen2 T-A (AM300) rows on A30:113-114 may list grade C1 for every ISO P row and C2 only for ISO S/M/K/N and wear plate; C5 is T-A only. Our Gen2 low-carbon note may be wrong about the grade; Nathaniel's Gen2 insert is C2/AM300, so steel numbers may not apply to it. Wanted: show the row's grade on the main card and warn on mismatch. Not approved to build; check the PDF first.
19. (ME + Nathaniel question, Oct 30) Mill card: show the chip load actually used for IPM inside the Feed IPM box, e.g. 'Using 0.0064 in/t (thinning +15%, stickout -37%)', keep catalog 0.0087 as the source line. Card change; NOT started, awaiting Nathaniel go.
