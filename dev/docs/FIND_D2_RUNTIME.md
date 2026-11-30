# FIND-D2 — R6 integration
Source: approved R6 #362; all 12 new equipment images, 3 campaign covers and
2 material textures transferred exactly; git blob hashes in asset manifest.
Existing seven part/fragment images reused. Original CSS scoped to .find-r6;
no mock stocks, source rates, random rolls or hardcoded hero tiers.
Gear slot view and typed resource popup use the common live models; six
slots, set mode, target/source filters, max, existing craft/sim/purchase
writers, purchase quote revalidation, reward preview, and mode navigation.
R6 receipt/possible loot/purchase/bulk result dialogs use actual verified writer results; GE2 fallback remains for non-FIND contexts.
Before release: browser QA, physical Safari, writer fault checks, verify
all navigation paths and verify R6 receipt dialogs.
