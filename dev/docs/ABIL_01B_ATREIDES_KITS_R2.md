# ABIL-01B/R2 — Дом Атрейдесов: полная матрица способностей
29.11.2026. R1 identity approved by owner (Верность, Прикрытие, Брешь, Muad'Dib as endgame leader of atr/frem). This R2 is a numeric design candidate for owner review, not a balance result or implementation approval. Base main 205f5691. Related #360 and R1 comment 7258889050. 7 heroes, 30 upgradeable skills, 12 existing tier-7 entitlements, 192 level rows including base levels, and one non-levelled GL.
## Reading contract
Each L1 is the base kit; L2–L7 are cumulative deltas, explicit numerical values replace old values. Damage is final coefficient of attacker damage stat before mitigation; percentages of HP/shield refer to maximum unless specified. TM is percentage points of full turn meter. Durations refer to recipient turns, with new effects lasting through the indicated number of own actions; existing effect timing/legacy approved Duncan semantics retained until tested. CD is normal cooldown, existing starting CDs retained. A landed hit is distinct from target survival (the legacy hit() boolean conflates them); introduce explicit outcome or equivalent bounded event record where needed. No additional universal skMult/pasMult/leadBonus on these skills; explicit numbers alone, preserve outside scope. Duncan passive retains exact legacy stat progression; Duncan ult explicit legacy coefficients and cooldown. No hidden double scaling. Existing active level-7 CD reduction explicitly retained. Existing z7 eligibility kept exactly: Leto ult/leader, Paul ult/passive, Jessica ult, Gurney special/ult, Duncan ult/passive, Hawat ult, Muad ult/leader. Do not silently downgrade saves; no new material or balance change in B. All active level-7 skills retain CD−1. No change to ordinary Paul/Muad roster legality, approved legendary journey or cinematic.
## Shared rules (R1, clarified for R2)
- E = eligible faction member at start of fight: Atreides under Leto; Atreides OR Fremen under Muad, dedup dual tags. One leader only, same pool after leader death (leadership locked at fight start), disabled while no eligible survivors. Cover and Breach work under other leaders; no enhanced command without a pool. Loyalty cap 6/8. Initial 0 Leto (1 at leader6), 2 Muad. Reset pool to 0 at each wave; initial charge once/fight only. Both sides independent. No account data.
- Earn max +1 per side per root action: successful eligible ally-on-ally heal of >=5% max HP actually restored or cleanse >=1 harmful effect, actual Cover redirect, or Foresight consumed against a hostile physical attack; Muad additionally own-turn landed attack from stealth or actual natural dodge of hostile attack. Both source and recipient eligible for ally aid. No self heal, overheal, mere shield refresh/buff, damage-over-time, friendly forced Voice, nested assist/counter, or enhanced command generating its own refund. Once-per-root ledger closes after reactions; GL +2 explicitly separate. Charges awarded at end root before next turn. No double credit for multiple events. Initial grants and explicit GL grant never repeat on revival/waves.
- Cover: one link per side, chosen living distinct protector/recipient; 2 protected turns or one legal direct hostile single physical attack, whichever first. Resolve original legal target (taunt/stealth/untargetable) first, redirect entire multihit to protector and consume link before damage; use protector stats. No AOE, DOT, environmental, Voice/poison, forced ally attacks, boss devour/scripted unavoidable; not counter/assist. Invalid dead/isolated/stunned/feared/voiced protector cannot intercept; break invalid link, no resource gain. Dispellable on recipient, isolation blocks external protection; remove on either death/wave. Replacement does not give charges. Preserve Duncan's separate already approved death guard/ghola.
- Breach: one enemy per attacking side, 2 target turns, dispellable/resistible, base application chance100% before resistance. Replaces only after successful application. No armor penalty by itself, no taunt override unless explicit. Boss accepts Breach as a mark (not crowd control); never bypass boss immunities to TM loss/fear/voice etc. Enhanced attack uses it if landed on marked target and consumes after main hit resolution; Jessica opens then can consume on helper hit. Gurney enhanced requires legal breached target; Duncan/Muad/Leto can command without a mark where listed. Miss still spends charges; no mark consumption if no landed hit. Mark cleared at death/wave.
- Command: normal or enhanced selected before commitment; cost 2 defensive/tempo or 3 offensive/major support; no additional own turn. Validate legal target/charge/helper condition before spend; no automatic spending; AI selects based on needs. If selected effect cannot be applied due to death after commitment, no refund. Shared max 2 distinct helpers per root incl leadership bonus; direct basic damage at listed coefficient of helper resolved basic, no basic riders, no recursion, no repeat attack/charge/counter from assist; no additional spice/GL per helper. Only one ordinary counter per root original target (protector when intercepted); no counter-counter. Reaction cap and target legality identical auto/manual; stable tie break by slot. Lowest HP means fraction; weakest initiative means lowest TM; exclude self where 'other' is specified. New statuses can be explained in existing HUD; no artistic redesign. All supportive orders use living targets only, no resurrection except approved Duncan; buff block is dispellable debuff preventing new positive statuses (not healing, shield repair, TM or revival); resistance and immunities apply. New one-shot prep/discount have explicit expiry, no permanent hidden charges.
- Leto major order role response: one living eligible tank (prefer actual designated protector else highest HP) gives Cover to most wounded other eligible ally if valid; one eligible attacker chosen strongest damage excluding actor delivers 60% resolved basic to chosen legal enemy (no target = omit); one support/healer (excluding actor) heals most wounded eligible other ally 10%. Role groups not duplicated. Under Muad the Leto order still works; Muad adds only the leader response described below, helper cap2 and distinct responders.
- Muad leadership response per enhanced command: exactly one extra eligible other responder, selected with command, or deterministic auto by need (low HP -> support/tank, offensive -> attacker, tempo -> support; tie slot). Atreides tank Cover if no existing link, otherwise defUp1 to lowest HP other; attacker 60% resolved basic if legal enemy target; support/healer reduce highest positive ordinary CD of a different eligible ally by1 (tie special first), if none defUp1. Fremen tank defUp2 self; attacker stealth1; support/healer heal10% lowest HP other. Hybrid gets one branch (Atreides default for Muad/dual), never both. L7 first enhanced command per fight adds a second distinct responder, subject to all limits; no resource gain from reactions. On pure Fremen team Muad special/ult spend pool, no requirement to include Atreides. Full Fremen rework separate.
- Existing fear/stun/voice immunity, Baron anti-revive, no-target, scripted boss and campaign wave rules have priority. Do not add blanket immunity to new mechanics. NPC campaign autoSk reaches 6 today; need paired early campaign tests and deliberate NPC skill budget if difficulty spikes. No reward, save or economy changes in this design.

## Leto — support, leader
### Герцогский клинок (basic, max6)
1. 100% blade, on landed hit give defUp1 to lowest HP other ally.
2. Damage 106%.
3. Damage 112%.
4. Damage 118%.
5. Damage 124%.
6. Damage 130%; defUp2 instead of1; repair 10% max shield of recipient.
### Защити своих (special, CD4, max6)
1. All allies defUp2, +15% TM. Optional 2 Loyalty restore 20% shield to eligible allies and have eligible tank Cover lowest HP other eligible ally if valid; if none, shield repair still legal.
2. TM18%.
3. Enhanced shield25%.
4. TM20%.
5. TM25%.
6. Enhanced shield30%; covered ally gains foresight1.
### Последний приказ (ult, CD5, max7)
1. Heal all allies 15%, remove poison/fear/voice, TM20%. Optional 3 Loyalty role order (defined above).
2. Heal17%.
3. TM25%.
4. Heal18%.
5. TM30%.
6. Heal20%; remove one additional harmful effect per ally (priority stun, isolation, horror, bleed, then stable key order; existing immunity does not prevent cleanse).
7. CD4; enhanced order gives weakest eligible other ally foresight1 and repairs 15% shield.
### Щит Дома (passive, max6)
1. All allies with shields start with +20% maximum shield and fill it.
2. Maximum shield bonus22%.
3. Bonus24%.
4. Bonus26%.
5. Bonus28%.
6. Bonus30%; after successful Cover, living protector restores 10% max shield once/root (Leto alive; even if not leader).
### Дом Атрейдесов (leader, max7)
1. Unlock Loyalty cap6, start0; eligible allies +10 percentage points armor, +10% damage. Replace old per-hit TM and universal counter chance with this system.
2. Eligible max HP +3%.
3. Armor +15 percentage points instead of10.
4. Damage bonus15% instead of10.
5. Max HP bonus9% instead of3.
6. Initial Loyalty1 once/fight.
7. After spending Loyalty, lowest TM eligible ally other than commander gains +15% TM once/root.

## Duncan — tank, bodyguard
### Клинок гинацца (basic, max6)
1. Blade90%.
2. 95%.
3. 100%.
4. 105%.
5. 110%.
6. 110% plus bleed2 on landed hit (existing stack limit5).
### Стойка мастера меча (special, CD4, max6)
1. Choose self: taunt2 + counter2; choose distinct ally: Cover2 + counter2 on Duncan (no new taunt). Both legal modes.
2. Repair own shield5%.
3. Add defUp2 self in both modes (preserve approved).
4. Shield repair10%.
5. Shield repair15%.
6. defUp2 and counter2 all allies (preserve approved); own taunt remains only in self mode.
### Восемь против одного (ult, CD5, max7)
1. Blade220% then taunt2 and defUp2 self; optional 3 Loyalty one other eligible attacker 60% basic after main attack, any legal target.
2. Damage233.2%.
3. 246.4%.
4. 259.6%; counter2 self.
5. 272.8%.
6. Three strikes of 286% each, existing approved effects once; stop if target dies.
7. CD4; three strikes332.2% each; defeated by these strikes cannot revive, all remaining enemies critDown2. Existing approved legacy multipliers explicit; exceptionally large damage warrants paired boss/raid tests, not silently nerfed.
### Мастер меча (passive, max7)
1. Existing 20% blade parry, ordinary Paul/Muad cannot die from lethal damage while Duncan alive (1HP guard, existing exceptions).
2. Own max HP and damage +2%.
3. Own max HP and damage +4%.
4. Own max HP and damage +6%; start with taunt2.
5. Own max HP and damage +8%.
6. Own max HP and damage +10%; when each protected Paul/Muad first falls below50% HP, Duncan receives taunt/defUp/counter2.
7. Own max HP and damage +20%; Ghola once/fight returns full HP/shield/TM, taunt/defUp/counter2; while revived Duncan lives Paul/Muad cannot be targeted, subject to existing explicit exceptions. Preserve no-revive effects and Baron rules.

## Paul — attacker, emerging prescience
### Удар клинком (basic, max6)
1. Blade100%.
2. 106%.
3. 112%.
4. 118%.
5. 124%.
6. 130%; +25% damage vs Breach, does not consume.
### Видение пути (special, CD3, max6)
1. Blade220%, evasionUp2 self; grant foresight1 to other ally predicted to be targeted by next acting enemy (if no legal single-target intent, lowest HP other ally; solo self). Prediction is snapshot, not guarantee. With passive7 optional enhancement below.
2. Damage230%.
3. 240%.
4. 250%.
5. 260%.
6. 270%; predicted recipient also defUp1.
### Гнев пророка (ult, CD5, max7)
1. Blade300%, fear1; open Breach on surviving hit target.
2. 315%.
3. 330%.
4. 345%.
5. 360%.
6. 375%; remove one positive effect if Breach existed before attack and target survives.
7. 400%, CD4; may target breached enemy through taunt, not through stealth/explicit untargetability.
### Прозрение (passive, max7)
1. View enemy intent while alive, own dodge20% total before other modifiers (base5% + personal15%, per battle/stats.js).
2. Own max HP +2%.
3. Own damage +3%.
4. Dodge23% total (personal18%).
5. Own damage +5% instead of3%.
6. When eligible allied Foresight actually avoids hostile hit, open Breach on surviving attacker once/root; can still work without pool under other leaders for Atreides allies; no double resource from same event.
7. Видение пути optional 2 Loyalty gives foresight1 to second distinct ally (next predicted target else next lowest HP). If no second legal target enhancement disabled.

## Jessica — control support, Atreides/BG
### Удар ладонью (basic, max6)
1. Blade80%, damageDown1 on landed hit (existing damageDown magnitude).
2. 86%.
3. 92%.
4. 98%.
5. 104%.
6. 110%; damageDown2 instead of1.
### Голос (special, CD3, max6)
1. Voice60% bypass shield; voiced1: target on own turn attacks random ally or loses turn if none. Existing immunity/resist.
2. 66%.
3. 72%.
4. 78%.
5. 84%.
6. 90%; if Voice successfully applied, attempt buff-block2 on target (dispel/resist separately).
### Сила ордена (ult, CD5, max7)
1. Voice80% each enemy, armDown2 on landed hit; select legal priority enemy and open Breach if survives own hit.
2. 86%.
3. 92%.
4. 98%.
5. 104%.
6. 110%; priority enemy also loses one positive effect on landed hit.
7. 120%, CD4; optional 3 Loyalty call strongest other eligible attacker 60% basic against priority survivor with Breach; landed helper consumes mark. If no eligible helper or legal priority target, enhancement disabled.
### Сестра ордена (passive, max6)
1. Existing own Voice immunity; allies +15 percentage points tenacity.
2. Own max HP +2%.
3. Team tenacity17 percentage points.
4. Own max HP +6% instead of2%.
5. Team tenacity20 percentage points.
6. When other ally actually resists hostile fear/voice/stun if resistible, give defUp1 once/root (no trigger for built-in immunity or irresistible stun). Functional under BG leadership; no Loyalty by mere buff.

## Gurney — attacker, swordmaster
### Медленный клинок (basic, max6)
1. Blade110%, repeat according to passive.
2. 116%.
3. 122%.
4. 128%.
5. 134%.
6. 140%; if passive repeat triggers, second hit 75% of resolved basic instead of60%.
### Удар Халлека (special, CD3, max7)
1. Blade180%, fear1; optional 3 Loyalty requires legal breached target and living other eligible helper, one strongest other helper 60% basic after main hit if survives.
2. 190%.
3. 200%.
4. 210%.
5. 220%.
6. 235%; enhanced call second distinct eligible helper 60% basic if available.
7. 255%, CD2; enhanced main hit ignores 25% of target armor (not shield or boss immunity).
### Балисет и клинок (ult, CD5, max7)
1. Blade110% each enemy; attackUp1 lowest HP other eligible attacker (Atreides or Fremen under Muad; Atreides without pool).
2. 116%.
3. 122%.
4. 128%.
5. 134%.
6. 140%; replace single attackUp1 with attackUp2 all living Atreides.
7. 155%, CD4; next enhanced command of own side costs one less (minimum1), single nonstacking token expires after Gurney's next own turn or on death/wave; no token without active pool.
### Боевой бард (passive, max6)
1. Own crit chance +10 percentage points; own basic has25% repeat at60% resolved basic, only on landed surviving target, no recursion.
2. Own damage +2%.
3. Crit bonus12 percentage points.
4. Own damage +6% instead of2%.
5. Crit bonus15 percentage points.
6. When other eligible ally is successfully covered, Gurney's next own damaging action +15% damage, nonstacking, expires at end of next own turn or death/wave. Does not trigger on covering himself; no repeated multihit trigger.

## Thufir — tactical support, Mentat
### Маула-пистолет (basic, max6)
1. Fast90%; on landed hit prepare next other ally to take own turn (+5% damage on that turn), one side token, no stack, expires after consumption/wave.
2. 96%.
3. 102%.
4. 108%.
5. 114%.
6. 120%; preparation gives that ally attackUp1 for its own action instead of +5% (no stacking).
### Расчёт ментата (special, CD3, max6)
1. Select enemy, remove enemy stealth, open Breach on chosen legal enemy after stealth removal (no forced targeting override except reveal); allies +15% TM.
2. TM18%.
3. TM20%.
4. TM22%.
5. TM25%.
6. Selected enemy −15% TM if legal, retaining25% ally TM.
### Протокол ментата (ult, CD5, max7)
1. All allies defUp2 and +25% TM, enemies −15% TM if legal. Optional 2 Loyalty reduce selected other eligible ally's special CD by1 if >0 (no GL). If no reducible CD enhancement disabled.
2. Ally TM28%.
3. Enemy TM−18%.
4. Ally TM30%.
5. Enemy TM−20%.
6. Ally TM35%; enhanced also reduce selected ordinary ult CD by1 if positive; legal when either CD positive.
7. CD4; enhanced selected ally also +25% TM (total cap999, no direct extra turn).
### Ментат-хранитель (passive, max6)
1. Team start TM+15% once/fight.
2. Own max HP +2%.
3. Team initial TM17%.
4. Own max HP +6% instead of2%.
5. Team initial TM20%.
6. When eligible ally is successfully covered or evades via Foresight while Hawat alive, lowest TM other eligible ally +10% TM once/root; does not itself generate Loyalty. Eligibility Atreides without pool; under Muad both.

## Muad'Dib — legendary attacker, double-faction leader
### Крис-нож Муад'Диба (basic, max6)
1. Blade130%; +25% damage vs Breach OR own attack from stealth (one bonus, not twice).
2. 138%.
3. 146%.
4. 154%.
5. 162%.
6. 170%; on landed hit grant foresight1 lowest HP other eligible ally (atr/frem even when not leader).
### Тропа видений (special, CD3, max6)
1. All allies evasionUp2 and +30% TM, grant foresight1 to most threatened other eligible ally (next hostile legal single-target intent, fallback lowest HP); optional 2 Loyalty give second distinct threatened eligible ally foresight1; Muad leader triggers defined role response in addition. This defines enhanced base even when not leader but in an eligible Leto pool.
2. TM32%.
3. TM34%.
4. TM36%.
5. TM38%.
6. TM40%; remove one harmful effect from lowest HP other eligible ally (same priority as Leto).
### Наездник червя (ult, CD6, max7)
1. Existing small worm AOE25% max HP bypass shield, boss Voice300%, no spice cost.
2. 26.5% max HP /318% boss.
3. 28% /336%.
4. 29.5% /354%.
5. 31% /372%.
6. 32.5% /390%; surviving eligible allies attackUp1.
7. 37.75% /453%, CD5; optional 3 Loyalty call one strongest eligible other helper 60% basic on selected surviving legal enemy (role response can add second distinct helper, cap2); no additional max-HP attacks. If selected enemy dies from worm, use next legal survivor by HP fraction; no follow-up if battle ends. Retains actual old skMult damage; high AoE is explicit existing balance, needs tests.
### Прозрение (passive, max6)
1. Enemy intent preview; no shield; existing total evasion22% (noShield base12% + personal10%, verified battle/stats.js).
2. Own max HP +2%.
3. Own damage +3%.
4. Total evasion24% (personal12%).
5. Own damage +6% instead of3%.
6. First eligible Foresight consumption each root +4 GL charge if unlocked/not used; only if Muad alive, no extra charge from enhanced command or nested assist; respect existing charge cap.
### Квисац Хадерах (leader, max7)
1. Atreides/Fremen +15% speed, +10% damage, 5% HP regeneration at start of own turn, no rhythm/worm immunity; Loyalty cap8 start2; alternate Fremen gain paths and role response as defined.
2. Eligible max HP +3%.
3. Damage bonus15% instead of10%.
4. Eligible max HP +6% instead of3%.
5. Damage bonus20% instead of15%, max HP bonus9% instead of6%.
6. Preserve +25% damage vs Harkonnen for eligible.
7. Preserve immunity to fear/stun; first enhanced command per fight adds one distinct role response, all reaction caps apply.
### Пророчество Квисац Хадерах (GL, no levels)
Existing unlock (1 Water of Life) and charge (+12 own action/+4 allied action/+6 received hit; existing spice-based meter path retained pending separate balancing). Once per battle: selected enemy execute no revival subject to existing guard/script exceptions; boss Voice600% * existing ult-level factor (not second universal skill multiplier); other nonboss enemies stunned, all allies heal40%, remove poison/fear/voice, defUp/evasionUp3. Preserve current cinematic and legality. New proposal: after GL, if battle continues and Muad is leader, +2 Loyalty once (cap8). No new GL tier, no new cinematics, no change to unlock. Existing actual charge, spice and no-revive interactions must be tested, not assume wording equals implementation.

## Critical review and validation before implementation
- R2 is specific numeric candidate, not final balance. Leto/Hawat old TM and generic passives are reduced/reallocated; no secret nerfs, compare actual same-investment performance, warn owner; Duncan and Muad legacy high multipliers explicitly preserved pending tests. Preserve level entitlements not promise unchanged combat stats on every hero; retain old data fixtures until balance acceptance. Ability UI descriptions must be generated from same data/contract, state total vs personal evasion explicitly (Paul20% and Muad22% at base, verified).
- Full variants: five valid Leto-led 5-of-6, 15 Muad+4 ordinary Atreides, pure Fremen, mixed, other leaders, mirrored, ordinary/legendary Baron, Eras, isolation, boss, immunity, multiwave, NPC difficulty and CQ disks. Compare same gear/levels/seeds baseline, L1–5 viable, meaningful L6/L7, Muad clearly stronger but not guaranteed win. Log resource income/spend, cover success/fail, breach, assist count, action ratios, win rate, p50/p90 turn count and damage, stall/lock. No infinite turns or extra rewards. Paired seeds and bounded turn cap. Specific numerical balance targets from R1 hypothesis, not acceptance until measured.
- Need targeted implementation design data/logic, pure event context root ledger, selector and minimal HUD, AI using resolved kits; compatibility transactional upgrades, saved levels no reset, economy ABIL-01C separately. Addressed skill tests and targeted battle/CI, no full regression solely for docs. No runtime edits in this PR.
