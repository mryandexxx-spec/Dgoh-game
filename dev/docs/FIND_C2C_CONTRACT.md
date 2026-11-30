# FIND-C2c — exact Conquest source locations
Current selected week/difficulty uses the actual deterministic layout and offer
generator with explicit snapshot parameters. No cq() rollover or cache writes
during the query. Every concrete cache carries sector/node/offer index and
price; battle rows reflect first-win rewards including 25% Robot/Cymek
sector V drops. Locked routes, claimed victories, purchased offers stay visible
but disabled. Unchosen difficulty stays conditional; difficulty prerequisites
are read from the existing gate. Energy is the saved balance (no regeneration
side effects); action handlers remain authoritative. No UI change here.
Test both bundles for exact layout/offer/gate parity, rewards and purity.
Next FIND-D: actual resource/slot screens, navigation and existing actions,
including R6 artwork and dialogs. No full regression required.
