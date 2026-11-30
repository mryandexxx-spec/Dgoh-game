# FIND-D1 — R6 runtime read models and bulk equip
R6 approved in #362. C1–C2c merged/published. This PR binds real six-slot
hero gear plans, authoritative crafting, target persistence, unified source
queries and typed resource inventory projections. Ready-set projection spends
detached copies sequentially; no double counting or preview writes.
Bulk equip is implemented at the existing verified writer seam: one detached
transaction, no legacy fallback; only actual successfully equipped slots
are counted. Single-slot and existing purchase/sim handlers stay unchanged.
No visible R6 replacement in this PR. D2 must transplant approved art/layout,
dialogs, use these models and wire navigation/actions, then verify actual UI
and writer failure/rollback before release. No demo data or economy changes.
