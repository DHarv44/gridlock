# Bayhaven harbor re-audit · Update #603

December 13, 2026 · Priority 7 · [Control build #602](https://github.com/TlKGames/gridlock/commit/a5cc89d1a596a735904d42742f3b4986d75d3e53)

**All ten audited seeds passed.** The previous build placed all 14 premises on seven of them.

| Seed | Premises before | Premises now | Restored |
| --- | ---: | ---: | --- |
| 1337 | 11 | 14 | Bait & Tackle, Chowder Hut and one Net Loft |
| 1344 and 1346 | 9 each | 14 each | Cannery, Cold Store, Boatyard and two Net Lofts per seed |
| 1338–1343 and 1345 | 14 each | 14 each | All retained |

## What changed

On the default map, the market occupied enough frontage to crowd out another shop. The generator now uses surplus hall frontage and pools adjacent ordinary office plots to fit the remaining trades. Shallow blocks can use clear ground behind the waterfront buildings for a second row. New lots are appended after Clover Bend to preserve existing addresses. The four market vans move as a group to fit the wharf.

Net lofts and industrial premises use workshops, the harbormaster has an office and seafood shacks have serving counters. The shops retain their own interiors. Old censuses acquire missing workplace records before staffing begins. Player-owned firms keep their identities and ownership. Newly added counters in older rooms use the regular hiring cycle.

## Verification

- For each seed from 1337 through 1346, all 14 workplaces had jobs, a clear counter and no housing. All 34 outdoor posts had staff across shifts. The four scheduled market vehicles had separate footprints clear of static obstacles. The berth and stall checks passed.
- Fresh-room Sellow listings on all ten seeds offered The Rusty Hook for $55,000, Ship Chandler for $40,000 and Bait & Tackle for $22,000. Each had a staffed shop counter. No purchases were made.
- Compared generated #602 snapshots on 1337, 1344 and 1346 against the updated maps. Existing lot, property, building and interior indexes matched. Applying the workplace repair twice preserved firm IDs and owners without duplicating records.
- TypeScript, production build, server audits and eight selected checks passed. Repeat with `node scripts/test-all.mjs harbour census shop-staff migration economy-continuity speedway prison deliveries`. The historical prison and speedway comparisons exclude later harbor additions, just as they exclude Clover Bend. The harbor check separately compares the maps before and after the additions.
- The full Swiftbox run (`node --import tsx scripts/deliveries.ts`) completed 72/72 businesses and 60/60 sampled homes on seed 1337 from the parked van.

These are automated checks on the specified seeds. In a playtest, visit the wharf during the morning market, inspect the new storefronts and check the Bait & Tackle purchase prompt. Visual appearance, actual driving and every possible procedural seed remain outside this audit.
