# OSG SFM check (read-only, no fixes)

Generated 2026-10-29 (CT). Worked-back SFM = median over printed inch rows of pi x D(in) x RPM / 12. Flagged when outside the stored speed by more than 10%. Source: OSG Tooling Solutions Vol.1 PDF, page = PDF page. p.1347 and p.1349 already fixed (7af8df5, 97a67d0). Reasons are likely causes from the page text, not confirmed.

Total flagged records: 51

## p.1353

Page SFM lines: `Cutting Speed 600 ~ 1500 SFM 600 ~ 1500 SFM 300 ~ 900 SFM` / `Cutting Speed 800 ~ 2200 SFM 800 ~ 2200 SFM 600 ~ 1200 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| Slotting 1, column 1 | Slotting · Aluminum Alloys, Magnesium Alloys Aluminum Alloy Casting AC | 1500 | 1198 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |
| Slotting 1, column 1 | Slotting · Aluminum Alloys, Magnesium Alloys Aluminum Alloy Casting AC | 1500 | 1198 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |
| Slotting 1, column 3 | Slotting · Copper Alloy C1100 | 900 | 599 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |
| Slotting 1, column 3 | Slotting · Copper Alloy C1100 | 900 | 599 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |
| Side Milling 2, column 1 | Side Milling · Aluminum Alloys, Magnesium Alloys Aluminum Alloy Castin | 2200 | 1694 | RPM cap: 7/15 rows at 25,000 rpm pull the median down |
| Side Milling 2, column 1 | Side Milling · Aluminum Alloys, Magnesium Alloys Aluminum Alloy Castin | 2200 | 1694 | RPM cap: 7/15 rows at 25,000 rpm pull the median down |
| Side Milling 2, column 3 | Side Milling · MILLING Copper Alloy C1100 | 1200 | 899 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |
| Side Milling 2, column 3 | Side Milling · MILLING Copper Alloy C1100 | 1200 | 899 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |

## p.1368

Page SFM lines: `Cutting Speed 974 SFM 250 SFM 172 SFM 153 SFM` / `Cutting Speed 1,627 SFM 1,231 SFM 803 SFM 482 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| High Speed Light Milling 2, column 1 | High Speed Light Milling · Aluminum Copper Alloy 5/16≤D | 627 | 1609 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |
| High Speed Light Milling 2, column 2 | High Speed Light Milling · Cast Iron, Carbon Steel, Alloy Steels, Stai | 231 | 1231 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |
| High Speed Light Milling 2, column 2 | High Speed Light Milling · Cast Iron, Carbon Steel, Alloy Steels, Stai | 231 | 1231 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |
| High Speed Light Milling 2, column 2 | High Speed Light Milling · Cast Iron, Carbon Steel, Alloy Steels, Stai | 231 | 1231 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |

## p.1388

Page SFM lines: `Cutting 600 - 1,700 SFM 600 - 1,700 SFM 400 - 1,200 SFM Cutting 400 - 1,300 SFM 400 - 1,300 SFM 240 - 800 SFM` / `Cutting 350 SFM 350 SFM 200 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| Side Milling 1, column 1 | Side Milling · Aluminum Alloy A6061, A7075 Ar = 0.2xD | 700 | 1154 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |
| Side Milling 1, column 2 | Side Milling · Aluminum Alloy Casting | 700 | 1154 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |
| Side Milling 1, column 3 | Side Milling · Slotting Copper Alloy Work C1100 Ar = 0.1xD | 200 | 803 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |
| Side Milling 1, column 4 | Side Milling · Aluminum Alloy A6061, A7075 | 300 | 851 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |
| Side Milling 1, column 5 | Side Milling · Aluminum Alloy Casting | 300 | 851 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |

## p.1396

Page SFM lines: `Cutting 1,310 SFM 1,150 SFM 820 SFM 490 SFM 260 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| High Speed Light Milling (Fractional) 1, column 1 | High Speed Light Milling (Fractional) · Mild Steels Carbon Steels 5/8≤ | 310 | 1296 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |
| High Speed Light Milling (Fractional) 1, column 2 | High Speed Light Milling (Fractional) · Alloy Steels Tool Steels Ti Al | 150 | 1139 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |

## p.1436

Page SFM lines: `Cutting 396 SFM 294 SFM 258 SFM 192 SFM 156 SFM 96 SFM` / `Cutting 1,560 SFM 1,380 SFM 960 SFM 600 SFM 310 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| High Speed Light Milling 2, column 1 | High Speed Light Milling · Carbon Steels 1045, 1055 Speed Feed · <20 H | 560 | 1554 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |
| High Speed Light Milling 2, column 2 | High Speed Light Milling · Alloy Steels 4140, 4340 Speed Feed · 20-30  | 380 | 1374 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |

## p.1449

Page SFM lines: `Cutting Speed Standard 258-598 SFM 258-495 SFM 196-397 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| Standard Milling 1, column 2 | Standard Milling · Hardened Steels Speed Feed · 50-60 HRC | 258-495 | 9527 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |
| Standard Milling 1, column 2 | Standard Milling · Hardened Steels Speed Feed · 50-60 HRC | 258-495 | 9527 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |

