# Tag coverage — everyday-material cells (untracked, 2026-10-28)

Cells: 1018 p-mild, 4140-ann, 4140-ht, ss304, ss17-4ph, al6061 (no 316 material exists in materials.json). Kinds: end mill, drill, tap. Counts are tools feeding at least one cell, measured BEFORE the Iscar commit fd35cda.

| Rank | Brand | Feeding tools | Untagged | EM/DR/TAP | No substrate | No flutes | No coating | EM no end shape | Tap no cut/form, flute, hole | Maker prints substrate in text? |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Seco | 125 | 81 | 105/20/0 | 81 | 109 | 125 | 90 | 0/0/0 | Partly: Jabro/Feedmax titles (done in 53c1fc6); remaining 81 not printed in fetched sources |
| 2 | Iscar | 77 | 77 | 17/49/11 | 77 | 77 | 77 | 17 | 11/11/11 | Yes: user-guide titles "Solid Carbide…", tap header "HSS-E". Indexable/BTA heads: no. TAGGED fd35cda |
| 3 | Kyocera SGS | 66 | 66 | 48/18/0 | 66 | 66 | 66 | 48 | 0/0/0 | Yes in record titles (dry run: 71 substrate, 18 flutes) — next candidate |
| 4 | Walter | 65 | 65 | 1/61/3 | 65 | 65 | 65 | 1 | 3/3/3 | Yes in record titles (dry run: 67 substrate) |
| 5 | OSG | 294 | 60 | 78/40/176 | 97 | 231 | 186 | 60 | 52/68/176 | Done 392ff21; rest not printed |
| 6 | Dormer Pramet | 51 | 51 | 51/0/0 | 51 | 51 | 51 | 51 | 0/0/0 | Yes in record titles (dry run: 51 substrate, 46 flutes) |
| 7 | Emuge | 48 | 48 | 47/0/1 | 48 | 48 | 48 | 47 | 1/1/1 | Yes in record titles (dry run: 47 substrate, 13 end shape) |
| 8 | Helical Solutions | 39 | 39 | 39/0/0 | 39 | 39 | 39 | 39 | 0/0/0 | Yes, carbide-only maker; titles print it (dry run: 43) |
| 9 | Mitsubishi Materials | 32 | 32 | 28/4/0 | 32 | 32 | 32 | 28 | 0/0/0 | Yes: C010A solid end mill pages print CARBIDE + "N flute" title; drill pages "DRILLING (SOLID CARBIDE)". TAGGED e09c756 |
| 10 | Guhring | 153 | 31 | 26/126/1 | 36 | 153 | 65 | 23 | 1/1/1 | Done 978a5f5; rest not printed |
| 11 | Niagara Cutter | 24 | 24 | 24/0/0 | 24 | 24 | 24 | 24 | 0/0/0 | |
| 12 | Korloy | 21 | 21 | 21/0/0 | 21 | 21 | 21 | 21 | 0/0/0 | |
| 13 | Kodiak Cutting Tools | 19 | 19 | 14/5/0 | 19 | 19 | 19 | 14 | 0/0/0 | |
| 14 | Tungaloy | 16 | 16 | 1/15/0 | 16 | 16 | 16 | 1 | 0/0/0 | |
| 15 | Accupro | 15 | 15 | 3/9/3 | 15 | 15 | 15 | 3 | 3/3/3 | |
| 16 | Harvey Tool | 457 | 12 | 448/9/0 | 109 | 420 | 453 | 61 | 0/0/0 | |
| 17 | YG-1 | 12 | 12 | 11/0/1 | 12 | 12 | 12 | 11 | 1/1/1 | |
| 18 | Fraisa | 204 | 11 | 204/0/0 | 204 | 33 | 204 | 19 | 0/0/0 | |
| 19 | MAPAL | 11 | 11 | 11/0/0 | 11 | 11 | 11 | 11 | 0/0/0 | |
| 20 | Kennametal | 7 | 7 | 6/1/0 | 7 | 7 | 7 | 6 | 0/0/0 | |
| 21 | M.A. Ford | 7 | 7 | 7/0/0 | 7 | 7 | 7 | 7 | 0/0/0 | |
| 22 | Garr Tool | 6 | 6 | 6/0/0 | 6 | 6 | 6 | 6 | 0/0/0 | |
| 23 | Carmex | 5 | 5 | 5/0/0 | 5 | 5 | 5 | 5 | 0/0/0 | |
| 24 | Kyocera | 5 | 5 | 5/0/0 | 5 | 5 | 5 | 5 | 0/0/0 | |
| 25 | Lakeshore Carbide | 5 | 5 | 5/0/0 | 5 | 5 | 5 | 5 | 0/0/0 | |
| 26 | Sumitomo Electric Hardmetal | 5 | 5 | 0/5/0 | 5 | 5 | 5 | 0 | 0/0/0 | |
| 27 | Nachi | 4 | 4 | 0/4/0 | 4 | 4 | 4 | 0 | 0/0/0 | |
| 28 | Allied | 2 | 2 | 0/2/0 | 2 | 2 | 2 | 0 | 0/0/0 | |
| 29 | Sandvik Coromant | 2 | 2 | 1/1/0 | 2 | 2 | 2 | 1 | 0/0/0 | |
| 30 | Data Flute | 1 | 1 | 1/0/0 | 1 | 1 | 1 | 1 | 0/0/0 | |
| 31 | Hertel | 1 | 1 | 1/0/0 | 1 | 1 | 1 | 1 | 0/0/0 | |


