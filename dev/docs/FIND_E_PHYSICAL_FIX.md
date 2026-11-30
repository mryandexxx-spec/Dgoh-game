# FIND-E — first physical acceptance fixes

Owner screenshot: global `.battle` class on FIND action applied full-screen fixed positioning; rename to dedicated `find-secondary-action`. Distinguish locked, open but not three-star, no energy, and sim-ready missions in rows and actions. Closed missions show the preceding mission needed, non-three-star missions show actual battle button and a clear unlock hint, insufficient energy offers refill. Rename conditional mission loot preview, no generic award button for unrelated sources. No economy/rate or save changes; guard direct battle route using existing `nodeOpen`. Add native browser assertions on both viewport sizes for all four states, preview and action containment/hit testing. Physical follow-up pending.

Follow-up: initial containment passes but hit-testing fails. Global informational toast is fixed above the action area and can intercept touches; make it non-interactive in FIND and move it above the footer. Retain the hit assertion and log actual hit element/stack and viewport if another blocker remains. Explicit active-toast regression included.

## E2 — long item title / filter switching

Owner's Leto IV cloak screenshots reveal the global roster `.rhead { flex-wrap: wrap; padding-bottom: 6px }` collision. Use an isolated `.find-rhead` grid with an explicit 44px row, shrinkable title, reserved loot column and reset filter margins/wrapping. Native regression reproduces Leto IV cloak/knife, 27 energy, 4/5 fragments, campaign → empty shop → all and slot switching on both phone sizes; checks non-overlap and actual hit targets. No reward or save changes.