## p.1450

Page SFM lines: `Cutting Speed Standard 155-361 SFM 155-309 SFM 119-240 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| Standard Milling 1, column 2 | Standard Milling · Hardened Steels Speed Feed · 50-60 HRC | 155-309 | 5841 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |
| Standard Milling 1, column 2 | Standard Milling · Hardened Steels Speed Feed · 50-60 HRC | 155-309 | 5841 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |

## p.1459

Page SFM lines: `Cutting 1,310 SFM 1,150 SFM 820 SFM 490 SFM 260 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| High Speed Light Milling (Fractional) 1, column 1 | High Speed Light Milling (Fractional) · Mild Steels Carbon Steels 5/8< | 310 | 1309 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |
| High Speed Light Milling (Fractional) 1, column 2 | High Speed Light Milling (Fractional) · Alloy Steels Tool Steels Ti Al | 150 | 1149 | Stored speed is printed on page but RPM rows give higher; record may be paired with the wrong column/table |

## p.1484

Page SFM lines: `Cutting 400 SFM 330 SFM 300 SFM 240 SFM 160 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| Slotting 1, column 1 | Slotting · Mild Steels Carbon Steels Cast Iron Speed Feed · <20 HRC | 400 | 7854 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |
| Slotting 1, column 1 | Slotting · Mild Steels Carbon Steels Cast Iron Speed Feed · <20 HRC | 400 | 7854 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |
| Slotting 1, column 2 | Slotting · Alloy Steels Tool Steels Speed Feed · 20-30 HRC | 330 | 7854 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |
| Slotting 1, column 3 | Slotting · Hardened Steels Pre-hardened Steels Speed Feed · 30-38 HRC | 300 | 7620 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |
| Slotting 1, column 3 | Slotting · Hardened Steels Pre-hardened Steels Speed Feed · 30-38 HRC | 300 | 7620 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |
| Slotting 1, column 4 | Slotting · Stainless Steels Hardened Steels Speed Feed · 38-45 HRC | 240 | 6096 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |
| Slotting 1, column 4 | Slotting · Stainless Steels Hardened Steels Speed Feed · 38-45 HRC | 240 | 6096 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |
| Slotting 1, column 4 | Slotting · Stainless Steels Hardened Steels Speed Feed · 38-45 HRC | 240 | 6096 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |
| Slotting 1, column 5 | Slotting · Hardened Steels Speed Feed · 45-55 HRC | 160 | 4064 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |
| Slotting 1, column 5 | Slotting · Hardened Steels Speed Feed · 45-55 HRC | 160 | 4064 | Worked-back is impossible; diameter keys likely mm stored as inch (or wrong unit) |

## p.1498

Page SFM lines: `Cutting 951 SFM 820 SFM 722 SFM 574 SFM 574 SFM 394 SFM` / `Cutting 951 SFM 820 SFM 722 SFM 574 SFM 574 SFM 394 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| High Speed Light Milling (Fractional) 1, column 1 | High Speed Light Milling (Fractional) · Mild Steels Carbon Steels Cast | 951 | 614 | RPM cap: 4/5 rows at 25,000 rpm pull the median down |
| High Speed Light Milling (Fractional) 1, column 1 | High Speed Light Milling (Fractional) · Mild Steels Carbon Steels Cast | 951 | 614 | RPM cap: 4/5 rows at 25,000 rpm pull the median down |
| High Speed Light Milling (Fractional) 1, column 2 | High Speed Light Milling (Fractional) · Alloy Steels Tool Steels Ti Al | 820 | 614 | RPM cap: 4/5 rows at 25,000 rpm pull the median down |
| High Speed Light Milling (Fractional) 1, column 3 | High Speed Light Milling (Fractional) · Hardened Steels Pre-hardened S | 722 | 614 | RPM cap: 3/5 rows at 25,000 rpm pull the median down |
| High Speed Light Milling (Fractional) 1, column 3 | High Speed Light Milling (Fractional) · Hardened Steels Pre-hardened S | 722 | 614 | RPM cap: 3/5 rows at 25,000 rpm pull the median down |

## p.1500

Page SFM lines: `Cutting 980 SFM 850 SFM 740 SFM 590 SFM 590 SFM 410 SFM` / `Cutting 980 SFM 850 SFM 740 SFM 590 SFM 590 SFM 410 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| High Speed Light Milling (Fractional) 1, column 1 | High Speed Light Milling (Fractional) · Mild Steels Carbon Steels Cast | 980 | 849 | RPM cap: 2/5 rows at 25,000 rpm pull the median down |
| High Speed Light Milling (Fractional) 1, column 1 | High Speed Light Milling (Fractional) · Mild Steels Carbon Steels Cast | 980 | 849 | RPM cap: 2/5 rows at 25,000 rpm pull the median down |

## p.1511

Page SFM lines: `Cutting 80-120 SFM 60-80 SFM 45-60 SFM 25-45 SFM 16-32 SFM 150-400 SFM` / `Cutting 80-120 SFM 60-80 SFM 45-60 SFM 10 - 20 SFM 8-15 SFM 150-350 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| Slotting 2, column 5 | Slotting · Heat Resistant High Alloys Austenitic Alloys Nickel Base Al | 15 | 10 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |

## p.1512

Page SFM lines: `Cutting 130-150 SFM 105-120 SFM 65-80 SFM 20-50 SFM 15-20 SFM 400-590 SFM` / `Cutting 80-120 SFM 60-80 SFM 45-60 SFM 25-45 SFM 8-20 SFM 150-350 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| Slotting 2, column 5 | Slotting · High Carbon Steel Titanium Alloys High Strength Stainless S | 20 | 14 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |
| Slotting 2, column 5 | Slotting · High Carbon Steel Titanium Alloys High Strength Stainless S | 20 | 14 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |
| Slotting 2, column 5 | Slotting · High Carbon Steel Titanium Alloys High Strength Stainless S | 20 | 14 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |

## p.1513

Page SFM lines: `Cutting 130-165 SFM 105-125 SFM 65-80 SFM 20-50 SFM 15-20 SFM 400-590 SFM` / `Cutting 80-120 SFM 60-80 SFM 45-60 SFM 8 - 15 SFM 5 - 10 SFM 150-350 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| Slotting 2, column 4 | Slotting · Heat Resistant High Alloys Austenitic Alloys Nickel Base Al | 15 | 12 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |
| Slotting 2, column 5 | Slotting · Heat Resistant High Alloys Austenitic Alloys Nickel Base Al | 10 | 7 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |

## p.1514

Page SFM lines: `Cutting 80-120 SFM 60-80 SFM 45-60 SFM 25-45 SFM 15-20 SFM 150-350 SFM` / `Cutting 80-120 SFM 60-80 SFM 45-60 SFM 25-45 SFM 5 - 12 SFM 150-350 SFM`

| Table | Record | Stored SFM | Worked-back | Likely reason |
|---|---|---|---|---|
| Slotting 2, column 5 | Slotting · Heat Resistant High Alloys Austentitic Alloys Nickel Base A | 12 | 9 | RPM rows give lower; possible column shift or a different speed basis (e.g. D-dependent speed) |

## Side note

- p.1349 High Speed Milling 1, column 1: the printed 1" row (3,763 rpm, 225.8 in/min) is stored under key 0.0394 (1 mm). mm/inch key collision; not fixed.

## Resolution (2026-10-29, CT)

Fixed: 13 records (comma parse; the page prints the value plainly and the stored value is the part after the comma):
- p.1368: 5028b8e, 4 records (1,627 / 1,231 SFM)
- p.1396: 3d64256, 2 records (1,310 / 1,150 SFM)
- p.1459: 09f09be, 2 records (1,310 / 1,150 SFM)
- p.1436: 4a4baac, 2 records (1,560 / 1,380 SFM)
- p.1388: 2312589, 3 records (Side Milling columns 1-3: 600 - 1,700, 600 - 1,700, 400 - 1,200 SFM)
- Also c2ebcff: p.1349, the printed 1" row moved from key 0.0394 (1 mm) to 1.0000 in 8 records (columns 1 and 4). This was a key fix, not one of the 51.

Left alone: 38 records
- p.1388 Side Milling 1, columns 4-5 (2): the stored 300 looks like "1,300" from the Slotting table printed beside it (400 - 1,300 SFM). The records are labelled Side Milling, so which table they belong to is unclear.
- p.1353 (8): the stored 1,500 / 900 / 2,200 / 1,200 values are printed on the page. The RPM rows give less, either from the 25,000 rpm cap or from a speed that changes with diameter. There is no parse error.
- p.1449, p.1450 (4): the stored SFM is printed on the page. The diameter keys look like mm stored as inches, but the fix would mean rekeying rows. Not plainly an SFM parse error.
- p.1484 (10): same as above. The SFM matches the page, but the diameter keys look like mm read as inches.
- p.1498, p.1500 (7): the stored SFM matches the page. The RPM rows at the 25,000 rpm cap pull the worked-back value down.
- p.1511-1514 (7): the stored value is the top of a printed range (e.g. "8-15 SFM" stored as 15). The worked-back value is still inside or near the range. The range may have been cut short, but the stored number is printed and the column mapping is not certain.

## Resolution 2 (2026-11-23, CT) — branch osg-data-fix, f341f87
Fixed: p.1340-1343 (inch rows read as mm), p.1449/1450/1484 (mm diameters stored as inches), p.1494 (1-1/4" row stored as 1"), p.1348/1349/1353 (1 mm vs 1" key), p.1347 HSM rows added, SFM ranges p.1353 and p.1511-1514, p.1388 cols 4-6 = Slotting, drill p.331 SFM ranges.
Still open: drill catalog column shifts (p.314, 315 and likely others in 314-354; needs its own pass); osg-mill-carbide-wxl (separate PDF) 0.015" row at 2,290 rpm.
