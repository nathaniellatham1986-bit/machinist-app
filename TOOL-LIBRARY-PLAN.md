# Tool library expansion plan (read-only, 2026-10-27; untracked)
Source: data/index.json (1156 files, 3145 tools). ISO letters = groups with any manufacturer data (`*`=generic, O=other/plastics). Ø range = published tool sizes, inches.

## Coverage by brand
| Brand | Tools | mill | drill | tap | turn* | bore | ISO | Ø in |
|---|---|---|---|---|---|---|---|---|
| Harvey Tool | 663 | 644 | 19 | – | – | – | HMNPS | .015–4.00 |
| Iscar | 469 | 96 | 142 | 12 | 213 | 6 | HKMNPS | .032–11.5 |
| OSG | 307 | 86 | 43 | 178 | – | – | HKMNPS | .001–3.00 |
| Fraisa | 269 | 269 | – | – | – | – | HKMNPS | .004–3.15 |
| Seco | 265 | 171 | 25 | – | 69 | – | HKMNPS | .004–1.97 |
| Guhring | 155 | 26 | 128 | 1 | – | – | HKMNPS | .004–1.61 |
| Walter | 148 | 10 | 61 | 3 | 74 | – | HKMNPS | .024–.98 |
| Tungaloy | 141 | 42 | 19 | – | 79 | 1 | HKMNPS | (no sizes) |
| Sandvik Coromant | 115 | 4 | 60 | – | 51 | – | HKMNPS | .25–2.36 |
| Mitsubishi | 87 | 46 | 4 | – | 37 | – | HKMNPS | .008–.98 |
| Kennametal | 86 | 7 | 7 | – | 72 | – | HKMNPS | .079–.98 |
| Kyocera SGS | 80 | 59 | 21 | – | – | – | HKMNPS | .016–1.00 |
| Dormer Pramet | 54 | 54 | – | – | – | – | KMNPS | .039–.98 |
| Emuge | 51 | 50 | – | 1 | – | – | HKMNPS | .118–1.00 |
| Helical | 43 | 43 | – | – | – | – | KMNPS | .063–1.00 |
| Kyocera | 37 | 22 | 8 | – | 7 | – | HKMNPS | .315–1.57 |
| Sumitomo | 29 | 3 | 10 | – | 16 | – | HKMNPS | .039–.79 |
| Allied | 22 | 5 | 8 | – | – | 9 | HKMNPS | .055–4.00 |
| Korloy 21 · Kodiak 20 · Union Tool 19 (H only) · MAPAL 14 · YG-1 14 (11 mill/2 drill/1 tap) · Garr 7 · M.A. Ford 7 · Lakeshore 6 · Carmex 5 · Nachi 4 (drill) · Data Flute 3 · Ingersoll 2 · Hertel 1 | | | | | | | | |
\*turn includes turn/groove/part/thread inserts (about 120 grooving/parting rows, about 15 threading rows, mostly Iscar/Kennametal/Tungaloy). Thread milling sits under mill (Carmex, Emuge, Harvey).

## Biggest gaps
- **Not loaded at all:** Widia, Niagara (Seco-owned), Vargus/Vardex, Accupro (MSC house brand), Titan, Alpha, Allied tap/thread lines.
- **Taps:** almost everything is OSG (178). Emuge 1, Guhring 1, YG-1 1, Walter 3, and no Kennametal, Nachi, Widia, Iscar beyond 12.
- **Kennametal / Sandvik solid round tools:** mill 7 and 4 tools. Most of their US end-mill/drill volume is missing.
- **YG-1, Garr, M.A. Ford, Nachi, Carmex:** common US shop brands with fewer than 15 tools each.
- **Sizes:** most brands stop at about 1.00 in. Few published sizes above 1 in except Harvey, OSG and Fraisa. Tungaloy has none.
- **Material:** Dormer, Helical and Kodiak have no H. Union Tool is H only. Korloy has no N/S.
- **Known open items:** Seco Perfomax + threading (needs a Seco-hosted catalog); Sandvik 390 and Mitsubishi full insert codes; Sandvik 880 sizes 1.2–1.65 in; Iscar part-off speeds.

## Public data availability (quick check, not exhaustive)
| Brand | SFM + chip load public? | Source / terms note |
|---|---|---|
| Niagara | Yes: full inch tables (vc, fz by Ø, SMG group) | Seco iPaper catalog 2023, ipaper.ipapercms.dk/secotools/us-catalogs/navigator-niagara-cutter-solid-milling-catalog-2023. Manufacturer-hosted, page-cited. |
| Vargus/Vardex | Yes: thread-mill Vc + mm/tooth by material group | cdn.vargus.com/productDownloadableItems/TM Solid Cutting Speeds.pdf; vargus-2024 catalog on cdn.vargus.com |
| YG-1 | Yes: per-series SFM/IPT by Ø | yg1usa.com/downloads/...Speed_and_Feed_Charts.pdf + speed_data.asp pages |
| Seco Perfomax/threading | Needs Seco catalog (iPaper same host as Niagara) | open item |
| Kennametal, Sandvik, Widia, Emuge, Guhring, Nachi, Garr, Accupro, Titan, Alpha | Not checked this pass (budget). Kennametal/Sandvik/Widia/Emuge/Guhring publish catalog PDFs. Accupro/Titan/Alpha are distributor or house brands, likely thin data. | check before scheduling |
Terms: use manufacturer-hosted PDFs only (as now), cite page, no redistribution of PDFs. Distributor mirrors (cuttingtoolschicago, carbide3d) only to locate the official copy.

## Ranked first batch (small budget)
| # | Load | Types × ISO | Est. work | Source | Risk |
|---|---|---|---|---|---|
| 1 | **Niagara solid end mills** (new brand) | mill × P M K N S H | about 30–60 series, inch Ø 1/8–1 in; 1–2 sessions | Seco iPaper 2023 (above) | Low: clean inch tables, same SMG format as existing Seco parser |
| 2 | **YG-1 end mills + taps** | mill, tap × PMKNSH | about 40 series; 1–2 sessions | yg1usa.com PDFs | Low–med: per-series pages, formats vary |
| 3 | **Vargus thread mills / threading inserts** | mill(thread), turn/thread × all | about 10–20 tools, 1 session | cdn.vargus.com | Med: metric ranges (Vc min–max) and need "range" handling, not single SFM |
| 4 | **Seco Perfomax drills + Seco threading** (open item) | drill, turn/thread × PMKNSH | 1 session once the iPaper page is found | Seco iPaper (same host as #1) | Med: locating pages |
| 5 | **Emuge or Guhring taps** | tap × PMKNSH | about 20–40 rows; 1–2 sessions | check catalog first | Med: not verified this pass |

**Do first: #1 Niagara.** It's a new, common US brand, and the data is a manufacturer-hosted inch table with SFM and fz per diameter across all six ISO groups. It also matches the Seco material-group mapping the loader already handles, so it's the most rows for the least effort and risk. It also puts the Seco iPaper host in front of us for #4.
