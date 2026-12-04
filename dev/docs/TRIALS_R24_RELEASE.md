# TRIALS-REWORK — R2.4 production transfer

Owner approved the complete R2.4 functional master and calendar on 2026-12-04. Approved HTML SHA-256: `28c58083f74819805cc728a3b360b5d2ce4b2c923f5764181e89c63c28b95345`. Base: `a848fc71a802cb1fc68f71a4e3ae5bbe5e7bb600`. Version: 181.

## Production behavior

The full viewport preserves the master’s catalogue, tier selectors, enemy/reward scene, fixed actions, shard medallions, original component skins and weekly matrix. Today/All and selected tier are presentation state. Fight opens the existing common squad selector. Actual roster portraits use the shared `portrait` resolver: approved current static faces where supplied, existing model-bound bake and existing fallback otherwise. No archived/prototype faces are shipped. Current canonical resource art replaces prototype derivatives, including soostone and solari stack.

Single and bulk simulations preview actual tiers and remaining runs. Cancel spends nothing. Changed attempts, eligibility or weekly shard identity require a revised confirmation. The existing writer transaction revalidates the confirmed plan on its isolated candidate, then uses the existing rolls, payout, counters, XP and one verified checkpoint. Direct legacy callers retain their contract. Actual committed lines render the receipt, including specific gear fragments, hero unlocks and seven-star conversion. No independently rolled preview or success before verified commit.

`logic/trials.js`, reward/economy tables, clocks, schedule, probabilities, three-win limit, RNG, battle settlement, save schema and migrations are unchanged. Sunday still opens seven directions; Harkonnen trials remain Mon/Wed/Fri. No full regression or private CI.

## Art review

Real Chromium renders were opened at 844×390 and 667×375. First pass rejected: shared `.detail` alignment shrank the hero/tier/actions and generic receipt styles narrowed the stage. Production classes are now scoped with `tr24-` names; the R2.4 root and receipt are isolated from shared styles. Actual layout now follows the approved master. Temporary feedback from other screens is suppressed while trials own the viewport. The full calendar fits without internal/root scrolling at both native sizes. Primary actions remain at least 44 px.

Accepted intentional differences: current common portraits and canonical resource images, live account/weekly data, a functional back button replacing the prototype scenario control, and specific committed fragment lines rather than invented aggregate demo loot. Real older game models are retained through the common portrait mechanism; improving their likeness is separate work. Body text and enemy labels remain readable at native compact size. No unresolved P0/P1 found in inspected main/calendar/faction/simulation/receipt frames. Physical iPhone Safari acceptance remains with the owner.

Layer provenance: [trials-r24/layers.md](trials-r24/layers.md). No new paid generation or runtime dependency. The approved layer master is the transfer source; no Figma execution is claimed.

## Validation

- ARCH-01D dependency/import/bundle checks; no new forbidden imports.
- Existing B425–B430 trial settlement tests on actual PWA and artifact: cap, atomic single/bulk, quota, ambiguous primary and lease loss. Local additional stale-intent boundary check passed; the browser acceptance covers revised confirmation.
- Save-v1 golden: four fixtures, both formats, exact unchanged `df7dfea2f6a4a1ee`.
- Shared ART browser acceptance now exercises actual trials: 8 directions × 6 tiers × 2 viewports, calendar matrix/counts and bounds, common Duncan portrait, separate shards, cancellation, stale quantity reconfirmation, real single/bulk receipts and shared squad route. Existing non-trial shared assertions remain.
- FIND trial source invariants and statistics bootstrap pass. The legacy full metadata golden reports existing differences; actual baseline and candidate outputs are byte-identical. Golden references were not regenerated.
- Service-worker update/offline smoke: exactly three new artwork files downloaded; old tab remains usable; offline boot and asset warm-up pass with no console errors. Required exact CI remains authoritative for the final committed version.

CI screenshots are retained by the existing ART evidence uploader. Final real frames are captured by the same browser acceptance at both sizes. Release identity, exact run/receipt, merge/publication and Pages are recorded after qualification.
