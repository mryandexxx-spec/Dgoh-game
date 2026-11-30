# ABIL-01C — предложение экономики R1 (согласование владельца)

D/H CI 46315789059 all mandatory checks green. Combat/UI release candidate remains draft PR #361. This stage proposes, not activates, global ability material changes.

## Goals
L2–5 retain costs and access. L6 target ~1 skill/week for an active account; L7 ~1 skill/2–4 weeks. Endgame faster but bounded. Preserve all studied levels, stock, save schema compatibility. GL unlock still costs one Water of Life. New economics apply globally only after owner approves.

## Current sources
One Seal per L6 and one Water of Life per L7. Campaign repeatable seal 4% eligible non-Chronicles L>=8, 8% Chronicles; first 3-star seal, not sim. Daily chest seal 1. Skill trial 3 attempts/day; t2 seal 14%, t5 seal 26% and Water 6%. Calendar day15 seal, last day Water. Journey first-clear grants. Sietch seal for 300 teeth (1/day); Conquest shop seal for 220 Su; weekly conquest track chest5/6 m seals each, chest6 Water m-1 for m>=2. Raid full kills T1/2/3: seals 2/3/5 and Water 0/1/2; partial seal floor(pct*sealK*.6). Raid loop currently repeatable. All source labels must match runtime.

## Recommended candidate
- L6: 40 Seals + 12,000 solari; L7: 10 Water + 25,000 solari. No changes to levels 2–5 or GL unlock.
- Keep existing campaign, daily, trials, calendar, shop, Conquest, journey rewards. Avoid making material sources invisible.
- Only rare raid reward has weekly cumulative ceiling by best kill tier (T1 2/0, T2 3/1, T3 5/2). Subsequent higher tier grants positive difference only; repeated/partial rewards must share this ceiling, not mint unlimited rare currency. Partial rewards proposal: cumulative seals up to 3 per week, counted toward next successful tier; never subtract awarded seals. Implementation contract for early partial rewards: max total rare seal payout = max(weekly highest kill tier cap, highest cumulative qualified partial entitlement), never >5; Water only on completed kills, max2; exact week boundary use existing GameClock/CQ convention, transaction with award and persisted weekly ledger. Ordinary rewards, raid replay and contribution unchanged. No retroactive adjustment. Need explicitly distinguish first ever kill bonus (not existing extra rare source) from weekly entitlement; preview shows remaining rare reward.
- Existing stock remains at face value: e.g. 80 seals/20 Water buy 2 L6/2 L7, not confiscated. High accumulated stocks can accelerate launch; intentionally preserve progress. No forced conversion or expiration.
- Moderate profiles cannot obtain repeatable Water before tier5/raid/CQ; one-time + calendar soften access. No new gate added.
- Compare alternatives: price-only fails to bound repeatable raid farming; lowering campaign drops plus lower price creates similar pacing but removes useful everyday income. Higher 48/12 is available if owner wants stricter progression.

## Model
Seeded tool dev/tools/model-ability-materials.mjs. 30,000 simulated traces (3 profiles x 5 policies x 2,000); calendar/first clear/shop/refills/stock excluded; active and endgame raids scheduled early, weekly conquest last day. Assumes fixed activity and access, not actual player telemetry; full squad Leto+Duncan+Paul+Jessica+Gurney, 21 L6 and 9 L7. Days P50/P90. 1096 indicates censored >1095 days, null means no modeled repeatable source. No claim exact live player pace. Weekly raids cap modeled as one effective full payout per week, not a restriction on play. Calendar +1 Water/month and +1 seal/month, finite first-clear grants and shop purchases speed actual progress. GL cost remains separate. Current model omits partial raid rewards, so current farming risk underestimated.

