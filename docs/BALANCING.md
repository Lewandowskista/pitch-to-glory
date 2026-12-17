# Foundation constants and reproducibility

All tuning constants live in `src/engine/config.ts`; visual catalogues live beside their generators.

- RNG: Mulberry32, unsigned 32-bit state, step `0x6d2b79f5`. A text seed is hashed with FNV-1a over UTF-16 code units. Numeric seeds use their integer state directly. Outputs are unsigned 32-bit results divided by 2^32. Integer draws use rejection sampling to remove modulo bias. Snapshot includes algorithm, original seed, state and number of draws.
- Scoped streams: `seed + '::' + scope`, independently hashed. Asset streams do not consume simulation randomness.
- Gallery: 15 clubs, eight players, visual ages 17/28/42. Every collection covers every crest silhouette and all eight home kit patterns. Symbol selection starts at a seeded offset within the 33-symbol catalogue.
- Visual ageing factor: `clamp((age - 28) / 20, 0, 1)`. Hairline lifts by factor × 9 SVG units. Silver temple strokes fade in with the factor. Wrinkles begin at age 32; opacity factor × 0.45. Beard opacity is `clamp((age - 16) / 7, 0.12, 1)`; jaw shadow grows from 0.03 before age 20 to 0.08 in adulthood. This does not implement career attribute ageing.
- Autosave debounce: 450 ms; explicit week/match methods flush immediately. Backup limit: 128 MiB of compact JSON (file schema v6). Three slots. Lease expiry: 30 seconds, heartbeat: 5 seconds. Revision increments once per committed save.
- Accessibility: font scale 0.85–1.30, UI steps of 0.05. User or system reduced motion suppresses movement.

Background scores and AI development are described below. Interactive match distributions and career balancing belong to their designated milestones. The 10,000-match statistical test is required in Milestone 3.

## Shared milestone-2 simulation and legacy structure

World saves permit 128 MiB. The structural subsection below records the preserved compact format; new-world structure is documented in the national subsection. Background scores support league simulation; they do not implement the interactive match engine or its milestone-3 statistical acceptance test. All numerical tuning is in `CONFIG.world` (`generation`, `background`, and `development` subobjects); legacy catalogues are in `src/engine/world/catalog.ts`; national profiles are in `src/engine/world/profiles.ts` and country rule modules.

### Legacy compact world structure and calendar

Legacy worlds have six fictional countries with four eight-club leagues each: 192 clubs and 4,224 active players. Initial squads have two goalkeepers, eight defenders, six central midfielders, four wingers and two strikers. Each has one veteran aged 38–42 and 21 players aged 17–36. People, clubs and assets are generated entirely from seeded streams; a seeded offset maps clubs to distinct crest shape/symbol pairs across the actual asset catalogue (15 shapes, 33 symbols).

Each league uses the circle scheduling algorithm, repeated four times with alternating home assignment: 28 fixtures per club, two home and two away against every opponent, one league fixture per week. League matches use day 1. Each country's 32 clubs enter a seeded single-leg domestic cup with rounds on weeks 4, 10, 16, 22 and 30, day 4. Only the first round exists initially; each later draw is generated from the previous round's winners. A drawn cup score is settled by penalties; shootout goals never count toward score, player goals or standings.

Standings award three points for a win and one for a draw. Ties use points, goal difference, goals scored, then ordinal club ID. The top two move up and bottom two move down at each adjacent tier boundary. Final memberships remain unchanged while the completed season is displayed; `startNextSeason` applies the archived movements simultaneously. A season completes after week 34, leaving the date at week 35 and phase `complete`. Advancing a complete week is idempotent; starting another season before completion throws.

### Generation and finances

Club reputation is sampled from `[max(5, 87 − 15 × tier), max(15, 99 − 15 × tier)]`; the bounds preserve low-tier ability for the deeper English pyramid. A player's base ability is `round(0.7 × reputation + uniformInteger(5,19) − youngPenalty)`, where the penalty is 12 under age 20. Each normal attribute varies by ±14; position-relevant attributes receive +8. A goalkeeper's finishing is 1–20, keeper attributes are base + a sample from −10–15, and outfield keeper attributes are 1–25. All attributes are integers clamped to 1–99. Potential is at least the highest relevant attribute and includes a base bonus of 8–30 under age 22, otherwise 8–18.

Weekly wage is `max(50, round(base² × (0.12 + reputation/1000)))`. Contracts last 1–4 seasons; appearance, goal and clean-sheet bonuses are respectively 10%, 15% and 12% of wage, release clauses are 250 wages, sell-on terms range 0–15%, and loyalty bonuses are four wages. Background matches currently accrue basic wages; paid career bonuses and negotiations are milestone 5.

Initial balance, income, running costs, transfer budget and wage budget are reputation squared times 200, 12, 3, 60 and 8 respectively. Each week, `balance = max(0, round(balance + income − runningCosts − rosterWages))`; wage budget covers at least the current roster, and transfer budget is capped at 35% of balance. Stadium capacity is a sample from 8–20 times `round(reputation²/4)`.

### Background fixture resolution and statistics

Every fixture has an independent RNG scope, `seed + ':result:' + fixtureId`, so unrelated RNG consumption cannot shift its rolls. Team strength is `0.6 × reputation + 0.4 × meanStartingXIAbility`. Mean ability uses outfield attributes or goalkeeper attributes. The selection takes one goalkeeper, four defenders, three central midfielders and three attackers, preferring higher ability, with deterministic player-ID ties and outfield fallback if positional coverage changes.

The score uses two capped Poisson draws (maximum 10 goals per team):

```
strengthDifference = (homeStrength − awayStrength) × 0.012
homeExpectedGoals = max(0.15, 1.35 + 0.14 + strengthDifference)
awayExpectedGoals = max(0.15, 1.35 − 0.14 − strengthDifference)
```

Scorer weights are goalkeeper 0.01, striker 5, attacking midfielder/winger 3, central/defensive midfielder 1.5, defender 0.5. Each goal has a 78% chance of an assist from another outfield starter. All starters receive 90 minutes; clean sheets are recorded for all starters when the opposition scores zero. A player's rating is `clamp(6.1 + outcomeBonus + 0.8 × goals + uniform(0,0.8), 3,10)`; win bonus is +0.6 and loss penalty −0.4. Ratings accumulate rounded to two decimals. Form is `round(0.85 × previousForm + 0.15 × rating × 10)`. Wins/losses change morale ±2. Playing adds 12 fatigue; weekly recovery subtracts 10; fitness is `round(100 − 0.2 × fatigue)`. Percentage fields clamp to 0–100.

A historical compact-world check of seed `world-test` across 2,874 fixtures produced 2.732 goals per game, with 1.537 home and 1.195 away goals. This is an observed development check, not the milestone-3 10,000-match validation.

### AI development and world events

For each active player's attribute below potential, weekly improvement probability is `0.045 × (ageGrowth + mentalGrowth) × (0.6 + professionalism/100)`. Age growth is 1.7 below 24, 0.65 at 24–28, and zero thereafter. Mental growth adds 0.65 for vision, composure, positioning, decisions, work rate and leadership until age 36. From age 30, decline probability is `0.035 × (age − 29)/5 × categoryFactor`, where physical factor is 2, mental is 0.15, and technical is 0.7. Goalkeeper attributes grow with `0.045 × professionalismFactor` until 32 and decline from 35 with `0.035 × (age − 34)/4`. Improvement and decline are independent; all attributes retain their integer 1–99 bounds.

Weeks 8, 18 and 31 exchange one pair of players per country between distinct clubs, matching the same outfield primary position. This produces twelve transfer events per window, preserves roster size/position coverage, and keeps goalkeeper counts safe. The zero-fee exchanges are background AI transactions; multi-step offers, fees and user negotiation are milestone 5. Contracts move with their players and reset to two-year terms. Dressing-room leaders and clique references refresh immediately after roster changes.

At weeks 12 and 24, each league's last-place manager (by the displayed ranking) is eligible for dismissal if the club has at most 0.9 points per game, with 80% probability; a table with no games played is skipped. Background exchanges at weeks 8, 18 and 31 pair two clubs at most one tier apart that share an outfield position. Squad turnover is described in the lifecycle section below. Event IDs and name parameters are deterministic and preserve the display names at the event date.

### Squad lifecycle (hardening pass)

All constants are in `CONFIG.world.lifecycle`; the logic is `src/engine/world/lifecycle.ts`. Only clubs in simulated leagues are processed. Clubs below the frontier are dormant: no development, finances or review.

- **Retirement** (intake week, week 31): probability by age is 0.06 at 33, 0.12 at 34, 0.24 at 35, 0.40 at 36, 0.55 at 37 and 0.70 from 38; age 41 or older always retires.
- **Contracts**: a contract whose end season is the current season (or earlier) is renewed when the player ranks inside the club's top 17 by squad value or is 21 or younger, and is at most 34. Otherwise the player is released. Squad value is `ability + (age < 23 ? 0.5 × max(0, potential − ability) : 0) − (age > 30 ? 2 × (age − 30) : 0)`. Renewals and signings run 2–4 seasons under 23, 1–2 from 30 and 1–3 otherwise. Wage is `max(50, round(ability² × (0.12 + reputation/1000)))`, with the usual bonus and clause multipliers.
- **Academy**: two players aged 16–18 per club, placed where the squad is furthest below the generated 22-player template (no third keeper by default).
- **Trimming**: above 26 players, the lowest-value surplus is released while keeping minimums of 2 GK, 7 DEF, 5 MID and 5 ATT.
- **Signings** (intake week and weeks 8/18): clubs sorted by reputation sign the best free agent of the needed group whose ability is at most the club's top-eleven mean plus 4, until they reach 23 players and every minimum. If no free agent fits a minimum, a trialist aged 19–27 is generated.
- **Free agents** leave professional football after one unsigned season at 30+, or two unsigned seasons at any age. Before that, they keep developing.
- **Readmission**: a dormant club returning to a league retires players aged 37+ (each replaced by a generated player of the same position) and renews expired contracts. Feeder admissions reuse the highest-reputation unclaimed dormant club in the same region before creating a new club.
- **Rollover**: retired players become `ArchivedPlayer` records, events before the previous season are dropped, and managers not employed by any club are removed.

Measured with seed `long-run` over ten national seasons in Node (compact JSON size of the world):

| Point     | Clubs (non-league) | Players (free agents) | Archived | World JSON |
| --------- | ------------------ | --------------------- | -------- | ---------- |
| Generated | 959 (0)            | 21,098 (0)            | 0        | 37.5 MiB   |
| End S1    | 1,066 (107)        | 25,391 (0)            | 0        | 50.8 MiB   |
| End S5    | 1,089 (129)        | 28,669 (1,528)        | 5,260    | 60.7 MiB   |
| End S10   | 1,097 (138)        | 30,471 (2,233)        | 13,482   | 67.2 MiB   |
| Start S11 | 1,097 (137)        | 28,867 (2,233)        | 15,131   | 58.9 MiB   |

Two full careers (Phase 4.1, `npm run soak -- --generations 2`, seed `endurance`): a 17-year-old retires at 33 after 17 seasons, then their child plays 17 more, 34 national seasons in all, exported and re-imported at every season end.

| Point                | Export (compact save) | Season simulation | Export / import |
| -------------------- | --------------------- | ----------------- | --------------- |
| End S1 (age 17)      | 52.2 MiB              | 19.3–24.3 s       | ≤ 0.7 s / 1.1 s |
| End S5 (21)          | 62.3 MiB              |                   |                 |
| End S17, retirement  | 77.5 MiB              |                   |                 |
| End S18, child at 17 | 78.2 MiB              |                   |                 |
| End S34, retirement  | 93.8 MiB              |                   |                 |