After fd35cda: Iscar untagged 77 → 34 (remaining: indexable/exchangeable-head and BTA drills, whose titles don't print a substrate).

After e09c756 (2026-11-01, tagger counts 33 feeding tools): Mitsubishi tagged 31/33. Substrate 31 (27 end mills + 4 drills), flutes 26, end shape 8 (bull, from printed "Corner radius" titles), coating 0.
Still blank: the 2 untagged feeding tools are indexable cutters (VPX200/300 deep shoulder, WSF406W), which print no substrate. Flutes are blank on VFSFPR (prints "3 ─ 4 flute") and on the 4 drills (no count printed). Square end shape is blank because the title just says "End mill" (the square tab is only a side-index graphic). Coating is blank because the catalog prints Impact/Smart Miracle brand names or grade codes (DP1020, DP7020, VP15TF), with no chemistry. DFC4JC (CVD diamond) feeds no everyday cell.
Tagger fix d358eef: "4-5 flutes" ranges now stay blank. Re-running all tagged brands with the old and new tagger differs only on Emuge TOP-Cut Long length (4-5 flutes), which the committed data already leaves blank.

## Pass 2026-11-01 (remaining brands; commits local, not pushed)
| Brand | Tagged | Commit | Left blank / why |
|---|---|---|---|
| Kyocera SGS (pending OK) | 4 (flutes) | 8b9644f | — |
| Emuge additions | 0 | — | rejected: end shape titles say "Regular and Corner Radius" (both); TIN tap record mixes CW483000 + CW483100 TIN |
| Niagara | 23 | c9c3b52 | substrate not in titles |
| Korloy | 21 | ed1aea8 | flutes/coating/end not printed in title |
| Kodiak | 19 | b73ca61 | Terminator AlTiN dropped (record split by coating note, not a product title) |
| Tungaloy | 2 | 2797e1a | 17 titles print no spec words |
| Accupro | 0 | — | no printed spec words; needs ext from maker pages |
| YG-1 | 12 | a9ea3e7 | ALU-POWER "uncoated" dropped (record covers coated + uncoated) |
| MAPAL | 0 | — | needs ext |
| Kennametal | 7 | 81fb19d | GOmill PRO end shape blank (square and ball both) |
| M.A. Ford | 0 | — | needs ext |
| Garr | 6 | d6c78d3 | flutes not printed |
| Carmex | 4 | fcab366 | substrate blank (only in section name) |
| Kyocera | 0 | — | needs ext |
| Lakeshore | 1 | 1d8a287 | Feed-Max AlTiN dropped (unverified) |
| Sumitomo | 6 | 9b56962 | — |
| Nachi | 4 | bf50675 | — |
| Allied | 5 | ce02e1e | "TiN or AM200" coating dropped (two options) |
| Sandvik | 1 | f02641d | — |
| Data Flute | 0 | — | needs ext |
| Hertel | 1 | 17f71fb | "uncoated baseline" dropped (our wording) |

## Spot check (2026-11-01) — removals
Tags removed because they couldn't be confirmed on the cited page:
- Korloy: all 21 (CARBIDE is printed only on product pages, not the cited condition pages)
- Kennametal: 8 Fall 2025 tags across 3 files (2020 HARVI I TE kept)
- YG-1: substrate plus V7/ALU-POWER/INOX tags (only the PM60 flute counts kept)
- Sumitomo 6, Nachi 4, Tungaloy 2: not on the cited page
- Garr 6 (image-only PDF), Carmex 5 (HTTP 503): couldn't open
- Niagara: 20 end-shape tags (flute counts kept)
Confirmed: SGS 4/4, Kodiak, Lakeshore, Allied, Hertel, Sandvik, Niagara flutes. 59 tools still tagged.

## Tap tags (item 5)
- OSG: 43 tools cut + flute style from the printed SPIRAL FLUTE / SPIRAL POINT / STRAIGHT FLUTE icons (Vol1 #page=N). Unlabeled: 16610, 10053, 10056, 10057, 11057, 240, S110, 108G, 109.
- Iscar: 5 spiral flute where p.409 prints R40° (legend p.408 "flute hand and angle").
- Guhring 3909: cut ("cut taps" printed).
- Hole type: none. Emuge, Walter, Accupro, YG-1 INOX: nothing printed / mixed.