```json
[
  {
    "profile": "moderate",
    "policy": "current",
    "weekly": [
      26.24,
      0
    ],
    "seal": [
      1,
      1
    ],
    "wol": null,
    "fiveLv6": [
      6,
      7
    ],
    "fiveSquad": null
  },
  {
    "profile": "moderate",
    "policy": "price-only",
    "weekly": [
      26.73,
      0
    ],
    "seal": [
      11,
      12
    ],
    "wol": null,
    "fiveLv6": [
      222,
      231
    ],
    "fiveSquad": null
  },
  {
    "profile": "moderate",
    "policy": "lower-drops",
    "weekly": [
      12.66,
      0
    ],
    "seal": [
      11,
      13
    ],
    "wol": null,
    "fiveLv6": [
      234,
      244
    ],
    "fiveSquad": null
  },
  {
    "profile": "moderate",
    "policy": "recommended",
    "weekly": [
      26.67,
      0
    ],
    "seal": [
      11,
      12
    ],
    "wol": null,
    "fiveLv6": [
      222,
      231
    ],
    "fiveSquad": null
  },
  {
    "profile": "moderate",
    "policy": "harder",
    "weekly": [
      26.54,
      0
    ],
    "seal": [
      13,
      15
    ],
    "wol": null,
    "fiveLv6": [
      267,
      276
    ],
    "fiveSquad": null
  },
  {
    "profile": "active",
    "policy": "current",
    "weekly": [
      56.66,
      3.27
    ],
    "seal": [
      1,
      1
    ],
    "wol": [
      1,
      1
    ],
    "fiveLv6": [
      3,
      4
    ],
    "fiveSquad": [
      21,
      22
    ]
  },
  {
    "profile": "active",
    "policy": "price-only",
    "weekly": [
      56.41,
      3.27
    ],
    "seal": [
      6,
      7
    ],
    "wol": [
      21,
      28
    ],
    "fiveLv6": [
      105,
      108
    ],
    "fiveSquad": [
      194,
      210
    ]
  },
  {
    "profile": "active",
    "policy": "lower-drops",
    "weekly": [
      28.46,
      3.26
    ],
    "seal": [
      6,
      7
    ],
    "wol": [
      15,
      21
    ],
    "fiveLv6": [
      103,
      107
    ],
    "fiveSquad": [
      154,
      168
    ]
  },
  {
    "profile": "active",
    "policy": "recommended",
    "weekly": [
      56.49,
      3.25
    ],
    "seal": [
      6,
      7
    ],
    "wol": [
      21,
      28
    ],
    "fiveLv6": [
      105,
      108
    ],
    "fiveSquad": [
      192,
      210
    ]
  },
  {
    "profile": "active",
    "policy": "harder",
    "weekly": [
      56.76,
      3.28
    ],
    "seal": [
      7,
      7
    ],
    "wol": [
      26,
      30
    ],
    "fiveLv6": [
      126,
      129
    ],
    "fiveSquad": [
      232,
      247
    ]
  },
  {
    "profile": "endgame",
    "policy": "current",
    "weekly": [
      70.41,
      9.26
    ],
    "seal": [
      1,
      1
    ],
    "wol": [
      1,
      1
    ],
    "fiveLv6": [
      2,
      3
    ],
    "fiveSquad": [
      7,
      8
    ]
  },
  {
    "profile": "endgame",
    "policy": "price-only",
    "weekly": [
      70.42,
      9.24
    ],
    "seal": [
      4,
      5
    ],
    "wol": [
      8,
      8
    ],
    "fiveLv6": [
      84,
      86
    ],
    "fiveSquad": [
      84,
      86
    ]
  },
  {
    "profile": "endgame",
    "policy": "lower-drops",
    "weekly": [
      32.57,
      5.26
    ],
    "seal": [
      5,
      7
    ],
    "wol": [
      10,
      14
    ],
    "fiveLv6": [
      91,
      93
    ],
    "fiveSquad": [
      98,
      105
    ]
  },
  {
    "profile": "endgame",
    "policy": "recommended",
    "weekly": [
      60.4,
      5.25
    ],
    "seal": [
      5,
      6
    ],
    "wol": [
      14,
      15
    ],
    "fiveLv6": [
      98,
      101
    ],
    "fiveSquad": [
      120,
      127
    ]
  },
  {
    "profile": "endgame",
    "policy": "harder",
    "weekly": [
      60.31,
      5.28
    ],
    "seal": [
      7,
      7
    ],
    "wol": [
      15,
      21
    ],
    "fiveLv6": [
      117,
      121
    ],
    "fiveSquad": [
      144,
      154
    ]
  }
]
```

## Acceptance after approval
Implement shared cost source + verified upgrades + material descriptions/shortage UI, weekly rare raid ledger validated through current save migration/defaults, existing transaction (no duplicate grant on replay/crash/multi-tab), weekly rollover/clock manipulation, lower/higher-tier incremental entitlement, partial retries, existing stock and acquired skills unchanged. Update raid previews and source-finding. Re-run material model and scoped economic/upgrade/raid/PWA/Atreides checks. Do not merge until green and complete approval. Authored fixed events remain pinned until explicitly tested separately. Cover frequency low in auto, manual contract verified. No changes to actual player economy in this commit.