Growth slows from 3.4 MiB per season at first to about 1 MiB per season after ten, so the largest save measured is 73% of the 128 MiB import limit; peak Node heap was 1.7 GB. At about 1 MiB per season a third full career would end near 110 MiB; compaction (with migration tests, keeping every historical person and achievement) belongs before careers that long are supported; release 1.0 adds it ([Retention](#retention-release-plan-step-36)). Awards that any career's legacy names are never dropped, so the save validator allows up to `CONFIG.career.honours.awards.maxRecords` (5,000 from 1.0) while ordinary awards are trimmed at `recordLimit` (400).

Before this pass the same measurement grew ~15 MiB per season and a season-3 backup (134.4 MB pretty-printed) exceeded the 128 MiB import limit. Growth is now about 1.3 MiB per season, mostly the compact retiree archive. Mean squad age moves from 26.9 at generation to about 25 and then holds; squads hold 23–26 players.

**Known balance issue, deferred to milestone 4:** mean ability still rises over time (top tier 66 → 72, sixth tier 19 → 27 after ten seasons, rising more slowly each season). Generated adults start below their potential and develop toward it, and the 60-week national calendar applies development 60 times a season against the 34-week calibration. Milestone 4 owns the ageing curve and attribute development and should recalibrate both, including generation, so that tiers stay stable.

### Persistence and worker boundaries

`simulateWeek` copies its input and returns a new JSON-serializable world. Resuming after a JSON save preserves the RNG state, results, events and subsequent seasons exactly. Generation, week advancement and full-season loops run in the module worker, which simulates in place (`{ inPlace: true }`) because it owns its world; the season loop emits progress and autosave checkpoints between each week (34 for legacy; 60 for national-v1), awaiting acknowledgement before continuing. The engine imports no browser or React modules.

Completed seasons archive all final tables, champions, cup winners and planned league movements. Starting another season retains people, club finances, active contracts, events and season summaries, and replaces current fixtures/results/cup stages; old detailed results are intentionally omitted from the next season's active fixture maps. Released free agents continue attribute development/decline and remain subject to the same yearly retirement check. A historical compact-world Node measurement generated the initial 7,630,528-byte JSON world in about 34 ms and advanced 34 weeks in about 1.95 seconds; the completed world was approximately 9.16 MB. These timings exclude worker message cloning and IndexedDB checkpoints and vary with hardware.

## National-v1 structure and calendar

Simulating a national week in Node took about 500 ms before the hardening pass, about two thirds of it the whole-world deep copy. With in-place simulation and dormant squads skipped, it takes 72–97 ms across ten seasons, plus 0.6–0.8 s to validate a completed world.

`CONFIG.world.nationalWeeksPerSeason` is 60 abstract game weeks. Calendar consumers use `getSeasonWeeks(world)`; legacy worlds keep 34. Initial national generation contains 959 clubs × 22 players = 21,098 players across 52 league groups. English tiers five/six supply the semi-professional route; other countries include every regional group through tier four. Full group sizes, per-club match counts and movement rules are in [REALISM.md](REALISM.md).

The circle scheduler generates two cycles with opposite home assignments. For an even group of `n`, it schedules `2 × (n − 1)` rounds/matches per club. For an odd group, there are `2 × n` calendar rounds with two byes per club and still `2 × (n − 1)` matches. Regional membership/capacity can change after movement, so later schedules derive from actual membership.

National cup windows are weeks 5, 11, 17, 23, 29, 35, 41, 47 and 53, day 4. Six national knockouts admit all simulated clubs in their country; Italy adds a tier-three cup. Fields use byes to reach valid knockout brackets. These are game adaptations, not exact real domestic cup qualification rules. Drawn knockout fixtures use penalties; penalties do not inflate player goals or standings.

Postseason ties/league phases begin when their prerequisite results complete. Phase tables are separate from regular tables, with points reset except for Liga 3 survival bonuses. Two-leg aggregates resolve only after both legs; higher-rank advantage, extra time or penalties depend on the saved tie rule. Completed movement is archived and applied simultaneously at rollover, including reserve demotions and regional allocation. Feeder admissions below the simulated frontier can increase total clubs/players even when active division sizes remain balanced.

Portugal Liga 3 survival bonus is `0` for first-phase totals below 10; otherwise `11 − rank + clamp(floor((points − 10) / 5), 0, 4)` for ranks 5–10. Exactly ten explicitly receives rank bonus. Other conditional thresholds are fixed sporting rules, not score-balancing knobs: Serie B automatic third promotion requires a lead strictly greater than 14, Serie B survival omission strictly greater than 4, Serie C survival omission strictly greater than 8, and Serie D survival omission at least 8.

The shared background Poisson, financial, AI development and event formulas above currently apply to both formats. Transfer, manager and academy event weeks remain 8/18/31, 12/24 and 31 respectively; national generation changes sporting schedules rather than doubling yearly intake. However, 60 game-week finance/development/recovery ticks instead of 34 change the season's cumulative effects. They are deliberate current calendar consequences requiring later career balancing, not evidence of real annual economic/ageing calibration.

National generation adjusts lower-tier reputation/economics for semi-professional clubs and retains deterministic country-specific identities. Profiles and country modules hold fixed competition rules; `CONFIG.world` holds numerical generation/score/development tuning. Timings and payload sizes above refer only to compact worlds. National worker cloning, checkpoints, IndexedDB writes, rollover growth and UI performance require their own measurements in [VERIFICATION.md](VERIFICATION.md).

`CONFIG.workers.transportBatchEntries = 32` bounds graph-transfer packets, and `transportYieldMs = 8` yields the sender between batches. The receiver publishes only completed snapshots. These are transport tuning values, independent of simulated time and RNG. Save validation, JSON conversion and IndexedDB storage run in a persistent worker; weekly simulation still waits for the durable save acknowledgement.

## Interactive matches

All match tunables are exposed through `CONFIG.match` in `src/engine/config.ts`. The pure command engine produces role-specific opportunities and transparent probability factors. [Match balancing](MATCH-BALANCING.md) records the sporting formulas, calibrated distributions and report calculations. Friendly rewards are calculated performance values until milestone 4 supplies progression.

## Development and ageing (milestone 4)

All constants are in `CONFIG.world.development`; the logic is in `src/engine/ageing.ts`.

**Potential.**

- Since development version 2, `potential` is a player's peak overall ability, not an attribute ceiling.
- Generation draws it as `0.75 × club reputation + 13 ± 8`.
- An attribute's peak is `potential + positional emphasis (8 on the position's three key attributes) + offset`. The offset is a stable ±10 value derived from the player id and attribute name, so every player keeps a distinct profile without storing a second attribute set.
- Untrained attributes (an outfielder's goalkeeping; a keeper's outfield technique and physique) are static values in 1–25.

**Age curves.** Each category scales the peak by age, interpolated linearly between these points:

| Category                            | 16   | 18   | 21   | 23–24     | 26–28                | 30   | 32   | 34–35     | 37   | 40   |
| ----------------------------------- | ---- | ---- | ---- | --------- | -------------------- | ---- | ---- | --------- | ---- | ---- |
| Pace, acceleration                  | 0.84 | 0.91 | 0.97 | 1.00      | 1.00 (26), 0.96 (28) | 0.90 | 0.83 | 0.72 (35) | —    | 0.60 |
| Strength, stamina, agility, jumping | 0.80 | 0.88 | 0.95 | 1.00 (24) | 1.00                 | 0.96 | 0.91 | 0.85 (34) | 0.76 | 0.68 |
| Technical                           | 0.76 | 0.83 | 0.90 | 0.96 (24) | 1.00                 | 1.00 | 0.97 | 0.93 (34) | 0.86 | 0.80 |
| Mental (incl. aggression)           | 0.70 | 0.77 | 0.84 | 0.91 (24) | 0.96 (27)            | 1.00 | 1.00 | 1.00 (34) | 0.97 | 0.93 |
| Goalkeeping                         | 0.72 | 0.80 | 0.87 | 0.93 (24) | 0.98 (27)            | 1.00 | 1.00 | 0.95 (35) | 0.89 | 0.80 |

**AI development.**

- Each week, every trained attribute moves one point toward `peak × curve(age)`.
- The chance is `min(0.9, |gap| × rate / seasonWeeks)`, where rate is `0.75 × professionalism factor` for growth and `0.75` for decline. Professionalism factor is `0.6 + professionalism/100`.
- So a gap closes by roughly three quarters each season, independent of calendar length.
- Generation places players on their curve (±2), so new worlds start at equilibrium.
- Worlds without `developmentVersion: 2` are recalibrated once on their next simulated week: `potential := trained ability / weighted curve(age) − mean emphasis`.

**Measured** (seed `drift-check-2`, six national seasons): mean ability by tier at generation is 67.3 / 56.6 / 46.5 / 36.2 / 26.6 / 20.0. After six seasons it is 64.3 / 55.7 / 44.9 / 36.8 / 26.5 / 21.6, stable from season three onward. Before development version 2 the top tier rose from 66 to 72 over ten seasons.

**Lifecycle adjustment.** Squad value now subtracts 1 per year over 30 (was 2), and expiring contracts renew up to age 35 (was 34). The share of players aged 29+ at season start holds near 29%.

## Career progression (milestone 4)

All constants are in `CONFIG.career`; the logic is in `src/engine/career/`.

**XP and levels.**

- Match XP is the report's performance XP (`minutes × 1.2 + max(0, rating − 6) × 25 + goals × 30 + assists × 20 + objectives × 15`), multiplied by:
  - opposition: `clamp(1 + (opponent reputation − own reputation) × 0.01, 0.8, 1.3)`;
  - importance: league 1, promotion/survival phase 1.1, cup 1.15, playoff tie 1.25, final 1.5.
- Extra time after an interactive 90 minutes is simulated with the background rule, using only the players on the pitch at 90 minutes; each of them plays 30 extra minutes, and a player already substituted takes no part. The career player's simulated extra-time goals and assists count in their record, statistics, contract bonuses and objectives, add the match engine's goal and assist rating credit (+0.6 each, within 3–10, rounded to 0.1) and enter performance XP and fame through the same formulas, with 30 more minutes. Penalties decide the winner and are never goals. The match report shows these finalized values.
- Going from level n to n + 1 needs `round(300 × 1.06^(n − 1))` XP, up to level 99.
- Each level grants 8 attribute points and 1 skill point.
- Auto-played seasons in Node reached about level 11 in a first season (about 39 appearances).

**Attribute costs.**

- The soft cap for an attribute is `(potential + positional emphasis) × curve(age)`, with no hidden offset.
- Raising an attribute costs 1 point below the cap, 2 within five above it, and 3 beyond. Pace and physical attributes cost one more from age 29. 99 is the maximum.
- Outfield players cannot raise goalkeeping attributes; keepers raise goalkeeping and mental attributes.

**Creation.**

- Age 16–18, potential 74–88.
- Starting attributes are the trial club's average ability for the position family, minus 3, plus the archetype's emphasis, plus half the positional emphasis, ±2, capped by the age-adjusted cap.
- The archetype's tier-one skill is granted free.

**Skill tree.**

- 49 skills in 8 branches: finishing, creativity, dribbling, defending, physical, mentality, set pieces, goalkeeping.
- Costs and minimum levels by tier: tier 1 costs 1 point from level 1; tier 2 costs 2 from level 5; tier 3 costs 2 from level 12; tier 4 costs 3 from level 20.
- Every skill grants small permanent attribute bonuses and one or more of:
  - boosted key-moment choices (`TRAIT_BOOSTS`, success odds ×1.2);
  - an unlocked key-moment choice (`requiredTraitId`);
  - a systemic effect: Professional ×1.2 training gains; Second Wind ×0.7 training fatigue; Iron Man halves injury risk; Big Game Player ×1.1 odds on every choice in fixtures of importance above 1; Leader and Captain's Voice raise leadership, which decides the captaincy.

**Training.**

- Three weekly sessions plus an optional mentor session.
- Gain per session is low 0.08, normal 0.13, high 0.19 attribute points (mentor 0.15), multiplied by:
  - learning by age: 1.3 at 16, 1.15 at 20, 1.0 at 24, 0.85 at 28, 0.65 at 32, 0.5 at 36;
  - `(0.6 + professionalism/100) / 1.1`;
  - Professional.
- A mentor's lead in the focus adds up to +50%.
- A group focus splits its gain across the group's trainable attributes. Progress above the soft cap is halved and stops five points above it.
- Learning a position adds familiarity 2 / 4 / 6 by intensity (×1.5 with a mentor).
- Fatigue per session is low 1, normal 2, high 5, extra 3, recovery −12, against the weekly −10 recovery every player receives.

**Injuries.**

- Risk per session is low 0.002, normal 0.005, high 0.013, extra 0.004, plus 0.008 per match.
- Every risk is multiplied by `(1 + fatigue/50) × (0.5 + injury proneness/100)`, and by 0.5 with Iron Man.
- Types and weights: knock 30 (1–2 weeks), muscle strain 22 (2–4), ankle sprain 16 (2–5), hamstring strain 14 (3–6), groin strain 8 (3–6), calf tear 6 (5–9), broken foot 2.5 (8–14), knee ligament 1.2 (16–30).
- A knee ligament injury is career-threatening 25% of the time; on recovery it costs 6 pace and 6 acceleration.
- Rushing a return cuts the remaining weeks to 60% (minimum 1), then risks a re-injury of the same kind in each match for six weeks with probability 0.15.
- Auto-played Node seasons saw 7–9 injured weeks per season at default intensities.

**Ageing for the career player.** Past a category's peak (pace 26, physical 28, technical 30, mental 34, keeper 33), attributes above the age-adjusted cap decline toward it using the AI decline rate. The player never grows automatically.

**Hidden attributes.** These are revealed at 5, 15, 30, 50 and 80 appearances, in this order: professionalism, consistency, injury proneness, big-match temperament, ambition.

## Career market (milestone 5)

Every constant lives in `CONFIG.career.market` (`src/engine/config.ts`).

**Windows.** Summer covers weeks `floor(0 × W) + 1` to `ceil(0.13 × W)`; winter covers `floor(0.47 × W) + 1` to `ceil(0.55 × W)`, where W is the season's weeks. That gives 1–8 and 29–33 nationally, and 1–5 and 16–19 in compact worlds.

**Market value.** `150,000 × e^(0.07 × (ability − 80)) × age factor × contract factor`, rounded to 100 Cr.

- Age factor:
  - up to 21: `min(2.5, 1 + 0.03 × (potential − ability))`;
  - under 28: `1 + 0.015 × gap`;
  - 28–30: 0.85;
  - after 30: −0.12 a year, floored at 0.2.
- Contract factor by full seasons left after this one: 0 → 0.55, 1 → 0.8, 2+ → 1.
- This curve tracks club budgets, which scale with reputation²: a sixth-tier player around ability 25 is worth a few thousand credits, and a top-flight player around ability 84 about 200,000.

**Wages.** The generation formula `ability² × (0.12 + reputation / 1000)`, with a floor of 50, times a role factor: key 1.15, rotation 1, backup 0.85, youth 0.8. Bonuses follow the wage:

- appearance: 10% of the weekly wage;
- goal: 15%;
- clean sheet: 12%;
- loyalty: 4× the weekly wage.

**Role a club can promise.** The player's rank among available teammates in the same line, against the line's slots (GK 1, DEF 4, MID 3, ATT 3):

- inside the slots minus one: key;
- up to one beyond the slots: rotation;
- otherwise youth (age 20 or under) or backup.

For goalkeepers, first choice is key.

**Selection.** The chance of starting is:

```
role base (key 0.97, rotation 0.85, backup 0.45, youth 0.6)
+ 0.08 if inside the line's slots, else −0.05 per place outside (at most 4 places)
+ 0.003 × (form − 60)
+ 0.002 × (manager trust − 50)
− 0.15 if fatigue is above 70
```

It is clamped to 0.05–1; a key promise is at least 0.9. The draw is seeded by fixture. The promise is broken when, after at least 10 matchdays, starts fall below 70% (key) or 40% (rotation).

- In an auto-played compact season, a trial striker ranked fifth of seven attackers had a chance of about 0.62. That was before the rotation base rose from 0.8 to 0.85 and the per-place penalty fell from 0.06 to 0.05.

**Scouting.**

- Visibility by tier: 1.0, 0.85, 0.7, 0.55, 0.45, 0.4.
- Performance factor: `clamp(0.3 + 0.9 × (recent average rating − 6), 0.1, 2)`, from the last six matches within twelve weeks. With no recent match, confidence falls by 4 a week.
- A transfer candidate:
  - is active and not a reserve team;
  - has reputation at least the parent's minus 5;
  - has a first-team level at most the player's projected ability plus 6;
  - has a level at least the parent's minus 2.
- Projected ability adds `min(10, 0.3 × (potential − ability))` up to age 21.
- A new interest starts with chance `0.04 × performance × visibility × (1 + network/200)`, multiplied by `0.35 × (1 + network/150)` for clubs abroad. At most 10 transfer and 4 loan interests are tracked.
- Weekly confidence growth: `performance × 10 × (1 + network/200) − 3 ± 2`.
  - Clubs move to scouting at 35. They are ready to bid at 70 after 4 weeks, or at 50 after 2 weeks for loans.
  - A club that no longer fits loses 10 a week.
- Ready clubs bid with chance 0.4 a week, with at most 2 open offers. Loan offers come with chance 0.5 after a loan request, 0.15 otherwise.

**Club talks.**

- Asking price: `value × role factor`: key 1.5, rotation 1.2, backup 0.9, youth 1.1. It is ×0.85 after a transfer request.
- The opening bid is 0.8 × value; the buyer's ceiling is `min(transfer budget, value × (1 + 0.005 × confidence))`.
- A release clause at or below the asking price that the buyer can afford is paid outright.

**Personal terms.**

- The opening wage is 0.95 × the market wage for the role the club can promise. A renewal offers at least the current wage +5%.
- Length by age: 4 seasons up to 21, 3 up to 26, 2 up to 30, then 1.
- The signing-on fee is 4 weeks' wage (2 for renewals).
- The release clause is 2.5 × value; clubs with reputation 75 or more refuse clauses.
- The club's limits:
  - maximum wage: `opening × (1 + 0.12 + 0.0025 × agent negotiation + 0.0025 × (confidence − 70))`;
  - best role: one step up only with confidence 85 or more;
  - length: ±1 season;
  - minimum clause: 1.5 × value;
  - maximum signing-on fee: `opening × (6 + 0.05 × agent negotiation)`.
- Patience is 2 counter-offers, 3 with an agent of negotiation 60 or more. A wage demand above 1.3 × the ceiling ends the talks.
- The agent's estimate of the ceiling is off by at most `(100 − negotiation) / 250`.

**Agents.** There are eight. Pool position i of 8 sets:

- base skill `35 + 45 × i/7` (±4);
- minimum standing `55 × i/7`.

Kind adjustments:

- aggressive: +15 negotiation, 10–12% commission;
- connected: +15 network, 7–9% commission;
- cheap: −8 to both, 3–5% commission.

Standing is `0.55 × ability + 0.45 × club reputation + min(15, fame / 25)`.

- Agent pitch chance per week: `0.0025 × network`, doubled for connected agents.
- Advice comes at most every 8 weeks. Underpaid means the market wage is 1.3× the current wage or more.

**Renewals.**

- In a final season, from 25% of the season, the club offers with chance 0.25 a week.
- An outgrown contract (market wage 1.4× or more) brings improved terms with chance 0.1 a week.
- Neither happens within 16 weeks of an earlier renewal offer.
- Asking for a new contract works when underpaid by 15% or more, in a final season, or with a stronger role earned. Manager trust must be at least 35, and the player must wait 8 weeks between requests.

**Loans.**

- The loan club pays 50–100% of the wage, in steps of 5%.
- There is an option to buy at 1.1 × value with chance 0.35. It is taken up after five or more loan matches averaging 6.8 or more.
- Players asking for a loan, or rarely picked youth and backup players (3 or more drops, under 40% starts), attract loan clubs.

**Measured behaviour** (Node, auto-play, accepting every offer):

- Compact world: a 17-year-old trial striker drew interest within weeks and moved up three times in three seasons, for fees of 15,700–17,200 Cr.
- National world: two moves in two seasons, for fees of about 5,000 Cr in non-league.
- Choosing a bigger club where the role is backup or youth reduces starts sharply. That is the trade-off the role promise makes visible.

## Social systems (milestone 6)

Constants live in `CONFIG.career.social`.

**Morale.**

- Weekly: `morale += (target − morale) × 0.3`, where `target = clamp(50 + Σ parts, 0, 100)`.
- Every part is bounded to ±10, except results (±12):

| Part          | Formula                                                                                                                          |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Results       | 3 × (wins − losses) in the club's last 4 matches                                                                                 |
| Playing time  | 20 × (start rate − expected), expected key 0.9, rotation 0.7, backup 0.4, youth 0.5; counted from 3 matchdays, not while injured |
| Trust         | 0.2 × (trust − 50)                                                                                                               |
| Chemistry     | 0.2 × (average teammate chemistry − 50)                                                                                          |
| Dressing room | 0.15 × (mood − 50)                                                                                                               |
| Culture fit   | 0.2 × (fit − 50)                                                                                                                 |
| Fans          | 0.1 × (fan affection − 50)                                                                                                       |
| Media         | 0.6 × coverage                                                                                                                   |
| Situation     | injury −8; pending transfer request −5, unless the promise was broken                                                            |

- Without a match, form moves 10% toward 50 each week.

**Morale in key moments.** Odds × `clamp(1 + (morale − 70) × 0.002, 0.92, 1.08)`. The 10,000-match calibration with this factor gave 2.744 goals per match, home 1.509 and away 1.226. Away upsets were 26.2% at a 15-point gap and 17.7% at a 45-point gap.

**Culture fit.** `clamp(55 + Σ parts, 0, 100)`, using `c(x) = (x − 50)/50`:

- ambition: `c(ambition) × c((winNow + reputation)/2) × 12`;
- youth: `c(youth) × 10` up to age 21, or `−c(youth) × 4` from 28;
- discipline: `c(discipline) × c(temperament) × 10` (temperament read as composure);
- loyalty: `c(loyalty) × 8` at fan-owned clubs;
- style: `0.8 × (style-attribute average − overall)`, ±10;
- attacking: `±6 × c(attacking)`, positive for attackers;
- sociability: `c(sociability) × 4`.

**Cliques.**

- Groups: young (22 and under), seniors (29+), internationals (3 or more mid-career foreigners), core.
- Influence is `size share × 60 + leader leadership × 0.4`.
- Affinity starts at 60 for the player's own group and 45 for others. Each week it drifts 5% toward `50 + 0.3 × (mood − 50)`.
- A rating of 7.5 or more adds 1.5 to every group; below 5.5 removes 1.5.
- Mood: `0.85 × mood + 0.15 × (50 + 6 × (wins − losses in the last 5) + 0.2 × (standing − 50))`.
- Seniors' affinity above 65 adds 0.3 manager trust a week; below 35 removes 0.3.

**Teammates.**

- Up to 6. Compatibility is `50 + 8 (same clique) + 4 (same nationality) + 0.2 × (mean sociability − 50) − 0.1 × |temperament gap| + 0.1 × (fit − 50)`, clamped to 5–95.
- Weekly change: `+0.5`, `+1` if the teammate is in the XI when the player played, `+0.1 × (compatibility − chemistry)`, and `+0.02 × (their clique's affinity − 50)`.
- The 30 most recent former-teammate relationships are kept.

**Performance reactions.**

| Rating      | Trust | Fans |
| ----------- | ----- | ---- |
| 7.5 or more | +2    | +2   |
| 6.8 or more | +1    | +1   |
| below 5.5   | −2    | −1.5 |

Each goal adds 1 fan affection.

**Rival.**

- Chosen within a year of age and 12 ability points, scored by `5 × |age gap| + |ability gap| + 3 (other position) + 10 (abroad)`.
- Potential is set to the player's ±2. Intensity starts at 30, rises 6 per meeting and 4 per season, and media answers add their stated amount.
- In a window, once their ability is 4 or more above their club's first team, the rival moves with chance 0.35 a week. The new club has higher reputation, a first-team level within −6/+2 of the rival, and the budget for their value.

**Media.**

- 150 items kept. Questions lapse after 2 weeks; silence costs 1 fame.
- The same topic waits 6 weeks before it is raised again.
- Press after a match comes with chance 0.5, a big match 0.6, a transfer rumour 0.2, the rival 0.1 (at intensity 40 or more), and being dropped 0.4.
- Coverage: `0.8 × coverage + 0.5 × the week's post sentiment`, within ±10.
- Likes: `3–40 + 0.5 × fame`.

**Measured (Node):** a compact career season produced:

- about 8 press questions, 18 headlines, 36 fan posts and 10 rival posts;
- final morale of 50–57 and chemistry of about 63.

A national career week costs about 330 ms with auto-play, against 251 ms for a plain week.

## Lifestyle (milestone 7)

Constants live in `CONFIG.career.lifestyle`; items live in `engine/career/lifestyle/catalogue.ts`.

**Fame levels.**

- Fame thresholds for levels 1–10: 0, 20, 50, 100, 170, 260, 380, 530, 720, 950.
- Deals allowed at each level: 0, 1, 1, 2, 2, 2, 3, 3, 3, 4.

**Sponsors.**

- From level 2, with no open offer and a free deal slot: an offer with chance 0.15 a week, only when the club has at least 10 fixtures left. The offer lapses after 3 weeks.
- Weekly fee: `30 × 1.6^(level − 1) × brand scale`, where brand scale is 0.8–1.8. Bonus: 8 × the fee.
- Obligations are scaled to the fixtures left (R):

| Obligation                           | Target |
| ------------------------------------ | ------ |
| Starts                               | 0.45R  |
| Goals (attackers)                    | 0.25R  |
| Clean sheets (keepers and defenders) | 0.2R   |
| Average rating (midfielders)         | 6.6    |
| Press answers (drinks, apparel)      | 0.08R  |
| Fan affection (watches, cars, tech)  | 45     |
| Boots (boots brands)                 | worn   |

- Fame: +3 for a completed deal, −3 for a failed one, −2 for breaking the boots obligation.

**Celebrations.** +2 fame per goal with the signature celebration in fixtures of importance 1.15 or more (cup, tie, final).

**Lifestyle items.**

| Item           | Fame level | Cost    | Upkeep a week | Morale |
| -------------- | ---------- | ------- | ------------- | ------ |
| City hatchback | 1          | 2,500   | 20            | +1     |
| Sports coupé   | 3          | 18,000  | 120           | +2     |
| Grand tourer   | 5          | 60,000  | 320           | +3     |
| Hypercar       | 8          | 180,000 | 800           | +4     |
| Town flat      | 1          | 6,000   | 50            | +1     |
| Townhouse      | 3          | 40,000  | 220           | +2     |
| Family home    | 5          | 110,000 | 450           | +3     |
| Villa          | 8          | 320,000 | 1,200         | +5     |

- The morale part is the best car plus the best home, within ±8. It is −3 more when upkeep exceeds half the weekly wage.
- Resale: 60% for cars and homes.

**Investments.**

| Product  | Weekly return | Fame level | Minimum |
| -------- | ------------- | ---------- | ------- |
| Bond     | 0.1%          | 1          | 1,000   |
| Fund     | 0.25% ± 0.4%  | 3          | 5,000   |
| Start-up | 0.4% ± 3%     | 5          | 10,000  |

Returns are seeded by world, week and asset. Stakes come in fixed amounts: 1,000, 5,000, 10,000, 25,000, 50,000 or 100,000.

**Cosmetics.** Unlocked by fame level, or earlier with tokens:

- hairstyles and accessories: 20–80 tokens;
- boots: 30–200;
- socks: 20–60;
- armbands: 30–150;
- celebrations: 20–150.

**Challenges.**

- Daily targets: play 1, weeks 2, press 1, goal 1, assist 1, 7.0+ rating 1.
- Weekly targets: play 5, wins 3, goals 4, 7.0+ ratings 3, weeks 8, press 3, XP 600.
- Defenders' goal and assist challenges become clean sheets at half the target.
- Rewards: 10 tokens daily, 40 weekly, plus a locked cosmetic on weekly challenges with chance 0.5.

**Measured (Node):**

- A compact career reached fame level 3 in its first season and 4 in its second; it signed one deal, which failed at 4 of 5 starts.
- A national career week costs about 299 ms with auto-play, against 267 ms for a plain week.

## Honours (milestone 8)

Constants live in `CONFIG.world.continental` and `CONFIG.career.honours`.

**Continental cups.**

| Country  | Champions Cup places | Shield places |
| -------- | -------------------- | ------------- |
| England  | 6                    | 5             |
| Spain    | 6                    | 5             |
| Italy    | 6                    | 5             |
| Germany  | 5                    | 6             |
| France   | 5                    | 6             |
| Portugal | 4                    | 5             |

- Each cup has 32 clubs: eight groups of four, from four pots by reputation.
- Group matchdays fall in weeks 8, 12, 16, 20, 26 and 30. The round of 16, quarter-finals, semi-finals and final fall in weeks 38, 44, 49 and 55, all on day 2.
- A club in a continental cup adds 0.2 to the player's scouting visibility.

**International football.**

- Windows at 18%, 42% and 68% of the season, with two matches each. Squads are 3 goalkeepers, 8 defenders, 7 midfielders and 5 attackers. Age limits: Under-19 up to 19, Under-21 up to 21.
- Selection score: `ability + 0.1 × form + min(14, 0.03 × fame)`.
- Nation rating: the mean ability of the first eleven (1 GK, 4 DEF, 3 MID, 3 ATT). A guest nation has a fixed rating, 10 lower at youth level.
- Goals: Poisson with mean `max(0.2, 1.3 ± (home − away) × 0.035 / 2)`. In window matches, the player's nation gets +1 rating at home. Knockout draws go to penalties, 50/50.
- The player plays if they would start (rank in their line within the starter slots), or otherwise with chance 0.4. Each of their side's goals is theirs with the line's goal share (GK 0, DEF 0.04, MID 0.12, ATT 0.28), or their assist with the assist share (0, 0.05, 0.14, 0.12).
- Match rating: `6.2 + result (+0.5 win, −0.4 loss) + 0.8 × goals + 0.4 × assists ± 0.4`, within 3–10.
- Reward per cap: +1 fame (senior) and 120 XP. Per goal: +2 fame (senior, +1 at youth level) and 30 XP. Winning a tournament while in the squad: +10 fame.
- Kept: the last 120 international matches and 30 tournaments.

**Awards.**

- Award score: `10 × average rating + 1.5 × goals + 1 × assists`. For the month: `10 × average rating + 0.6 × goals + 0.4 × assists`.
- Minimum appearances: 2 for a month, 10 for a season. A month is five weeks. Young player: 21 or under.
- Scope (Phase 1.3): player of the month, the Golden Boot, MVP and team of the season count only matches in the career player's league, read from its current-season competition lines. A player who left the league keeps what they earned there; one who joined brings nothing from elsewhere; minimum appearances are league appearances. The young player award, the Golden Ball and the season-goals record count all club competitions. Internationals count in none of them. Second-phase league tables (promotion or survival phases) and play-off ties are separate competitions and do not count for league awards.
- Season statistics: one line per competition, club and player of appearances, minutes (extra time included), goals, assists, clean sheets and rating total. A full national season holds about 27,000 lines (about 1 MB of a 55 MB world); they are cleared at rollover, so awards, records and career match records are the lasting history. A world saved before Phase 1.3 keeps the earlier all-competition baselines for the rest of that season and starts complete statistics at its next season.
- Golden Ball bonuses: league champion +10, top four +5 (top division only); continental winner +10 or finalist +5 (half for the Shield); international tournament winner +8.
- Fame: player of the month +3; season awards +6; Golden Ball +25; Golden Ball shortlist without winning +5.

**Club trophies (Phase 1.4).** A title is decided when a league's fixtures are complete, its country's regular season is over (national worlds create deciders such as Italy's level-points ties only then) and no championship tie between its clubs is open, when a cup's final is played, or (Portugal's Liga 3 and Campeonato) when the deciding promotion league or final ends. The career player earns the trophy the week it is decided if they made a competitive appearance for the winning club in that campaign: the league, the cup, or every phase of a multi-phase division. Moving away afterwards keeps it; joining the winners afterwards, or never playing for them, earns nothing. Each title is recorded once. A world without complete season statistics keeps the earlier rule (titles won by the player's club at season end) for the rest of that season.

**Retirement and legacy.**

- Retirement is optional from 32 once the season is complete, and forced at 40.
- Hall of Fame score: `0.5 × appearances + 2 × goals + 1 × assists + 1 × caps + 15 × trophies + 10 × awards + 40 × Golden Balls`. (Superseded by the shared achievement record; see below.) Players without a legacy are scored on their club numbers; a former career player is compared by their legacy's saved score, which includes honours. Rank is among all active, retired and archived players, each counted once.
- A child gets +3 potential, `min(30, round(0.1 × parent fame))` fame and 10% of the parent's savings.
- A retired former teammate aged 34 or over takes a vacant manager's job with chance 0.4.

**Moments and Chronicle.** Late means the 85th minute on; "wonder" means a goal from a choice of 20% probability or less. Each player keeps 40 moments and 600 Chronicle entries.

## Accessibility and audio (milestone 9)

**Kit clash.** `CONFIG.accessibility.kitClash = 22`: the smallest CIE76 difference between two shirt colours across typical vision, protanopia, deuteranopia and tritanopia (Machado et al. 2009, full severity). For reference: red and green measure 8.9 for protanopia (a clash); blue and teal 8.8 for tritanopia (a clash); navy and purple 5.2 (a clash); maroon and red 26.8 (distinct); red and white 57.7 (distinct). Fewer than 5% of generated clubs have a home kit that clashes with both their away and third kits.

**Team colour against its surfaces** (release 1.0, step 5.1, review U19). `CONFIG.accessibility.surfaceClash = 15`: the smallest CIE76 difference, across the same four kinds of vision, between a side's colour and a surface it is drawn on: the grass (`#2f7a4f`), the card in each theme (`#ffffff`, `#192c23`) and the always-dark scoreboard (`#14251e`). A shirt that vanishes into the grass even with typical vision (green on green) is drawn in another colour of its kit that stands out there and stays distinct from the other side (`kitClash`); any colour still under the threshold on a surface is outlined there: a light ring on the pitch, an ink ring on the card of the matching theme, a light ring on the scoreboard. On a probe of 1,918 match-ups, 25% of shirt colours are ringed on the grass (mostly reds, for red-green colour blindness), 8% on the light card (white and pale kits) and 11% on the dark card (navy, black, maroon).

**Choice value hint** (release 1.0, step 5.1, review M14). `CONFIG.match.valueHint = { tie: 0.002, costly: 0.01 }`, presentation only: each key-moment choice's expected goal swing (`expectedImpact`, the value auto-play and coaching use) against the best on offer. Within `tie` of the best is "best value", `costly` or more below it "costly", the rest "even"; a moment whose choices all lie within `tie` shows them all as even. With match-21's spreads (median 0.010 goals between best and worst) about 37% of choices read best value, 38% even and 25% costly.

**Audio levels** (`src/audio/`). Default volumes: master 0.8, effects 0.8, crowd 0.6. Peaks at render: tap and toggle 0.35; confirm, moment and error 0.45–0.5; reward 0.55; level-up 0.6; whistles 0.5; roar 0.85; groan 0.75; crowd loop 0.6. The crowd bed plays at `crowd volume × (0.25 + 0.75 × level)`, where the level is 0.1 before kick-off, 0.2 while paused, `0.3 + 0.5 × |momentum − 50| / 50` while playing, 0.55 at a key moment and 0.15 at half-time; changes fade over 0.7 s. Sounds render at 22,050 Hz, mono, 16-bit.

## Selection and coaching (Phase 5)

Formation-aware selection (`CONFIG.selection`): `version` 1 marks worlds that use it (new worlds at once; older worlds at their next season start); `unfamiliarFactor` 0.8 values a player in an unfamiliar slot at 80% of their ability, a secondary position at 0.8 + 0.2 × familiarity / 100, the primary position at 100%. Career selection keeps its policy constants (`CONFIG.career.market.selection`); only the competition term changed: in the manager's eleven (`inTeam` +0.08), or `perPlaceOutside` 0.05 for each teammate ahead in the slot with the fewest, up to `maximumPlacesOutside` 4. The reasons shown are the terms added, in order, then the clamp.

Coaching (`CONFIG.career.coaching`): the last 40 key decisions are kept (`recentLimit`). Advice needs 10 decisions (`minimumDecisions`); a kind of decision needs 4 attempts (`minimumAttempts`) and successes at least 1.5 below the sum of its chances (`shortfall`) before advice names it, through the attribute that most often governed its failures (the strongest counts double) that the player can train and is below their soft cap. Recovery comes first at fatigue 60 (`fatigue`) or when injured. Season goals: appearances by squad role (key 30, rotation 22, backup 12, youth 14), 150 completed passes for midfielders, 30 tackles for defenders, +3 in a key attribute for attackers and keepers (`goals`); the last 10 results are kept (`historyLimit`).

## The manager's promise (Phase 6)

`CONFIG.career.promise`: offered at the end of a week once the season goal is accepted, if the player is fit and the whole six-week window (`weeks`) fits in the season; it must be answered within two weeks (`respondWeeks`). The milestone follows the goal: appearances in two thirds of the club's fixtures in the window (`appearanceShare`), 35 completed passes (`passes`) or 7 tackles (`tackles`); with fewer than 3 fixtures in the window (`minimumFixtures`), or for an attribute goal, +1 in the goal's or a key development attribute (`attribute`). Met: manager trust +6; missed: −3 (`trust`). Declined, unanswered, or called off by a move, a new manager or an injury lasting the rest of the window: no change. The last 10 promises are kept (`historyLimit`).

## Balance pass A: one ability scale (October 2026)

The [game design review](GAME-DESIGN-REVIEW.md) found two ability scales that disagreed: matches resolved on the attribute a choice used, while selection, market value, the national team and awards used the plain mean of 22 attributes, which the career's points could never lift past the mid-40s. This pass gives the game one scale and makes development come from playing.

**Ability (`strength.ts`, `ABILITY_WEIGHTS`).** `playerAbility` is a weighted mean: the three attributes a position relies on count three times, five supporting ones twice, the rest once (weights sum to 33, so a flat profile scores its plain mean; keepers keep the plain mean of their seven). Every use of ability (selection, strength, value, wages, national team, awards, the Hall of Fame) follows.

**Passive development (`CONFIG.career.development`, `training.ts` `developCareer`).** Each week, every trained attribute below its age-adjusted cap moves one point toward it with probability `gap × rate / seasonWeeks`, where `rate = growthPerSeason (0.35) × (0.5 + 0.5 × share of the last 8 matches' minutes) × professionalism`. A player who plays closes about 35% of the gap a season (AI players close 75%); one who does not play closes 17%. Points and training now buy emphasis above that drift.

**Levels and points.** `levelXpBase` 500, `levelXpGrowth` 1.02 (level 13 at ~6,800 XP, 52 at ~43,000, 82 at ~100,000, 99 at ~149,000), `attributePointsPerLevel` 5. The career records `levelXp`, the XP at which its level began (schema 17); a migrated career keeps its level and starts the new curve from its current XP, and validation accepts any level whose `levelXp` is at least the sum of the cheaper step of either curve.

**XP (`match.xp`, `career.decisionXp`, `career.opposition*`).** `0.5 × minutes + 50 × max(0, rating − 5.5) + 40 × goals + 28 × assists + 15 × objectives` (a match on engine `match-22` pays its compressed ratings `45 × max(0, rating − 5.2) × the position's weight` instead, `match.rewards22`; see [MATCH-BALANCING.md](MATCH-BALANCING.md#xp-and-fame)), plus 4 XP for each key decision that came off (8 when its odds were under a half), times `clamp(0.75 + 0.005 × opponent reputation, 0.6, 1.3)` (a tier-6 opponent 0.8, a tier-1 giant 1.17) and the fixture's importance. A 5.0 rating earns ~45, an 8.5 with two goals and an assist ~290. International caps pay 120 XP and 30 a goal.

**Caps (`career.costs`).** Beyond cap + 5 the cost is 3 and rises by one every 4 points; before 24 nothing goes more than 12 past its cap.

**Training and recovery.** Gains low 0.09 / normal 0.13 / high 0.24; fatigue low 0.5 / normal 1.5 / high 4 / extra 2 / recovery −8, with `weeklyRecovery` 14, so the default plan nets about +2 a week instead of +7; injury risk high 0.009, × 0.7 under 21 and × 1.3 over 30; mentor base 0.12. A rushed return takes half the time with a per-match re-injury risk of 2% × severity for six weeks (a knock 2%, a ligament 10%). A career-threatening injury costs 12 pace and acceleration and 6 agility and jumping.

**Skills.** Tier costs 2/3/4/5 at minimum levels 1/8/16/25 (outfield tree 135 points, keeper 64), against ~80 points in a long career.

**Archetypes.** `emphasisScale` 2.5, so a finisher starts a season ahead on finishing rather than a week.

**Measured (`npm run profile`, four careers to 34).** Ability at 25: striker 80.5, centre-back 77.8, midfielder 67.5, specialised striker 84.5 (before: 27–37). Top tier reached at 21–25; 20–50 appearances a season; 19–33 senior caps by 25 for the three who got there; the specialised and balanced strikers end 4 points apart. Stated key-moment odds still match outcomes within 3 points except defending choices above 80% (84 stated, 77 actual), which pass B addresses.

## Balance pass B: decisions with trade-offs

Match constants and the measured results are in [MATCH-BALANCING.md](MATCH-BALANCING.md) ("Balance pass B"). Career-side changes: the half-time talk's trust delta reaches the manager relationship; minutes in a secondary position add familiarity (`career.training.familiarityPerMatch` 3 per ninety); fame per match counts assists and clean sheets.

## Balance pass C: a world that moves

The [game design review](GAME-DESIGN-REVIEW.md) found a static world: reputations never changed, AI transfers were random free swaps, benches never played, background goals ignored ability, title races were near coin-flips and only the bottom club ever sacked its manager. This pass applies to national worlds; worlds from before the pyramid keep their rules (fixed reputations, exchanges, no AI injuries).

**Reputation (`background.reputation`, `updateReputations` in `simulate.ts`).** At each season's end a club moves by its finish in its league (`rankStep` 1.5 from top to bottom) plus, when outside the band of the tier it will play in next season, `seasonStep` 0.5 of the distance back in, within `maximumChange` 4 a season; a club inside the band's `bandMargin` 5 stays within it. Champions Cup winners +2, Shield winners +1. Finances follow the new standing: income `max(incomeFloor 4,800, 12 × rep²)`, costs `3 × rep²`, a fresh transfer budget `60 × rep²` each season, wage budget at least `8 × rep²`. Bands are generation's: floor `87 − 15 × tier`, ceiling `99 − 15 × tier` (tier 1: 72–84).

**The AI transfer market (`world.aiMarket`, `transfers.ts`).** In each transfer week (national worlds: 6%, 13%, 50% and 55% of the season, inside the career's windows), each active club with at least 20,000 of budget and room in its squad shops with probability 0.4: it looks at its weakest starting slot and signs the best player at that position who improves it by at least 3, from a club of lower reputation (abroad with probability 0.2), at `market value × askingFactor` by the player's role (key 1.4, rotation 1.2, backup 1, youth 1.1) if the fee fits its budget. A seller sells at most 2 a window and keeps every positional group at its minimum; it banks the fee and reinvests half in its own budget. The player signs fresh terms at the buyer (`contractTerms`) with a role by rank. The career player, the rival and loaned players never move this way. Sellers refill from free agents afterwards.

**Rotation (`background.rotation`, `selectLineup`).** Background elevens value each player at `effective ability × (1 − max(0, fatigue − 40)/150) + jitter`, the jitter drawn per fixture from ± 6 (± 14 in domestic cups), so near-equals share matches and tired players sit. The career player is judged on ability alone, as the selection explanation shows them.

**AI injuries (`background.aiInjuries`).** After every fixture each participant other than the career player is injured with probability `0.012 × (0.5 + proneness/100) × (1 + fatigue/50)` for a spell drawn from the career's injury table (`Player.injuryWeeks`, counted down weekly). Injured players are unavailable to selection, the market and loans.

**Goals follow ability.** Background scorers are weighted by position × `max(0.2, 1 + (finishing − team mean)/25)`; assists by `passing + vision` around the team mean; a background rating adds `(ability − match mean) × 0.02`.

**Managers.** Team strength adds `(manager ability − 60) × 0.05` in every fixture, played or simulated. Sackings run weekly from week 8 to two weeks before the end: a manager whose points a game trail what the club's reputation rank in its league expects (`expectedPointsRange` 0.8–2.2 from bottom to top) goes with probability `0.012 × shortfall`; a new appointment has 15 weeks' grace (`Manager.appointed`).

**Strength scale.** `strengthScale` 0.024 (was 0.012): the favourite's edge in a tier-1 match is now 60–63% of decided matches (was 53–57%).

**Generation.** Squad ages are a triangular draw peaking at 25; the foreign share is `0.05 + 0.6 × clamp((rep − 40)/50)` (a giant over half, a small club 5%); 5% are two-footed; potential is `0.75 × rep + 13 ± 12`, the best of two draws at reputation 84 and of three at 90, so a few players reach the nineties; academy intakes use the same scale with the wider spread.

**Continental cups** pay both clubs `40 × rep²` (Champions) or `20 × rep²` (Shield) per match played.

**Lifecycle weeks** come from the season length: the academy intake at 95% of the season (week 57 of 60), transfer activity at the four fractions above. Legacy worlds keep weeks 8/18/31 and 31.

**Measured (`npm run profile:world`, 12 seasons, two seeds).** Tier-1 champions take 60–68% of their points (rising as dynasties form; six to nine different champions in twelve seasons); the higher-reputation side wins 60–63% of decided tier-1 matches; 65–67% of tier-1 squad members make five appearances; Spearman(goals, finishing) among tier-1 strikers 0.67–0.74; 900–1,300 paid transfers and 108–148 sackings a season; ~430 players injured mid-season; ~95 players at 85+ and 2–3 at 90+; tier means within a point of where they started; no club broke.

## Balance pass D: stakes, and things worth buying

The [game design review](GAME-DESIGN-REVIEW.md) found money without stakes (compressed wages, nothing to buy, solvable talks, offer spam, contracts extended forever) and relationships that only went up. This pass gives both sides consequences and adds content to spend on.

**Wages (`wageFor` in `strength.ts`).** `ability² × (0.05 + 0.45 × (reputation/100)²)`, at least the floor of 50: a tier-6 start ~50, a tier-1 regular ~1,700, a star at a giant ~3,400, the same star at a tier-3 club under half of that. AI contracts, the career's offers and renewals all price from it.

**Offers.** A buyer bids up to `value × (1 + confidence × 0.01)`, so a key player can be bought below total confidence (D1 in the review). At most 5 clubs track the player at once; an offer comes with probability 0.25 a week per ready club; a declined, lapsed or collapsed offer drops the club's confidence to 25 and keeps it out for 20 weeks. A buying club must stand at least 3 reputation above the parent, or within 10 below it after a transfer request.

**Talks.** The club's wage limit is its opening offer × (1.12 + agent stretch × skill + desire); its hidden walk-away point is drawn once per negotiation between 1.2× and 1.35× the opening (always at least 1.1 × the limit, so there is room to haggle). A counter moves the club a third of the gap toward the ask, never past its limit; asking above the limits on three or more items at once risks a 20% walk-away; every counter in renewal talks costs 2 trust. Agents stretch limits by personality (aggressive 0.004 a skill point, connected 0.0025, economical 0.001), pitch rarely (0.001 × network a week) but a connected one reaches abroad (`1 + network/60`), and take commission on wages, signing-on and loyalty money, never on sponsors.

**Contracts.** At expiry without a deal the club takes up its one-season option once (`Contract.optionTaken`); at the next expiry the player leaves on a free to the most reputable club that has been scouting them, on that club's opening terms, or stays at the market wage if nobody has. (Superseded: see contract expiry under the late-career section below. No move happens without the player's acceptance.) A key player's selection floor (0.75) applies only while they are at most one place outside the eleven; a promise breaks below 80% of matchdays (rotation 50%) and halves the release clause.

**Relationships.** Manager trust and fan affection drift 3% of the way toward 60 every week, so standing has to be kept up. A stance to the press is judged by the next result: confident then a loss costs 2 fame and 3 affection (a win +2 fame); provocative then a loss −3 fame, −4 affection, −2 trust; humble then a win +3 trust. Chemistry with teammates scales what a chance made for them is worth (`1 + (chemistry − 60) × 0.004`, 0.85–1.15, engine `match-10`); culture fit multiplies training gains by `0.8 + 0.4 × fit/100`; morale's match effect is `1 + (morale − 65) × 0.004` within 0.88–1.12; form keeps 75% of itself and takes 25% of the rating, so it swings. The manager's challenge also moves fan affection (+5 / −3), and its targets are real: 140 passes or 10 tackles in six weeks, +3 on an attribute; the season goal asks 600 passes or +6.

**Honours.** Young Player of the Year and the Golden Ball weigh a season by the scouting visibility of its tier (1, 0.85, 0.7, 0.55, 0.45, 0.4), so a tier-6 season does not beat a tier-1 one. The Hall of Fame weighs awards by kind (month 2, team of the season 3, season honours 10, Golden Ball 40) and counts other players' awards too. At youth levels the career player is judged as a prospect (potential on the age curve); the senior score counts fame up to 14 at 0.03 a point. Retirement is forced at 38, or from 33 once ability falls below 78% of its peak (superseded by the late-career pass below: only age forces it now). Fame above 100 fades by 10% at each new season.

**Things worth buying (`lifestyle/catalogue.ts`).** Cars, homes and experiences are priced in weeks of wages (hatchback 25, coupé 60, grand tourer 120, hypercar 200; flat 60, townhouse 150, family home 250, villa 400; a week away 4, a family visit 1), at least their old floors, with upkeep of price ÷ 250 a week fixed at purchase; a better home rests 1–3 fatigue a week. Personal staff charge a share of the wage (physio 15%: injuries × 0.8; nutritionist 10%: 2 fatigue a week; coach 20%: training × 1.15; analyst 15%: +2 XP per key decision that comes off) and four weeks' salary to hire. A foundation (10% of the wage) or a youth camp (15%) earns fan affection every week (0.4 / 0.6) and fame every month (1 / 2). Experiences are felt at once (a holiday shakes off 20 fatigue). Living beyond half of wage plus sponsor income costs morale. The property fund now dips (± 1.2% a week) and a start-up swings ± 8% and can fold (0.04% a week). A failed sponsorship costs fame by level and claws back 25% of the fees, and closes the category for two seasons; a completed one is offered again at 1.25× the fee.

**Measured (`npm run profile`, with a spending policy).** Trust below 70 in 16% of weeks (it never fell below 90 before); 24% of earnings spent on the lifestyle; at most 33 declined offers in a career (were ~300); no national award below tier 3; tier-1 wages of 1,400–2,700 a week by 23. Details in VERIFICATION.md, pass D.

## Connected systems, phase 0: repaired links (October 2026)

The [connected systems plan](superpowers/plans/2026-10-08-connected-systems.md) starts with links that were broken or free. Constants are in `src/engine/config.ts`.

**Fame credited as reported.** A career match credits `3 × max(0, rating − 6.3) + 1.5 × goals + 1 × assists + 1.5 for a clean sheet (keepers and defenders)`, from the finalized match (extra time included), the same terms the report shows. Before, the saved career ignored assists and clean sheets.

**Injuries by exposure.** A match's injury chance (`injuries.matchChance` 0.008 for the career player, `aiInjuries.matchChance` 0.012 for others) is per 90 minutes: it scales by `(minutes + extra time) / 90`, at least `injuries.minuteFloor` 0.1. A rushed return's re-injury risk scales the same way, so the hub states it per full match.

**Experiences have cooldowns.** A week away (−20 fatigue, morale +6) can be taken again after 8 weeks and a family visit after 4 (`experienceCooldownWeeks`). A family visit also adds 3 to the weekly morale target for four weeks (`familyMorale`), inside the lifestyle bound of ±8. Stored as `career.style.experiences` (schema 18).

**Boots deals hold.** While a deal requiring its boots is active, other boots cannot be worn. Breaking the deal is a stated decision, and it costs what any failed deal costs: fame `−(3 + level)`, 25% of the fees paid back, and no boots deal for two seasons. The weekly breach rule (−2 fame, no clawback) is gone.

**A transfer request cools the dressing room.** Every clique's affinity falls by 8 and the senior players' by a further 4 (`cliques.transferRequest`, `seniorsTransferRequest`), on top of the trust and affection costs.

**Connected agents pitch more.** A connected agent's weekly pitch chance is `0.001 × network × 1.5` (`connectedPitch`); it was × 1, so the personality added nothing to pitches.

**Key moments follow the slot.** See MATCH-BALANCING.md, engine `match-11`: moments are drawn for the formation slot the player fills, and an unfamiliar slot costs `(100 − familiarity) × 0.1` attribute points, shown as an "Out of position" factor.

**The overspend warning** on the lifestyle screen uses the engine's rule (upkeep above half of wage plus sponsor income).

## Engagement pass 1: stakes, moments and ambitions (October 2026)

From the [engagement review](ENGAGEMENT-REVIEW-2026-10-09.md). Match constants are in [MATCH-BALANCING.md](MATCH-BALANCING.md) (engine `match-12`).

**Fixture stakes (`career/stakes.ts`).** Each career fixture is read, most telling first: a final, a knockout tie or a playoff phase; the rival in the opposing side; a former club (a move away from it); a derby (same city); then the table, once every club has played three league games: a top-two meeting, staying top, going top (a win would pass the leader's points), climbing into the promotion places, out of the relegation zone, or a six-pointer (both within two places of the drop); otherwise a cup tie. The first is shown on the hub's match card, the matchday card and the pre-match briefing.

**Ambitions (`career/honours/ambitions.ts`, `honours.ambitions`).** Up to 3 chosen from the hub, changed once a season (achieved ones stay); offered by position (goals for forwards and central midfielders, assists for creators and full-backs, clean sheets for the back line and keepers). Targets: 150 goals, 100 assists, 150 clean sheets, 500 matches, 50 senior caps, 8 seasons at one club, a top-50 Hall of Fame rank; or a top-flight title, the Champions cup, the Golden Ball, or playing for a dream club among the world's 10 most famous. Each reached pays 30 fame and 400 XP, writes the Chronicle and posts to the inbox. Checked after every match, weekly and at season end (the Hall of Fame weekly, as it ranks every player). Stored as `career.ambitions` (schema 19).

**Live Hall of Fame.** The hub shows the career's current rank, scored exactly as retirement scores it (`careerHallOfFameScore`), and the points needed to pass the next name above (`hallOfFameStanding`). Before the career has any score it says so rather than ranking a tie at nothing first.

## Engagement pass 2: stories, seasons and a late career (October 2026)

From the [engagement review](ENGAGEMENT-REVIEW-2026-10-09.md). Match constants (engine `match-13`) are in [MATCH-BALANCING.md](MATCH-BALANCING.md).

**Story arcs (`career/stories/storylets.ts`, `career.stories`).** Twelve stories: a senior's dispute with the manager, mentoring a youngster, the captaincy, a new manager, a war of words with the rival, a transfer saga, a comeback from injury, a homecoming, a charity visit, a night out, a derby promise and contract envy. At most one open; a new one at least 4 weeks after the last, on 30% of weeks, unless an occasion (a new manager, a comeback, a homecoming, a derby) brings one at once; each kind once a season. Choices move manager trust, fan affection, cliques, the dressing room's mood, one named teammate, morale, form, fatigue, fame, XP, cash, the rival's intensity or a suitor's scouting confidence; some are settled 1–6 weeks later by what happened (the manager's trust, form, the rival's goals since, the derby's result, a captaincy contest of leadership plus half the trust plus up to 20 against the senior candidate's leadership plus 40). Unanswered, a story takes its default choice. The hub shows who a choice pleases and upsets, never the numbers; the outcome reaches the inbox and, for landmarks, the Chronicle.

**Captaincy (`career.captaincy`).** Named captain through the story, the player wears the armband in every match for that club (`MatchSetup.captain`), with the captain's half-time calls.

**Deadline day.** Continue stops at the start of the week in which an offer awaiting an answer lapses (`deadlines.ts`); pressing it again lets the deadline pass. A season simulation never stops.

**End-of-season review (`career/review.ts`, `career.review`).** Graded 0–100: playing time 30 (share of the club's matches), rating 30 (from 6.0 over 1.4), goal involvements or clean sheets a match against the position's reference 20, a trophy 8, up to two season awards 6 each, a title or promotion +6 (relegation −6). A+ from 90, A 78, B 64, C 50, D 36.

**Season awards** count clean sheets for keepers (1.2 each) and defenders (0.9) in MVP, team of the season, Young Player and the Golden Ball, from complete season statistics.

**Press.** Each topic is asked in one of three wordings, and a defeat after a confident or provocative answer, a win after a defeat, the rival again after a provocation, or being dropped again after a bold claim quotes the earlier answer back (within 5 weeks, `media.recallWeeks`). Answers show who they please and upset, a doubled arrow from 4, not the numbers. Fan, journalist and headline posts have about twice the wordings.

**Farewell and testimonial.** From the season before the optional retirement age, a season can be announced as the last (+15 fame): former clubs' matches become farewell visits and the career ends when the season is complete. Eight seasons at one club bring a testimonial once per club (+20 fame, +10 fan affection).

**Legacy projects (`lifestyle`, kind `legacy`).** At the club where the career began: a stake (fame level 6, 300 weeks' wages, at least 50,000) puts half its price into the club's transfer budget and adds 1 reputation each season it is held; an academy (fame level 7, 400 weeks, at least 80,000) adds 6 potential to every youngster the club brings through, for as long as the world lasts (`Club.academy`). Fans there +8.

**Playing counts.** Bonus XP for key decisions (4 a success, 8 against the odds) is earned only in matches the player plays; simulated matches earn match XP alone.

## Redesign phase 7: career extras (October 2026)

**Manager's plan (`career/brief.ts`, `career.brief`).** The hub's next-match card carries the manager's plan, worked out with no random draws: the role (start when picked this week, or for a later fixture when the selection chance is at least 50%; the bench otherwise; not registered), the slot from the selection (`slotCompetition`), the club's playing style for the instruction, and the opponent's eleven: forwards and midfielders attack the channel of the weaker full-back (our left faces their right-back), wingers the full-back they face, full-backs the winger they face, and centre-backs and keepers are told about the best forward. The closing line compares expected goals as the world simulates the fixture: 0.35 or more ahead is favourites (a win-now club, culture 65+, wants three points), as far behind is underdogs (an attacking club plays without fear); otherwise a youth club speaks to players up to 21 and a disciplined club asks for shape.

**Hall of Fame table.** Ranking reads one sorted table of every remembered player (`hallOfFameTable`); retirement and the invariants work it out afresh, while screens share a copy memoised per world state (world, date, phase, results, matches, awards and legacies), so the live rank costs one pass a week. The career's own score is always current. The Legacy page names the next person down ("ahead of Kai Mercer, #9") only while today's table still gives the legacy the rank it retired with.

**Big-match uses by celebration.** `signatureUsesBy` counts the same goals as `signatureUses`, by the celebration equipped, from the save that first has it; the parts never add up to more than the total.

## Discipline and suspensions (the discipline phase, October 2026)

The match side (cards, ten men, the career player's dismissal and booking risk) is in [MATCH-BALANCING.md](MATCH-BALANCING.md), "Full discipline". This is what the cards do to careers and the world; the code is `engine/world/discipline.ts`, the constants `CONFIG.world.background.suspensions`.

**Scopes.** A ban is served in the scope it was earned in: league football (league fixtures, phases and promotion or relegation playoffs), the domestic cup, or continental football (both continental cups). Each finalized fixture first serves one match of every ban in its scope for both squads, then records its cards.

**Rules.** A second yellow bans for `secondYellow` 1 match, a straight red for `straightRed` 3. Every `accumulation` yellows in a scope in a season ban for one match: 5 in league football, 3 in a cup or in continental football. Yellows in a match that ended in a dismissal never count towards accumulation. Bans carry over a season's end (the rollover keeps `bans` and clears cards and tallies), so a red in the last match is served in the next season; records of players who left the world are dropped.

**Selection.** A suspended player is left out of every eleven in the scope (background fixtures, both sides of the career player's interactive match through `setup.suspended`), as long as eleven available players remain. The career player's selection chance is gated to 0 with a "Suspended, 2 to serve" reason (the parts still add up), so the fixture is simulated without them; a match missed through a ban never counts as "dropped" for the role promise. When a ban starts the manager writes ("Suspended for 3 matches": why, how many and where), the hub's next match says "Suspended · 2 matches" in place of the plan and objectives, the Condition card lists every ban, and the calendar marks each fixture a ban covers ("Suspended · match 1 of 2").

**Background cards.** National worlds draw cards for every background fixture on `${seed}:cards:${fixtureId}` (a new stream; no existing world stream gains a draw), with the match engine's own draw (`drawCard`: three draws a side every minute, second yellows, straight reds, a side at most three men down). Results are decided first and never change: the cards matter through the suspensions that follow. Worlds from before the national pyramid keep their rules: no background cards, though cards from the career player's interactive matches still ban. Over ten national weeks the background shows about 3.7 yellows and 0.14 dismissals a fixture (`tests/discipline.test.ts`).

**Records.** `world.discipline` (optional; created at the first card, so older saves load unchanged and the save schema stays v21) holds this season's cards by competition and the bans by scope. Career totals are `player.stats.yellowCards` and `redCards` (optional), and each career match record its `yellowCards` and `sentOff`; the profile's season card and season table, the hub's season card and the match history show them. All are validated when a save loads.

## Late career: decline and longevity (October 2026)

From the [October 20 review](APP-REVIEW-2026-10-20.md) (R9) and the [plan](REVIEW-PLAN-2026-10-20.md), step 1.4. Constants are in `CONFIG.career.longevity`; formulas in `src/engine/career/longevity.ts`.

**Retirement.** Only age forces it (38). Decline no longer ends a career, and there is no path around the forced age: rollover retires through the same `retirementState` the hub reads. Playing on is discouraged by faster decline instead.

**Development rules 2 (`career.developmentRules`).** New careers start with it. Careers saved before adopted it when their next season started (schema 21); from 1.0 they adopt the current rules when loaded ([COMPATIBILITY.md](COMPATIBILITY.md)). Conditioning is taken from their current training plan, and availability from their last eight appearances, all counted as played. Nothing changes part-way through a season.

**Playing time (rules 2, `career/availability.ts`).** Each week the career club's fixtures are recorded from the player's side: played (with minutes), benched while fit, injured, or not yet registered. The last 16 are kept. Passive growth's playing share is `Σ min(90, minutes) / (90 × n)` over the last `n ≤ 8` fixtures that were played or benched within a season's length of weeks.

- Injuries and registration gaps are skipped, and weeks without fixtures add nothing.
- With nothing to count, the share is 0.5.
- The growth rate is unchanged: `0.35 × (0.5 + 0.5 × share) × professionalism factor`, so the half that does not depend on minutes remains the floor.

The original rules counted the last eight appearances however long ago they were, so a benched player kept the full bonus.

**Longevity (0–1)** is the sum of four parts:

- Skills, up to 0.5: Engine 0.08, Powerhouse 0.04, Iron Man 0.08, Second Wind 0.08, Professional 0.04, Evergreen 0.18. Evergreen is a tier-4 physical capstone (Iron Man and Second Wind first, +1 stamina) with no match effect.
- Conditioning, up to 0.25: a running share of training spent on conditioning, moved 1/120 of the way toward each week's plan. Physical work counts 1 and recovery 0.5 (1 for keepers, whose outfield physique is untrained). Scored linearly from a share of 0.15 to 0.6. The default outfield plan (technical, physical, mental) sits at 0.33.
- Physique, up to 0.15: average stamina and strength, scored from 50 to 85. Keepers count as half.
- Character, up to 0.1: `(professionalism − injury proneness + 100) / 200`. The profile shows it only once both hidden attributes are revealed.

**Onset** is `33 + 3 × longevity`, plus 2 for keepers. Late seasons are `max(0, age + 1 − onset)`.

**Effects.** In each late season `n`:

- The career player's soft cap for an attribute is multiplied by `1 − min(0.5, drop × (1 − 0.4 × longevity) × n^1.5)`. `drop` is 0.05 for pace, 0.045 physical, 0.03 technical, 0.035 goalkeeping and 0.012 mental. The same soft cap governs passive growth, training and point costs.
- The decline rate is multiplied by `(1.5 − 0.25 × longevity)^n`.

**Measured (`tests/longevity.test.ts`).** A centre-back with potential 84, at prime caps from 31, with no injuries and average character:

| Age | No conditioning (longevity 0.05) | Conditioning skills + physical plan (0.71) | Original rules |
| --- | -------------------------------: | -----------------------------------------: | -------------: |
| 34  |                             82.0 |                                       82.5 |           82.5 |
| 35  |                             78.7 |                                       81.2 |           81.4 |
| 36  |                             70.5 |                                       79.3 |           79.8 |
| 37  |                             62.2 |                                       75.4 |           78.2 |
| 38  |                             54.4 |                                       69.9 |           76.4 |

This is one controlled probe, not a career distribution. Plan step 2.4 measures retirement ages across policies.

## Contract expiry: the player's decision (October 2026)

From the [October 20 review](APP-REVIEW-2026-10-20.md) (R3), plan step 1.6. Constants are in `CONFIG.career.market.expiry`.

- **The club option.** Every contract includes one: at its first expiry without a new deal, the club keeps the player one more season on the same terms. Contract talks and the contract card now say so.
- **Once the option is used.** When the season ends on that contract with no move agreed, up to 3 clubs scouting the player (past watching, active, no open talks) open ordinary pre-contract talks, the most reputable first. The inbox explains the decision, the hub lists it under Needs you, and the contract card shows the offers and the default.
- **The default.** Accepting a club's terms agrees the free move, which completes when the season changes. Starting the next season without agreeing anything asks for confirmation, then keeps the player at the club on a one-season bridge deal at `max(current wage, market wage)`. The same applies when a season is simulated.
- **What changed.** Nothing moves the player without their acceptance. The previous rule moved them automatically to the most reputable scouting club.

## Hall of Fame: one record for every player (October 2026)

From the [October 20 review](APP-REVIEW-2026-10-20.md) (R1), plan step 1.7. Constants are in `CONFIG.career.honours.hallOfFame`; formulas in `src/engine/career/honours/achievements.ts`.

Every player, the career included, earns Hall of Fame points by the same rules. Points are kept on the player (`hallOfFame`), copied to `ArchivedPlayer` when pruned, and become the legacy's score at retirement. So archiving never changes a rank, and identical records score identically.

**Sources of points:**

- **Club contribution, at each season's end.** Taken from the complete season statistics, per competition line: `0.5 × apps + goals × g + assists × a + clean sheets × c`.
  - By line, `g` is 2 everywhere; `a` is 1.5 for keepers, defenders and midfielders and 1 for attackers; `c` is 2.75 for keepers, 2.5 for defenders, 0.5 for midfielders and 0 for attackers.
  - Each line is weighted by its level: league tiers 1–6 count 1, 0.75, 0.55, 0.4, 0.3 and 0.25; continental cups count 1; domestic cups and playoffs count at the club's league tier.
  - While a season runs, rankings add its contribution so far.
- **Trophies, when each title is decided.** Everyone who played for the winner in the campaign earns `15 × weight`. Leagues use their tier's weight, domestic cups 0.75, the Champions cup 1.5 and the second continental cup 0.9. Each title is credited once.
- **Awards, when given.** Golden Ball 40, MVP, golden boot and young player 10, team of the season 3. Player of the month counts nothing. Golden boot, MVP and team of the season are now given in every top-two-tier league, and young player of the year in every country, so these points are available everywhere.
- **Caps, 1 each.** The career player earns them by playing. Each home nation's first eleven at every level (each player at their highest level only) earns the window's two matches, and each tournament match it plays.

**Calibration.** Elite careers of 573 top-tier appearances score close together:

| Line | Example output                           | Points |
| ---- | ---------------------------------------- | -----: |
| GK   | 220 clean sheets                         |    892 |
| CB   | 27 goals, 9 assists, 194 clean sheets    |    839 |
| ST   | 260 goals, 80 assists                    |    887 |
| CM   | 100 goals, 120 assists, 170 clean sheets |    752 |

`tests/achievements.test.ts` asserts that they stay within 25% of each other.

**Older worlds** adopt the record when loaded (from 1.0, `adoptAchievementsNow`; part-way through a season this season's contributions accrue at its end and its decided titles are credited), or at their next season start when between seasons or without complete season statistics (`world.achievements.since`):

- Players are seeded from their kept statistics at their current club's tier weight, plus awards still on record.
- Archived players and older legacies use the tier-3 weight, because their level was never kept. Legacies are rescored by the same rules from their saved record.
- Other players' trophies and caps were never recorded, so they count from that season. The Hall of Fame panel says so.

## One footballer: role, skills and coaching (October 2026)

From the [October 20 review](APP-REVIEW-2026-10-20.md) (R5, R6, R7), plan steps 2.1–2.3. Match engine **match-17**. Sessions saved on match-16 replay unchanged; `tests/match-outcome-snapshot.test.ts` keeps both paths.

**Effective role (2.1).** The slot the career player starts in sets their role choices, objectives, involvement (moment count), shares, half-time role change, back-line rating credit and clean-sheet fame. The primary position no longer does.

- That slot is their best-fit slot in the manager's formation (`selectedSlotIndex`), so it depends only on the player and the formation.
- The hub's objective preview, the manager's plan and kickoff all use it, so they agree.
- Role promises (`deservedRole`) come from the competition for that slot under the club's formation, the same measure selection uses: in the eleven is a key player, one place outside is rotation, further is backup (youth when young). An injured player is judged as if fit. Worlds without formations keep the 4-3-3 line ranks.
- Transfer talks show the slot, the fit, who is ahead and the chance of starting (`prospectSelection`). It uses the selection formula (`startChance`), the role offered and a new manager's trust (50).

**Skills (2.2).** A choice likely by nature (base odds ≥ 0.75, not direct) takes its covering skills on what it leads to. On match-17 these stack like odds do: `1.1 × 1.1^(n−1)`, to 1.3 (`traitImpactMaximum`). Before, any one skill gave 1.1 however many covered it. The path depends on the choice's base odds, not this match's team-scaled odds, so it never changes with who plays. The skill sheet shows, choice by choice, what a skill adds to the skills already held (`skillEffects`).

**Coaching (2.3).** Outcomes are drawn at the odds shown, so a shortfall against them is luck and never prompts training. Each decision records what the attributes did to its odds (`attributeEffect`, probability points against the match level) and the expected goal difference given up against the best option (`regret`). With at least 4 judged decisions of a kind:

- attributes costing 3 points or more on average recommend training the attribute behind most of the cost (the strongest governing attribute counts double);
- regret of 0.015 goals or more a decision is noted as a matter of choosing;
- 1.5 or more successes below what the odds predicted are noted as bad luck.

Decisions recorded before schema 22 count only for the bad-luck note.

**Training shapes growth (2.4, development rules 3).** Passive growth multiplies each attribute's rate by its focus weight. The attributes the week's sessions (and extra session) focus on get `focusRatio` (2) times the weight of the rest. Weights are normalised to average 1 over the attributes still below their soft cap, so total growth is unchanged. A plan with no attribute focus, or one covering every attribute (the balanced default), leaves every weight at 1. Careers on rules 2 adopt rules 3 when loaded (from 1.0; before, at their next season start).

**Growth by source (2.4).** `career.growth` counts whole attribute points per season from playing (passive growth), training, spent points and skills, and points lost to age (the last 25 seasons are kept). The profile's season card shows it, and the career profile records it per season with a `--policy` (default, focused, recovery, no-points, loyal, mover, minutes).

## Tournaments played match by match (October 2026)

From the [October 20 review](APP-REVIEW-2026-10-20.md) (R9), plan step 3.2. Match engine **match-18**.

- **When.** A tournament is due before every even season (continental when the year divides by four, world otherwise). It opens when the season before ends: sixteen nations, four seeded groups of four, drawn as before. The career player's place (in the squad, starting) is decided then.
- **Round by round.** Three group matchdays, then quarter-finals, semi-finals and the final. Every other match of a round is simulated as before; the career player's nation's match waits for them when they are in the squad and fit. Group winners meet the other groups' runners-up (A1–B2, B1–A2, C1–D2, D1–C2), and the semi-finals pair those winners in order. Group ties break on points, goal difference, goals scored, then id.
- **Same results either way.** Each fixture draws from its own seed (`seed:fixture id`), so a tournament simulated at once and one played round by round agree on every match the player does not play.
- **Playing a match.** The two nations are the match engine's sides on neutral ground. A home nation fields its selected senior squad (3 GK, 8 DEF, 7 MID, 5 ATT), the career player always among their own nation's. Missing places, and a guest nation's whole squad, are generated players aged 24–30 at the nation's rating (club reputation `(rating − 13) / 0.75`), the same for the whole tournament. Each nation's formation is drawn once from its seed. No manager bonus applies.
- **Stakes.** Fixture importance: group 1.15, knockout 1.3, final 1.5 (`international.tournament.importance`). A level knockout match plays extra time and a shootout in the session.
- **Rewards.** A played match counts like a simulated one: a cap, goals and assists from the session, the cap and goal rewards above. Each home nation's first eleven earns a cap per tournament match.
- **Season change.** Starting the next season plays out whatever remains, the career player's matches simulated. Worlds saved before this step, and worlds without a career, play the tournament at the season change at once, as before.

## Qualification (October 2026)

Plan step 3.3. Constants in `international.qualifying`.

- **Who.** In the season before a tournament, 24 nations: the world's six and 18 guests of the tournament's kind (the ten tournament guests and eight more). The world's nations can fail to qualify.
- **Draw.** Six groups of four (`groups`), seeded in four pots of six by senior rating, from the seed `qualifying:<year>`.
- **Matches.** Home and away, six matchdays, two in each of the season's three windows. Goals as for any international, with the home side at `homeBonus` (1) above its rating. Each fixture draws from its own seed, from the ratings alone, so a score is the same whether or not the career player was called up.
- **The career player.** Called up to the senior side, their window matches are their nation's two qualifiers (credited as before). At youth level, windows are unchanged.
- **Through.** Group winners, runners-up and the `bestThirds` (4) best third-placed nations: 16. Ties break on points, goal difference, goals scored, then id. The tournament draws its groups from them.
- **Story.** A player with a senior cap gets a Chronicle entry and an inbox message when the campaign ends, qualified or not.
- **Old saves.** The campaign opens at a season start, so a world saved part-way through a season keeps the fixed tournament field until its next campaign. Its nations gain the sixteen new guests then.

## Opponents, the stronger foot and ambition (October 2026)

Plan steps 4.1–4.3. Match engine **match-19**: sessions saved on match-18 replay unchanged, and `tests/match-outcome-snapshot.test.ts` keeps that path.

**The opposition's style (4.1).** Each club plays one of five styles. Against the player, a style multiplies how often its situations come up (`match.styles.<style>.situations`). Moment budgets are normalised by the same weights, so goals per match do not change; only where they come from. It also multiplies the odds of the choices it bears on (`choices`), shown as a named factor ("Their pressing").

| Style                | Situations                                            | Choices                                                               |
| -------------------- | ----------------------------------------------------- | --------------------------------------------------------------------- |
| press                | build-out ×1.6, build-up ×0.85                        | short pass, carry out ×0.92; clear long ×1.04; escape the press ×1.08 |
| counter (deep block) | edge of area ×1.4, aerial ×1.3, box chance ×0.8       | take on ×0.92, square pass ×0.95; long shot, curler ×1.06             |
| possession           | defend ×1.3, build-up ×0.9                            | intercept ×0.94; jockey ×1.05, track the runner ×1.04                 |
| direct               | aerial ×1.25, crosses to the keeper ×1.3, defend ×1.1 | header, slide block ×1.04; carry forward ×1.05                        |
| balanced             | —                                                     | —                                                                     |

The pre-match briefing explains the matchup. A training session spent studying the next opponent (fatigue +0.5, no injury risk, no attribute gains) means the style's penalties are felt at `prepared` (half) strength in that week's match; what a style gives is unchanged. National sides play a balanced style.

**The stronger foot (4.2).** Shots at the near post and crosses are made with the outside foot of the flank the player's post is on; far-post shots, cutting inside and curlers with the inside foot. Posts within 12 of the centre line, and keepers, have no foot to favour. The weaker foot multiplies the odds by `foot.weak` (0.88); cutting inside onto the stronger foot by `foot.inside` (1.06). Two-footed players (5% of generated players) and the **Two-Footed** skill (dribbling, tier 2) lose nothing. The choice shows the foot it uses.

**Ambition (4.2).** Once the hidden ambition is revealed (80 appearances), it is a stated preference with its own morale part (`social.morale.drive`):

- 70 and over: top-division football by 24. +4 while in a top division; past 24 without it, −2 per season, to −6.
- 40–69: regular football, whatever the role. +3 picked for 75% of matchdays or more, −4 below 40% (from 3 matchdays; not while injured).
- Under 40: roots. +3 from a second season at the club; −3 in a first season after a move.

**Bans (4.3).** A match missed through a ban is recorded as `suspended` in the availability list, so it never lowers playing time.

## Weekly commitments, staff and club finances (October 2026)

Plan step 4.4.

**Commitments.** Up to three a week (`career.commitments.slots`), saved with the training plan and kept every week until changed, so a routine week stays one click. **Suggest a week** fills them for a player who would rather delegate: rest when fatigue is over 50, family when morale is under 55, sponsor appearances when a deal asks for them, then the team, the community and a youngster.

| Commitment         | Each week                                                                                         | Needs                       |
| ------------------ | ------------------------------------------------------------------------------------------------- | --------------------------- |
| Mentor a youngster | +25 XP; the young clique +1.5; fatigue +1                                                         | age 23, a teammate under 21 |
| Sponsor appearance | fame +1; 15% of active sponsors' weekly fees; fatigue +0.5; counts towards appearance obligations | an active deal              |
| Community work     | fan affection +1.5; fame +0.5; fatigue +0.5                                                       | —                           |
| Team social        | every clique +1; dressing-room mood +1; morale +1; fatigue +0.5                                   | —                           |
| Family time        | morale +3                                                                                         | —                           |
| Extra rest         | fatigue −3                                                                                        | —                           |

New sponsor deals also ask for appearances: 0.15 per remaining fixture (`sponsorships.appearances`), counted from the deal's start.

**Scheduling compared (career profiles, central midfielder, seeds `p4a` and `p4b`).** `social` keeps a team social, community work and family time every week; `delegate` takes the suggested week every week; `default` keeps none.

| Seed | Policy   | Peak | Morale | Trust | Fans | Fame at 25 | Level at 30 | Hall of Fame |
| ---- | -------- | ---: | -----: | ----: | ---: | ---------: | ----------: | -----------: |
| p4a  | default  | 80.0 |   63.9 |  79.8 | 89.6 |        835 |          69 |          524 |
| p4a  | delegate | 80.2 |   70.4 |  77.8 | 93.1 |        913 |          71 |          121 |
| p4a  | social   | 79.7 |   70.4 |  80.3 | 92.8 |        861 |          66 |          141 |
| p4b  | default  | 79.4 |   66.3 |  77.4 | 86.2 |        678 |          69 |           89 |
| p4b  | delegate | 79.4 |   66.1 |  80.6 | 91.3 |        837 |          70 |          606 |
| p4b  | social   | 78.6 |   70.5 |  80.3 | 95.7 |        899 |          64 |          963 |

Morale, trust and fans are career averages. A social week buys morale (+4 to +6), fan affection and fame, at the cost of levels (no mentoring XP, more fatigue); delegating lands between. Peak ability does not move, and the Hall of Fame rank moves both ways between seeds, so no habit dominates. The first tuning gave +16 morale and saturated fan affection.

**Staff specialities.** Each member of staff does one of two things, chosen and changed on the lifestyle page (`lifestyle.staff`). The first is what they did before, so existing staff are unchanged.

| Staff        | Specialities                                                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Physio       | injury prevention (injury chance ×0.8) or recovery (2 fatigue a week)                                                             |
| Nutritionist | recovery (2 fatigue a week) or endurance (training fatigue ×0.85)                                                                 |
| Coach        | development (training gains ×1.15) or extra sessions (mentor session gains ×1.3)                                                  |
| Analyst      | decision coaching (+2 XP per key decision that comes off) or scouting (every match prepared for, as a week studying the opponent) |

**Club finances (`economyVersion` 1).** New worlds start on it; older worlds adopt it when loaded (from 1.0; before, at their next season start), with running costs set from what peers pay at that moment. Constants in `world.background.economy`.

- Running costs are set at generation and every season start from what a club's peers pay: the median wage bill of clubs within 2 reputation points (widened to at least 15 clubs). Costs leave a club paying that median 85% of its earnings for wages (at least 1,300 a week left). Measuring pay from the world keeps the calibration right as players and wages develop, and at low reputation, where the minimum wage dominates.
- The wage budget is what a club earns for wages: income less running costs, less any debt spread over 104 weeks. Savings are a cushion, not a budget, and the budget falls as well as rises.
- A balance can go into debt, to a floor of 52 weeks' income. The transfer budget stays within 35% of a positive balance (none in debt).
- Wages above the budget mark a club **stretched**; a negative balance, **in debt**. Under strain a club signs no one, renews 3 (in debt 6) fewer of its squad, pays 90% (80%) of a fair wage on new contracts, opens renewal talks with the career player 75% (50%) as often and offers no raise at renewal, and its training support is worth 96% (90%). The club page and the world's club inspector say so, with the numbers.

Measured over six seasons of a national world without a career: 10% of clubs stretched at the end of the first season, as clubs paying well above their peers find out; they cut back, and from the third season 3–4% are stretched at season end (6–8% at a season's peak), across every tier. No club fell into debt: reserves cover a loss for seasons. `wageShare`, the peer window and the strain effects are the levers. A fixed reputation curve was tried first and drifted: low-reputation clubs pay the minimum wage, which a curve undershoots, so a third of tier 4 ended up stretched.

## Story memory and the shape of a career (October 2026)

Plan steps 5.1–5.4. Constants in `career.facts`, `career.preseason` and the challenge alternatives.

**Continue stops (5.1).** Continue (not a season simulation) plays at least one week, then stops before simulating another when a decision falls due that week or a new one has arrived since it was pressed: transfer talks, press questions, the manager's challenge, a story or a sponsor offer (`engine/career/pending.ts`). The hub's preview names the decision it will stop for. Routine press (after a match, before a big one) can be answered in a chosen tone as it arrives; a question without that tone takes team, then humble, then the first answer. Questions about moves, rivals and selection always wait.

**Lasting facts (5.2).** Remembered once per kind and subject a season, the last 60 kept.

| Fact                       | Recorded when                                                             | Changes                                                                   |
| -------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Challenge kept / missed    | the manager's challenge is met or missed                                  | missed: a grievance; kept: captaincy +5                                   |
| Public criticism           | a provocative answer to a question about being dropped or asking to leave | a grievance; captaincy −15                                                |
| Transfer request           | the player asks to leave                                                  | a grievance; the club renews half as readily for 2 seasons; captaincy −10 |
| Declared loyalty           | committing to the club in a transfer saga                                 | the club renews 1.5× as readily; captaincy +10                            |
| Mentored                   | a mentoring story ends with the youngster grown                           | captaincy +5; the mentee joins the legacy                                 |
| Difficult return / captain | a slow comeback; named captain                                            | captain: captaincy +5                                                     |

Each grievance a manager holds lowers the most they trust the player by 12, to 60, checked weekly. Mentees pass into the career's legacy and lead the list of former players who may become managers (chance 0.6 against 0.4); one appointed to the player's club starts with +20 trust and a message. Stories rest by kind: two seasons for a dispute, the captaincy, contract envy, the rival war, a transfer saga and mentoring; one for the rest.

**Preseason (5.3).** Offered from the hub in the season's first 6 weeks until done.

- The manager's expectations: the club's place by reputation in its league, the player's role and what their standing says.
- Competition for a place: the slot, its fit, who is ahead and the chance of starting.
- The season goal (development target) and an ambition for the season, judged at its end: a regular place (60% of league fixtures started), output (goals and assists: attackers 14, midfielders 9, full-backs and centre-backs 9 clean sheets, keepers 11), or growth (+3 ability; from 29, holding ability). Met: +300 XP, +8 fame, +6 morale. Missed: −4 morale.
- From 31, one late-career step a season: a smaller role (one role down; +8 manager trust, the seniors warm), retraining (one step back, e.g. striker to attacking midfielder: familiarity +25 and a training session on it), mentoring (a weekly commitment), or two clubs in the home country starting to scout at confidence 70.

**Sidelined challenges (5.4).** Challenges only matches move say so. While injured, out of the last fixture or suspended, one can be swapped once for a goal off the pitch with the same cosmetic reward: weekly commitments (2 daily, 6 weekly), press or weeks played through.

## Decisive defending (October 2026)

Match engine **match-20** (review phase 6). Sessions saved on match-19 replay unchanged; `tests/match-outcome-snapshot.test.ts` keeps that path.

The honest match gates found that a keeper's or defender's choices barely changed the goals they conceded: the worst policy conceded −0.004 ± 0.019 more a match than the best on one seed and 0.040 ± 0.020 on another. Each moment is set so a reference player realises the same expected goals whichever choice they make, and at the back the player's attributes moved the odds too little to separate the choices.

- A back-line player's moments carry more of the opposition's goals: the defence share × 1.3 for keepers and × 1.5 for centre-backs, full-backs and defensive midfielders, to at most 0.6 (`match.defending`). The rest of the match scores correspondingly less, so goals per match hold (10,000-match test: 2.66).
- Defending choices (against an attacker, or saves) lean harder on the attributes behind them: their attribute slope × 1.5. A reference player is unaffected, so the choice fairness test holds.
- The expected gap between the best and worst choice of a match rose from 0.048 to 0.101 goals for a centre-back, 0.037 to 0.058 for a keeper and 0.035 to 0.062 for a defensive midfielder.
- Measured with the match profile (300 matches a position, specialised builds, worst policy less best, goals conceded a match):

| Seed            |          GK |          CB |          LB |           DM |      Pooled |
| --------------- | ----------: | ----------: | ----------: | -----------: | ----------: |
| match-profile   | 0.01 ± 0.05 | 0.15 ± 0.05 | 0.06 ± 0.04 |  0.03 ± 0.05 | 0.06 ± 0.02 |
| match-profile-b | 0.14 ± 0.05 | 0.08 ± 0.05 | 0.05 ± 0.05 | −0.01 ± 0.04 | 0.07 ± 0.02 |

Before match-20 the pooled figures were −0.004 ± 0.019 and 0.040 ± 0.020. Centre-backs gain most; a defensive midfielder's choices still barely move the goals conceded, and a keeper's depend on the seed. The goals-prevented gate passes on both seeds.

## Screening and saves (October 2026)

Match engine **match-21** (version 0.9.0). Sessions saved on match-20 replay unchanged; `tests/match-outcome-snapshot.test.ts` keeps that path.

match-20 left two positions where the choice barely moved the goals conceded: a defensive midfielder (best and worst policy 0.03 and −0.01 goals a match apart on the two seeds) and a keeper on one seed (0.01 against 0.14 on the other). Both seeds' keeper figures were within about two standard errors of each other at 300 matches, so part of the keeper's spread was sampling noise; the expected gap computed from the choices (0.058 goals) was still the smallest of the back line.

- A defensive midfielder's defence share × 2.1 instead of match-20's × 1.5 (`match.defending.screening.share`), still at most 0.6: 0.26 × 2.1 = 0.546 of the opposition's goals pass through their moments. The rest of the match scores correspondingly less, so goals per match hold.
- A keeper's saves lean harder on the attributes behind them: their attribute slope × 2.25 instead of × 1.5 (`match.defending.screening.attributeSlope`). A reference keeper is unaffected, so the choice fairness test holds.
- Measured with the match profile at 600 matches a position on both seeds (specialised builds, worst policy less best, goals conceded a match, standard error about 0.035):

| Seed            |   GK |   CB |   DM |
| --------------- | ---: | ---: | ---: |
| match-profile   | 0.08 | 0.15 | 0.07 |
| match-profile-b | 0.14 | 0.14 | 0.10 |

The defensive midfielder now prevents goals on both seeds, and the keeper's two figures agree within sampling error. Only the keeper, defensive-midfield and central-midfield snapshot samples changed (one central midfielder plays a holding slot), by at most two goals.

## International windows the player plays (October 2026)

Version 0.9.0. With **Play my international matches** on (`career.honours.playInternationals`), the week before a window, a player who would start for their senior side has the window's matches set out (`international.window`): their nation's qualifiers, keeping the qualifying fixtures' ids, or two friendlies drawn on `${seed}:window:${season}:${week}`. Continue stops on the window week until each is played or the rest are simulated; a season simulated to its end simulates them. A played match counts as a tournament match does: caps, goals and fame through the same credit, XP from the performance and decisions × opposition × importance (`international.window.importance`: qualifier 1.1, friendly 1). A qualifier's score joins its group table. With the option off, nothing changes: windows are simulated exactly as before.

National sides in windows, and in tournaments opened from 0.9.0, play a style drawn once per nation and seed (`${seed}:${nation}:style`) from the club styles; earlier tournaments keep every nation balanced, so a match saved part-way through keeps its sides.

## Growth you can see (release 1.0, X2)

From [EXPERIENCE-REDESIGN-1.0.md](EXPERIENCE-REDESIGN-1.0.md) §2. Constants in `CONFIG.career.levelXpRamp` and `CONFIG.career.card`; the rules in `src/engine/career/card.ts` and `progression.ts` (`xpToNext`). Pure derivations: no save field was added (schema 23 unchanged).

**Early level ramp: `levelXpRamp` = [30, 200, 320, 420, 480], paid back by `levelXpCatchUp` = 20.** The first five levels cost these steps. The ramp saves 1,152 XP against the long curve (`levelXpBase` 500 × `levelXpGrowth` 1.02^(n − 1)); levels 6–20 pay it back with a surcharge in proportion to (21 − level) — 145 XP at level 6 tapering to 10 at level 20, the rounding remainder one XP each on the first — so the steps keep rising (697, 698, 699, 702 … 733, 737, then the curve's 743 at level 21) and the total XP for level 21 and every later level equals the long curve's exactly (level 21 at 12,148; 30 at 19,395; 50 at 40,969; 99 at 149,082). Totals on the way: level 6 at 1,450 (curve 2,602), 10 at 4,248 (4,877), 15 at 7,788 (7,987), 20 at 11,411 (11,420). A career therefore ends with the same levels, attribute points and skill points as before; it reaches them sooner early on. A 90-minute debut earns at least 36 XP even against the weakest opposition (0.5 × 90 × 0.8), so match one ends in a level-up; levels 3–5 follow every two or three matches at about 100 XP a match. Careers saved on the old curve keep `levelXp`; one holding more XP into its level than a step now allows still validates (`careerValidation.ts` accepts the larger of the new and the curve step, and the cheapest of every curve shipped for a level's start) and takes the levels at its next XP. `tests/card.test.ts` asserts the totals.

**Debut skill point: `debutSkillPoints` = 1.** The first level-up of a career (from level 1, which a career never returns to, so once per career and with no saved flag) adds one skill point, so the debut's level-up holds two and a tier-1 skill (cost 2) can be picked at once; the level-up card leads to it. One skill point more over a career (validation allows it from level 2).

**Card tiers: `card.tiers` silver 55, gold 70, elite 80, icon 88.** Bronze below 55. The tier is read from the overall (`overallRating`), so it moves only when the overall does. Calibration against the measured ability curve (balance pass A: a striker at about 80 by 25) means a typical career crosses a tier about every two seasons until its prime; re-check against the career profile once it is next run.

**Squad status.** Youth, Backup, Rotation and Key come from the contract role (the loan's while on loan); Star is a Key player with the best overall in the squad; Captain while captaining the club; Legend once the club grants a testimonial.

**Next milestone.** One line, nearest progress first: a tier within `tierWindow` (3) overall points; else the next multiple of `statStep` (5) of the season's goals (forwards), assists (midfielders) or clean sheets (back line and keepers) within `statWindow` (2), once the first is in; else the next level, its XP and its points.

**Coach's plan.** Spends every attribute point greedily: each point goes to the attribute with the best overall weight per cost at the player's position (`ABILITY_WEIGHTS`; a keeper's goalkeeping 1, his trained mental attributes 0.25), lowest value first on a tie, then the attribute order. Deterministic; costs and caps as for a point spent by hand.

**Archetypes.** A skill branch reads as the identity it builds (Finishing: Poacher; Creativity: Playmaker; Dribbling: Magician; Defending: Stopper; Physical: Powerhouse; Mentality: Leader; Set pieces: Dead-ball expert; Goalkeeping: Shot-stopper), ranked by the skills unlocked in it.

## Retention (release plan step 3.6)

From the [25 October review](APP-REVIEW-2026-10-25.md) (P4, S4, W14). Constants are in `CONFIG.world.retention`; the rules in `src/engine/world/retention.ts` (`applyRetention`), run at the end of every `startNextSeason` and once in the schema 23 migration ([COMPATIBILITY.md](COMPATIBILITY.md#retention)). Deterministic, with no random draws, and idempotent; the simulation never reads what it drops, so a run with retention plays exactly as one without (the drift run below matches the baseline's champions, Golden Balls, player counts and Hall of Fame ranks season by season).

**History: `historySeasons` = 15.** The last 15 season summaries keep their tables, movement and play-offs. Older ones are compacted to `{ season, champions, cupWinners, divisionChampions, compact: true }` with empty `tables` and `movements` and no `phases` or `ties`. A full season costs about 240 KB and a compacted one about 5 KB. Fifteen covers a whole career at the top of the game and a generation of the World archive for about 3.6 MB at steady state. Nothing outside the World archive reads an older season: the review, awards, reputations, continental places and invariants read only the season just finished; trophies that name a play-off decider of a compacted season find it in `divisionChampions`. The World archive shows a compacted season's champion, division champion and cup winners, with a note that full tables are kept for the last 15 seasons.

**Archive: `archiveTop` = 5,000.** Once the world is on the shared Hall of Fame record, the archive keeps:

- everyone something in the world still names: every key and string value anywhere in the world except its live maps, the archive and the two-season event window (legacies with their children, teammates and mentees, records, awards and their shortlists, managers who played, the career's facts and stories, rivals, trophies, edits, this season's statistics and discipline, national squads). A new kind of reference is kept without a list to update;
- the archive's top career scorer (the career-goals record is measured against the archive's best);
- the 5,000 best Hall of Fame records (by rounded score, then id).

The rest are dropped and their rounded scores join `WorldArchive.pruned` as `[score, players]` pairs in ascending order (about 150 distinct scores after 25 seasons, bounded by the score range, not by the number of seasons).

**Ranks stay exact.** A rank counts everyone with a strictly higher score, named or pruned: `rank = 1 + named above + pruned above`, `of = named + pruned (+ the score's owner when not listed)`, with `pruned above` a binary search over the suffix counts of the pairs. A pruned player's score can never change, because points only reach players who play (season statistics), win awards (active candidates) or win caps (active squads), and pruning runs after everything a season credits. So the counts equal those of the full table at every later state. Only named players are offered as the next name to pass or the name just below. `tests/retention.test.ts` compares ranks with and without pruning on the same world (career, legacy and any score); `tests/retention.slow.test.ts` restores every pruned record after 200 synthetic seasons and compares again; and the drift run below matches the baseline's ranks season by season.

**Goalkeeping.** An outfield player's untrained goalkeeping is a fixed function of the id (`untrainedValue`), so it is no longer stored: `keeperAttributesOf` derives it, `ownKeeperAttributes` stores it before a change. Generation leaves it out (no draw moves: the generation fingerprints in `tests/avatar.test.ts` and `tests/crest-kit.test.ts` hold with it restored), and retention drops it from any outfielder whose stored values equal the derived ones, which loses nothing. Goalkeepers always store theirs (validated).

**Bounded lists and their caps.** Every list a long world grows is now bounded by the engine below its validator cap:

| List             | Engine bound                                                                 | Validator cap                            |
| ---------------- | ---------------------------------------------------------------------------- | ---------------------------------------- |
| Season summaries | One a season, in order; at most 16 in full                                   | 10,000; 100 in full                      |
| Archived players | Everyone named plus 5,000 (about 5,300 in practice)                          | 1,000,000                                |
| Pruned scores    | One pair per distinct score                                                  | 1,000,000 pairs                          |
| Awards           | 400 recent ones, plus Golden Balls and careers' awards (at most 21 a season) | 5,000 (4,600 after 200 seasons at worst) |
| Legacies         | One a career; a career lasts at least 14 seasons                             | 50 (`legacyLimit`, 700 seasons)          |
| Chronicle        | 600 per career                                                               | 600 × 51                                 |
| Moments          | 40 per career                                                                | 40 × 51                                  |

Awards kept the rules they had: every career's awards, those a legacy names and every Golden Ball (with its shortlist, which the ceremony shows) are kept whole, and the rest are trimmed oldest first at `recordLimit` (400, about seven seasons). Only the validator cap moved, from 2,000 to 5,000, with the bound above.

**Measured** with `npm run drift -- --seed drift-a --seasons 25` (a career retiring at 33 after 17 seasons, then the child for 8), before (0.10.0 rules on `release/1.0`) and after:

| Season                | Before            | After             |
| --------------------- | ----------------- | ----------------- |
| 1 (2026)              | 55.4 MiB          | 52.7 MiB          |
| 10 (2035)             | 73.8 MiB          | 67.7 MiB          |
| 16 (2041)             | 81.3 MiB          | 70.9 MiB          |
| 25 (2050)             | 90.7 MiB          | 71.9 MiB          |
| Growth, seasons 10–25 | 1.12 MiB a season | 0.27 MiB a season |
| Growth, seasons 17–25 | 1.01 MiB a season | 0.06 MiB a season |
| Projected at 34       | 100.8 MiB         | 74.3 MiB          |

At season 25 the archive went from 16.0 to 2.0 MB (5,322 records kept of about 60,000), history from 6.0 to 3.8 MB, and players from 42.8 to 39.3 MB (goalkeeping). Growth after the windows fill is the live world itself (about 120 more players and their contracts a season, and longer generated ids). The save's legacy rank (1,552 points, #1 of 58,868) and every season's career rank are identical to the run without retention. Retention takes about 0.2 s at a season start on a late save.

The 200-season check (`tests/retention.slow.test.ts`, about 25 s) synthesises a late save's growth on the shared national world with the engine's own functions: about 2,100 retirees, 57 awards and a career's Chronicle and Moments a season, and a legacy every 16 seasons. After 200 seasons the retained records hold 8.6 MB and grow about 16 KB a season; peaks were 15 full seasons, 7,167 archived players, 1,672 pruned score pairs, 921 awards, 12 legacies, 7,560 Chronicle entries and 512 Moments, all far below their caps.

## 1.0 targets (release plan step 2.3)

The [1.0 plan](RELEASE-1.0-PLAN.md#23-gates-that-encode-the-10-targets--m) sets targets the game must meet before 1.0. Each harness now measures and **reports** them beside the gates it already asserts; none fails a run yet. Every target has an `asserted` flag and the phase that meets it (`scripts/targets.ts` for the balance harnesses, `BUDGET_1_0` in `e2e/performance.spec.ts` and `scripts/check-bundle.mjs`). The phase that meets a target sets its flag to `true`, and from then on a miss fails the harness like any gate. `--assert-targets` on a `--check` treats every target as asserted, to see what a phase still owes. The bands live in one `TARGET_BANDS` object per harness. Match targets are detailed in [MATCH-BALANCING.md](MATCH-BALANCING.md#10-targets-release-plan-step-23); [ANALYTICS.md](ANALYTICS.md#balance-gates-and-live-data) maps each one to its live query.

How to run (the weekly `performance.yml` balance job runs the first two; `drift.yml` runs the third nightly on two seeds):

- `npm run profile:match -- --matches 300 --seeds match-profile,match-profile-b`, then `npm run profile:match -- --check`.
- `npm run profile -- --seed review-a --position ST` (likewise `review-b` CM, `review-c` CB, `review-d` GK) and `npm run profile -- --seed review-a --position ST --policy sponsor`, then `npm run profile -- --check`. Careers played with the C19 policies (`sponsor`, `stories`, `press`, `human`) feed the targets only; the gates judge the default-policy careers as before.
- `npm run drift -- --seed drift-a --seasons 25` (add `--no-career` for a world without one; about 25 minutes on a laptop), then `npm run drift -- --check`. Writes `artifacts/drift/<seed>.json` and a readable `<seed>.txt`.
- `npm run perf:fixtures`, `npm run build`, then `npm run test:performance` (Chromium, the late save) for the performance budget.

Bands marked _proposed_ were not fixed by the plan; this step proposes them and phase 7 agrees or changes them.

| Target                        | Band                                                                                                                                                                         | Harness        | Asserted in    | Baseline, 25 October 2026 (0.10.0)                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Choices matter                | Perfect vs worst play ≥ 0.30 goals a match for every position, on two seeds (goal difference, best less worst policy on the specialised setup)                               | match profile  | phase 5        | 0.03–0.32: only the striker clears it (0.32 and 0.31); GK 0.09/0.16, CB 0.17/0.09, LB 0.12/0.03, DM 0.10/0.08, CM 0.24/0.15, AM 0.16/0.10, RW 0.09/0.16 (±0.05–0.06). **Met and asserted (5.2):** GK 0.40/0.38, CB 0.58/0.46, LB 0.52/0.54, DM 0.50/0.44, CM 0.48/0.46, AM 0.61/0.50, RW 0.36/0.49, ST 0.46/0.48                                                                          |
| No dominant choice            | No choice best (highest expected value) in more than 60% of its situation's instances, situations with ≥ 30                                                                  | match profile  | phase 5        | 15 of 32 situation-seeds: one-on-one _stay on the line_ 96%, penalty save _stay_ 71–100%, free kick _short_ 76–85%, corner _short_ 76–77%, short distribution 78–84%, shot incoming _hold_ 65%, cross _claim_ 67%, penalty _corner_ 70%, defend-attack _tackle_ 61%, aerial _cushion_ 61%. **Met and asserted (5.2):** none of 48; the most, free kick _short_ and rebound _cut back_ 58% |
| Ratings                       | Per position mean 6.5–6.9, standard deviation 0.7–1.0, ≤ 3% at 9.0+, ≤ 3% at 5.0 or less                                                                                     | match profile  | phase 5 (5.3)  | Means 6.23–7.07, sd 1.12–1.70, 9.0+ 1.7–13.3%, ≤ 5.0 8.0–18.3%. **Met and asserted (5.3):** means 6.56–6.84, sd 0.74–0.96, 9.0+ 0.3–2.7%, ≤ 5.0 0–1.0%                                                                                                                                                                                                                                    |
| Match statistics              | Shots on target 30–40%; 11–14 shots a team; home possession p10 ≤ 40 and p90 ≥ 60                                                                                            | match profile  | phase 5 (5.3)  | 60.7–60.8% on target; 10.2–10.3 shots a team; possession p10–p90 47–52%. **Met and asserted (5.3):** 36.5–36.7%, 12.5 a team, 39–65/66%, 0.8 off the woodwork a match                                                                                                                                                                                                                     |
| Goals in added time           | 6–10% of all goals in added time (marked with their added minute)                                                                                                            | match profile  | 5.4 (asserted) | 0 of 13,009 goals in added time; 5.4: 7.1% and 7.0% on the two seeds                                                                                                                                                                                                                                                                                                                      |
| Honours fairness: ranks       | Median Hall of Fame rank of keeper, defender and midfielder careers within ×10 of the striker careers' median rank (_proposed_)                                              | career profile | phase 7        | Striker #1, keeper #2, centre-back #66, midfielder #453 (of ~60,800)                                                                                                                                                                                                                                                                                                                      |
| Honours fairness: tiers       | No award below tier 2 credited at full weight (Hall of Fame points equal to the same award in a tier-1 league)                                                               | career profile | phase 7        | 1 of 5 lower-tier awards at full weight (a tier-3 team of the season)                                                                                                                                                                                                                                                                                                                     |
| Honours fairness: Golden Ball | No line wins more than 50% of Golden Balls over the run                                                                                                                      | drift          | phase 7        | Attackers 25 of 25                                                                                                                                                                                                                                                                                                                                                                        |
| Prime years: fame             | Median age at fame level 10 ≥ 27                                                                                                                                             | career profile | phase 7        | 25 (23, 24, 25, 27)                                                                                                                                                                                                                                                                                                                                                                       |
| Prime years: fans             | Fan affection ≥ 95 in at most half the seasons from 25 (median career)                                                                                                       | career profile | phase 7        | 100% (80–100%)                                                                                                                                                                                                                                                                                                                                                                            |
| Economy                       | With the sponsor-accepting policy, lifetime earnings at 21, 25 and 29 at most ×1.25, ×1.5 and ×2 the football income (wages, bonuses, transfers) earned by then (_proposed_) | career profile | phase 7        | ×2.98, ×2.50, ×2.95 (striker ×2.33/2.37/2.50: 751k earned by 21 against 203k for the same seed refusing sponsors)                                                                                                                                                                                                                                                                         |
| Talent                        | 85+ and 90+ counts within ±25% of season 1                                                                                                                                   | drift          | phase 8        | 85+ 75 → 219 (+192%), 90+ 2 → 18                                                                                                                                                                                                                                                                                                                                                          |
| Ages                          | Every age bucket within ±25% of season 1                                                                                                                                     | drift          | phase 8        | 18–20 +88%, 33+ +170%, 24–29 −23 to −24%                                                                                                                                                                                                                                                                                                                                                  |
| National sides                | Senior XI mean ability within ±25% of season 1                                                                                                                               | drift          | phase 8        | Met: 85.8–87.1 → 88.0–90.0 (+2 to +4 points)                                                                                                                                                                                                                                                                                                                                              |
| Champions                     | Tier-1 champions' median points a game 2.1–2.5                                                                                                                               | drift          | phase 8        | 1.90                                                                                                                                                                                                                                                                                                                                                                                      |
| Survival                      | Tier-1 17th place median 0.85–1.1 points a game                                                                                                                              | drift          | phase 8        | Met: 1.05                                                                                                                                                                                                                                                                                                                                                                                 |
| Distinct champions            | 3–7 tier-1 champions per country over 20 seasons                                                                                                                             | drift          | phase 8        | 7–10 (Germany 10)                                                                                                                                                                                                                                                                                                                                                                         |
| Club money                    | Median club balance ≤ 2× the start; some clubs in debt                                                                                                                       | drift          | phase 8        | ×6.2 (0.3M → 1.7M); never a club in debt                                                                                                                                                                                                                                                                                                                                                  |
| Keepers bought                | Keepers ≥ 5% of AI purchases                                                                                                                                                 | drift          | phase 8        | 0 of 23,124                                                                                                                                                                                                                                                                                                                                                                               |
| Names                         | No same-squad duplicate names                                                                                                                                                | drift          | phase 8        | 46–67 a season                                                                                                                                                                                                                                                                                                                                                                            |
| Save growth                   | ≤ 0.5 MiB a season after season 10                                                                                                                                           | drift          | phase 3        | 1.12 MiB a season (55.4 → 90.7 MiB over 25 seasons). **Met and asserted (3.6):** 0.27 MiB (52.7 → 71.9 MiB)                                                                                                                                                                                                                                                                               |
| Save after 34 seasons         | ≤ 90 MiB (projected from the run when shorter)                                                                                                                               | drift          | phase 3        | 100.8 MiB projected. **Met and asserted (3.6):** 74.3 MiB projected                                                                                                                                                                                                                                                                                                                       |
| Validator caps                | No cap reached within 200 seasons at the run's growth                                                                                                                        | drift          | phase 3        | `history` (100) at season 100; `moments` (400) at season 196. **Met and asserted (3.6):** none within 200 (caps in [Retention](#retention-release-plan-step-36))                                                                                                                                                                                                                          |

Baselines: match profile 300 matches a position on `match-profile` and `match-profile-b`; careers to 34 on `review-a` ST, `review-b` CM, `review-c` CB and `review-d` GK, with `review-a` ST (`sponsor`) and `review-b` CM (`human`) for the economy; one 25-season world with a career and a child on `drift-a`. Season simulation took a median 43 s in Node (the drift summary reports it against the 75 s browser budget for information only). The performance budget's baseline is in [the performance section below](#performance-budget-for-10).

### Performance budget for 1.0

The plan's Phase 3 budget is reported by `e2e/performance.spec.ts` (`BUDGET_1_0`, on the late save) and `scripts/check-bundle.mjs` (shell + route ≤ 280 KB); phase 3 sets their `asserted` flags. The spec's regression tolerances stay asserted and its product targets stay reported, as before.

**Honest phone measurements (finding P2).** `Emulation.setCPUThrottlingRate` slows only the page's main thread. The phone profile now also attaches to every dedicated worker (`Target.setAutoAttach`, non-flattened, on the page's CDP session; `e2e/threads.ts`) and asks each for the same throttling. Chromium 153 refuses it ("Operation is only supported for pages, not workers"), so the row records `workerThrottling: "unsupported"`, and the spec traces each step (`toplevel` category) to report the main thread's and the workers' CPU time separately. The `scaled` figures add the workers' CPU time × (factor − 1) to the measured time, assuming worker work is on the critical path (it is during Continue: the main thread waits for the simulation and the save). Product targets and the budget use the scaled figure on the phone. The workers' heap is sampled with `Runtime.getHeapUsage` beside the page's for a peak across threads (a lower bound on process memory).

Baseline on 25 October 2026 (M1 Pro, Chromium 153, the late save of `npm run perf:fixtures`):

| Budget (late save)                              | 1.0 target                                  | Desktop                                                               | Phone (4×)                    |
| ----------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------- | ----------------------------- |
| Shell + route JS                                | ≤ 280 KB gzip                               | 1 route over: MatchBody 299.8 KB                                      | —                             |
| Hub-ready main-thread JS                        | ≤ 350 KB gzip                               | 408 KB                                                                | —                             |
| One Continue to the matchday                    | ≤ 1.2 s                                     | 2.8 s (one press)                                                     | 5.3 s measured; 14.2 s scaled |
| Continue until saved                            | ≤ 2 s desktop, ≤ 5 s phone                  | 4.8 s                                                                 | 9.0 s measured; 17.9 s scaled |
| Hub ready                                       | (product target ≤ 3 s)                      | 2.1 s                                                                 | 4.5 s measured; 8.8 s scaled  |
| Longest main-thread task during Continue        | ≤ 200 ms                                    | 98 ms                                                                 | 345 ms                        |
| Peak JS heap, page and workers, during Continue | ≤ 400 MB (plan: peak memory across threads) | 815 MB                                                                | 553 MB                        |
| Season simulation                               | ≤ 75 s                                      | 43 s median in Node (drift run; the browser adds transport and saves) | —                             |
| Save after 34 seasons                           | ≤ 90 MB                                     | 100.8 MiB projected (drift); 74.3 MiB after retention (3.6)           | —                             |
| First-session audio CPU                         | ≤ 100 ms                                    | not measured by a harness yet                                         | —                             |

CPU time by thread (ms), traced; the workers are not slowed by the phone profile:

| Late save       | Hub: main | Hub: workers | Continue: main | Continue: workers | Longest worker task |
| --------------- | --------: | -----------: | -------------: | ----------------: | ------------------: |
| Desktop (1×)    |       738 |        1,521 |          1,629 |             3,481 |                 868 |
| Phone (main 4×) |     3,032 |        1,439 |          6,182 |             2,952 |                 700 |

**Engine caches (step 3.8).** AI attribute targets are worked out once a season per player
(a memo keyed by the player object, rebuilt when its id, position, potential or age differ),
abilities once per selection or sort, and constant arrays are hoisted. Results are identical:
the soak's season hashes (seeds `endurance` and `fingerprint-b`, two seasons each), the world
hash after 16 weeks of the `populated` and `late` fixtures, the 10,000-match calibration
distribution and the outcome snapshot all match the code before. Weekly simulation in Node
(M1 Pro, 16 weeks with a career): `populated` 596 → 377 ms a week, `late` 506 → 302 ms; a
national soak season 35 → 20–30 s.

**First-session audio (step 3.9).** Traced in headless Chromium from the first click on
Settings until the music plays: before, a 3.4 s audio-worker task and music after 3.9 s; now
about 15 ms of worker time and music after 0.4 s. The main thread spends about 210 ms either
way, of which about 130 ms is the browser constructing Howler's `AudioContext` on the gesture;
the game's own audio code takes a few milliseconds.

## Your career story (release 1.0, X3)

All constants are in `CONFIG.career.story`; the story layer only reads the world.

- **Cast.** The mentor is the squad's highest-leadership player aged `mentorAge` (29) or more.
  The journalist (aged `journalistAge`) is seeded by world seed, player and the club's country,
  so a move abroad brings a new one. The family member is `familyAgeGap` years older than the
  player, or the parent for a child of an earlier player.
- **Memory.** A memory is recalled while at most `memorySeasons` (1) seasons old and never in
  the week it was made. The speaker's own memory comes first; otherwise the newest memory is
  recalled on `generalRecall` (50%) of cards, by a hash of the card id.
- **Chapters.** Chapter 2 starts at `twistAt` (40%) of the season's weeks, chapter 3 at
  `finaleAt` (75%). A title race is first place or within `raceGap` (6) points.
- **Milestones.** A scene stays new for `freshWeeks` (1) weeks. The hundred-appearance scene
  uses `appearances`; a dream move is to a top-tier club at least `dreamGap` (10) reputation bigger.
- **Loyalty.** After "Not interested in moving this season", transfer, loan and pre-contract
  offers from clubs less than `loyaltyGap` (15) reputation bigger are declined for the player
  in the week they arrive; a much bigger club still asks.
- **Routine press.** New careers start with the team-first tone answering win, loss, goal and
  big-match questions; moves, rivals, droughts and rumours still wait for the player.
