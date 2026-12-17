# Design principles for Pitch to Glory — 17 December 2026

What makes a decision-based football career game rewarding and engaging, what the evidence says,
and what that means for this game. It combines:

- an automated playtest of the live game (0.11.0) on 17 December 2026, at phone size;
- a research brief on game design, reward feel and engagement:
  [research/DESIGN-RESEARCH-2026-12.md](research/DESIGN-RESEARCH-2026-12.md), with 56 sources.
  Each source is marked by how it was checked: read in full, seen in search results, or blocked.

Use it as the reference when you plan or review work. Each principle ends with a test that a
feature or screen must pass. Source numbers such as [S7] refer to the research brief.

The owner's goals are the lens throughout:

- pride in growth;
- a career story;
- less reading and fewer menus;
- one clear next action;
- visible progress;
- fewer but more meaningful match events;
- EA FC Player Career as the reference feel.

---

## 1. Playtest record (live 0.11.0, 17 December 2026)

**Method.** Playwright drove the live site at 390 × 844 with touch, as a phone would. It played two
fresh careers in England's lowest tier, both at Gateshead Town:

- a striker ("Finisher") for 3 matches;
- a centre-back ("Stopper") for 2 matches.

Match one of each played in real time and the rest were skipped with Space. Choices rotated
1 → 2 → 3, so every kind of option was tried. Analytics were blocked for the run. Decisions were
instant, so a person reading the cards would add about 30–60 s a match.

Release/1.0 already changes the hub, levels, story and feel (X2, X3, X4, X5a). Those changes are
not live yet, so findings they already address are marked **(fixed in 1.0)**.

### Numbers

| Measure                             | Striker                                                                                                        | Centre-back    |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------- |
| Wizard, tap to hub                  | 3.2 s (world build 0.8 s)                                                                                      | 3.0 s          |
| Chains per match                    | 4, 5, 5                                                                                                        | 4, 4           |
| Decisions per match                 | 7, 9, 7                                                                                                        | 8, 8           |
| Real-time match (instant decisions) | 88 s: ticker 41 s, clips 22 s, cards 16 s, anticipation 6 s                                                    | 90 s           |
| Skipped match                       | 40 s, 34 s (clips about 15–18 s cannot be skipped further)                                                     | 36 s           |
| Results                             | W 1–0 (90+1′ winner), W 2–0 (penalty), W 3–1                                                                   | D 0–0, W 2–1   |
| Rating                              | 6.9, 6.9, 7.1 (a goal in every match)                                                                          | 8.5 (0–0), 7.1 |
| XP                                  | +145, +151, +139 → 435/500 at level 1, no level-up after 3 matches **(fixed in 1.0: level 1 after match one)** | +206, +147     |
| Choices that succeeded              | 13 of 23 (57%)                                                                                                 | 13 of 16 (81%) |
| Console errors                      | none (four WebGL "GPU stall due to ReadPixels" warnings, likely from screenshot capture)                       | none           |

### How it felt (what a player would notice)

What works:

1. **The match length is right.** About 1.5 minutes with instant decisions, so about 2–2.5 minutes
   for a person: on the 2–3 minute target.
2. **The chain arc lands.** The striker's first match ended 0–0 until a three-step chain in
   stoppage time: beat him (57%), hold the run (78%), first time (60%), goal. The headline read
   "Late, late show: Luca Ferrand snatches it". This is the experience to build everything around.
3. **The report screen is strong.** Score, rating, XP and fame are on one card, with a clear
   "Continue to next matchday".

What doesn't:

4. **One option is nearly always best.** On most first steps the "Control / Hold your run" option
   is the highest at 70–81%, and the card shows no reward for taking a risk. It shows only the
   chance and the outcome's name ("Get there", "Control"), not what you gain on success or lose on
   failure, except for some "If not: …" lines. A rational player always picks the top percentage,
   so the step is not a real decision [S5, §2.2].
5. **The same three options keep coming back.**
   - Striker: across 22 steps, the first step offered "Set it / Turn him / Run in behind" 9 times
     and "Near-post run / Far-post drift / Hold your run" 5 times.
   - Centre-back: the first step was "Get goal-side / Press him / Cover the pass" in 6 of 7
     defensive chains.
   - The situation headline changes ("Rebound falls to you", "Cross into your box"), but the
     options often don't fit it. A rebound offers off-ball runs; a cross starts with "Press him".
6. **Some causes don't make sense or say nothing.**
   - "Morale helped" appeared 5 times.
   - "Marker tight on you **helped**", "Opposition quality helped", "Heavy pitch beat you".
   - "Keeper on the ground beat you", for a cut-back pass.
   - Decision transparency is a core pillar (AGENTS.md §9.5), and these lines undermine it.
7. **Some finishing steps have no good option.** Twice all three options were long shots: 37/16/36%
   and 29/35/32%. Reaching the last step of a chain and having no real choice feels like a trap.
8. **Ratings don't reward the big moments.**
   - The striker's 90+1′ winner earned a 6.9, and his live rating read 6.2 at 90′.
   - The centre-back earned 8.5 for a 0–0.
   - Scoring feels under-rewarded next to defending. This is a small sample; check it in the match
     profile before tuning.
9. **The ticker screen is empty.** At kick-off the momentum card is blank, there are no event chips,
   and the bottom half of the phone screen is empty.
10. **Phone layout problems:**
    - Option names wrap word by word on the card ("Near- / post / run").
    - A player's name label is cut off at the top edge of the clip.
    - "Your clubhouse is ready offline" covers the wizard's step indicator.
    - The match card needs a scroll to see all three options.
11. **The hub after three matches is a wall of text.** It shows the manager's plan, objectives, a
    30-word "Continue plays out week 3, then stops in week 4…" sentence, and three items waiting
    **(fixed in 1.0: slim hub, X4)**.
12. **Defenders do get moments.** The centre-back had 4 chains a match, with stops, a dribble out of
    a press and a late lead held. But every defensive chain starts with the same menu (see 5).

---

## 2. Principles

Each principle gives the rule, the evidence, where the game stands (the playtest and release/1.0),
what to do, and a test.

### P1. Every decision is a real trade-off, and the card shows both sides

- **Evidence.**
  - Sid Meier: a decision is interesting only when no option is always best [S5].
  - Prospect theory: people weigh what they can lose more heavily than what they can gain, so
    showing both changes choices (§2.5).
  - Into the Breach shows every consequence before you commit [S6].
- **Where we are.** A chance is shown, but payoffs aren't, and the safest option is usually best
  (playtest 4).
- **Do:**
  - Give every option two tags, a payoff on success and a cost on failure, as short chips. For
    example "Goal · +0.8" and "Ball lost · −0.2".
  - Make the safe option pay less: it keeps the chain alive but lowers the next step's odds, or ends
    the chain without a shot.
  - Context should flip which option is best: scoreline, stamina, the defender's pace, archetype,
    the manager's instruction.
  - In the engine's profile, assert that no option's expected value leads in more than about 60% of
    situations.
- **Test:** in a sample of 1,000 cards, does the highest-percentage option win on expected value
  less than about 60% of the time?

### P2. Options fit the situation, and situations vary

- **Evidence.**
  - Emily Short: content pools need coverage measurement, or the same items repeat [S19].
  - Road to the Show's standing criticism is repetition [S30].
- **Where we are.** Repeated menus, and options that don't fit the headline (playtest 5).
- **Do:**
  - Each situation (rebound, cross, through ball, press, set piece) has its own first-step menu.
    Shared menus are only a fallback.
  - Add a coverage test over 500 simulated matches. Fail it if one menu makes up more than about 25%
    of first steps, or if a situation's options don't belong to its family.
- **Test:** can a player name three different situations they faced in a match, each with
  different choices?

### P3. Transparent odds, honest causes, a disclosed safety net

- **Evidence.**
  - Players read odds emotionally. An 85% miss feels like a bug, and XCOM's designer regretted
    hiding the fudging [S7].
  - A bounded, disclosed protection against streaks feels fair without changing the averages
    (§2.3).
- **Where we are.**
  - The odds are true.
  - Some cause lines are generic or contradictory (playtest 6).
  - Some last steps have no good option (playtest 7).
  - The approved "drought director" exists and is stated openly.
- **Do:**
  - **Causes.** A cause names the deciding factor in plain words, with numbers when useful ("Beaten
    for pace: 81 vs your 66"). Retire "Morale helped" unless morale really was the largest factor.
    Phrase a tight marker as "beat him despite a tight marker", never "helped".
  - **Floor.** Every final step offers at least one option at 45% or better, unless the chain's
    stakes said beforehand that it's a hard chance ("Half a chance").
  - **Display cap.** Show at most 95%, so near-certain options can still fail without feeling like a
    lie.
- **Test:** does the cause line match the factor that moved the odds most? Check this with a unit
  test on the engine's factor breakdown.

### P4. Consequence density beats quantity

- **Evidence.**
  - Into the Breach cut about 60% of its planned content for clarity [S6].
  - Decisions with no visible effect teach players that decisions don't matter (§2.7).
- **Where we are.** 4–5 chains and 7–9 decisions a match: right on target. The owner's earlier
  "too many inconsequential events" is fixed.
- **Do:**
  - Every chain ends in something the player sees: a goal or a chance, a rating swing shown on the
    card, XP, or a story fact.
  - Show the rating change per chain on the outcome line ("+0.4").
  - Keep it at 4–6 chains. Don't add more.
- **Test:** for any chain, can the player say what changed because of their choice?

### P5. Ratings and rewards follow what the player remembers

- **Evidence.**
  - Progression tied to on-field play is what reviewers praise [S14].
  - Opaque or unfair-feeling ratings are a top complaint about career modes [S15, A2].
- **Where we are.** A late winner earned a 6.9 and a quiet 0–0 an 8.5 (playtest 8). The in-match
  rating drifts low.
- **Do:**
  - Weight the decisive moments: a winner, a goal-line save, a penalty.
  - Make the report's "What drove your rating" show the 2–3 biggest contributions.
  - Check with `npm run profile:match` per position before tuning. The 1.0 rating band is in
    BALANCING.md.
- **Test:** does the match the player remembers as their best get their best rating?

### P6. Juice amplifies rare, earned moments in three tiers

- **Evidence.**
  - Juice makes the same mechanic feel better [S8, S9], but it can mask weak design and habituate
    if it's everywhere [S8, §3.5].
  - Hearthstone and Peggle choreograph anticipation, reveal and celebration [S39, S41].
  - WCAG asks that motion can be turned off [S11].
- **Where we are.**
  - X5a (in 1.0) adds press feedback, count-ups, bar fills, haptics, a crowd swell before chains and
    stings on outcomes.
  - The goal and level-up sequences are X5b.
- **Do:**
  - Use three tiers:
    - **routine:** a tick and a colour, e.g. a step won;
    - **notable:** a card pulse and a sting, e.g. a goal, a tier step or a new skill;
    - **milestone:** full screen and skippable, e.g. debut, first goal, new card tier, trophy, a
      last-minute winner.
  - One "over the top" moment a match at most.
  - Reduced motion keeps the same information and sound, without the motion.
  - Track how often players skip each celebration, and shorten any that most skip [S42].
- **Test:** does the player get one celebration per match that they'd want to screenshot?

### P7. Growth is visible every session

- **Evidence.**
  - Endowed progress: a card that starts with 2 of 10 stamps filled is finished more often (34% vs
    19%) [S13].
  - People speed up as a goal comes closer [S45].
  - FIFA Ultimate Team card upgrades and Football Manager's attribute arrows are the shipped
    references (§4.4).
- **Where we are.**
  - Live: no level-up in 3 matches (playtest XP).
  - Release/1.0 (X2) adds the fast ramp, the debut skill point, card tiers, the growth strip and the
    report's growth beat.
  - "You at 17 / you now", the full-screen ceremony and the season recap are still open.
- **Do:**
  - Every progress bar starts with credit ("Debut played · 1 of 3 to Silver").
  - The hub always shows the next threshold and how far away it is.
  - Build "You at 17 / you now" as a ghost overlay on the card. This needs the starting overall
    stored.
  - Add a season-end recap showing before and after.
  - Show potential as an honest band, so effort is never wasted on an attribute at its cap.
- **Test:** after any match, can the player point at one number that went up and say why?

### P8. The story is made from the player's own facts

- **Evidence.**
  - Storylets selected by quality and salience [S19].
  - Directors that pace events along a tension curve, including setbacks [S46].
  - Nemesis rivals remember [S20].
  - Football Manager fans write their careers up as blogs [S37].
- **Where we are.** Release/1.0 (X3) adds:
  - a recurring cast;
  - story cards that recall past choices;
  - three chapters a season;
  - milestone scenes;
  - a rival line;
  - auto-answered routine press and a declined-offer digest.
- **Do:**
  - Every story line cites a stored fact ("After your hat-trick against Rovers…").
  - The weekly picker shows one or two cards, chosen as a director would. Allow setbacks (benched,
    injured, the rival wins), followed by a way back.
  - Run a simulation test of 1,000 careers that reports unused and overused cards and bad sequences.
  - Build a debug view showing which cards are eligible and why [S51].
  - Give the rival 3–4 persistent traits and a head-to-head record.
- **Test:** could the Chronicle of a finished career be read aloud as a short biography with no
  generic lines?

### P9. One clear next action, with less reading

- **Evidence.**
  - A soft-launch case raised day-one retention from 15% to 25% by simplifying menus [S54].
  - Candy Crush Soda redesigned its navigation after "feature sprawl" [S56].
  - Progressive disclosure [S23].
  - Fast to first play [S53].
- **Where we are.**
  - Live: the hub is a wall of text (playtest 11) and the wizard needs a manual "Build world".
  - Release/1.0 (X4) adds the slim hub, five stable tabs, the express path and the quick-start
    world.
- **Do:**
  - Each screen has one primary button.
  - Story and decision cards show a headline of 6–10 words, one line and two buttons, with longer
    text behind "More".
  - Unlock the agent, lifestyle and media after the first season, flagged with a "new" dot rather
    than a menu.
  - Fill the empty ticker with event chips and a live line from your manager or the crowd, instead
    of blank space.
  - Fix the phone layout issues in playtest 10.
- **Test:** count the words on the phone's first screen (target ≤ 60). Can a new player say what to
  tap next without scrolling?

### P10. The first five minutes end in pride

- **Evidence.**
  - Fewer than 40% of mobile players come back after a first session, and the first session decides
    it [S53].
  - Teach by doing [S53, S55].
- **Where we are.** The live wizard takes 3 s, but the first match ends without a level-up.
  Release/1.0 has the debut level-up and first skill pick.
- **Do:**
  - The first match is tuned to have at least one high-stakes chain the player can win (a set-up
    chance at 60% or better).
  - After it: a level-up, the first skill and the first card.
  - Add a measured funnel: wizard → kick-off → first chain → level-up → skill pick → second match.
    It can use the existing PostHog consent tiers.
- **Test:** within 5 minutes, has a new player scored or saved something, levelled up and picked a
  skill?

### P11. Ethical engagement: performance and story, not compulsion

- **Evidence.**
  - The dark patterns catalogue: grinding, timers, streaks, paid randomness [S17].
  - Need satisfaction (competence, autonomy, relatedness) predicts enjoyment [S2, S3].
  - Pay-to-win and timers are the main complaints about mobile football games [A4].
- **Do:** follow the checklist below for every feature. Describe "no pay-to-win, no timers" on the
  landing page as a strength.
- **Test:** the checklist below.

### P12. Progression is earned in the mode you play

- **Evidence.** NBA 2K MyCareer and some Road to the Show years tied levelling to a separate economy
  or mode, and reviewers punished it [A1].
- **Do:** XP and attributes come only from matches, training and story. Show the XP breakdown on
  every report. Never add a premium currency.

---

## 3. Ethics checklist (every new feature)

- No daily or weekly streak that punishes you for missing a day. Challenges rotate; they don't
  expire with a penalty.
- No countdown timers, energy gates or "only today" offers.
- No randomised rewards tied to payment, and no loot boxes. Randomness comes from play and story.
- No notifications that guilt the player. A "Welcome back" summary replaces catch-up pressure.
- Every session can end on a natural stopping point: the report says "a good place to stop" with
  the next hook as information, not as a nag.
- The odds shown are the true odds, and any protection against streaks is disclosed in game.

---

## 4. Priorities

Release/1.0 already covers P7–P10 in part. The match work is where most of the remaining gap is,
and the match is the core loop.

| #   | Work                                                                                                                              | Principles | Fits in            |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------ |
| 1   | Payoff and cost chips on every option; the safe option pays less; context changes the best option; an expected-value balance test | P1         | Match tuning       |
| 2   | Situation-specific first-step menus and a coverage test                                                                           | P2         | Match tuning       |
| 3   | Honest cause lines (the largest factor, plain words) and a final-step floor                                                       | P3         | Match tuning       |
| 4   | Rating weights for decisive moments, "What drove your rating", and per-chain rating deltas                                        | P4, P5     | Match tuning       |
| 5   | The ticker fills its screen (chips, live line) and the phone layout fixes                                                         | P9         | Match tuning / X5b |
| 6   | Three-tier celebrations with skip-rate tracking (goal and level-up sequences)                                                     | P6         | X5b                |
| 7   | "You at 17 / you now", the ceremony for big moments, and the season recap                                                         | P7         | X2 remainder       |
| 8   | Story simulation coverage test, debug view, rival traits                                                                          | P8         | X3 remainder       |
| 9   | Progressive disclosure of off-pitch systems after season one                                                                      | P9         | X4 remainder       |
| 10  | First-session funnel and a winnable high-stakes chain in match one                                                                | P10        | Phase 9            |

**After each item, run the same playtest** against a local build:
`docs/research/playtest/` (see its README) with `baseURL` pointed at a local preview. Compare the numbers
in section 1, then have a person play.

---

## 5. Limits of this document

- **The playtest is automated.** Five matches in two careers is a small sample. It measures time,
  odds, outcomes and layout. Whether something is fun needs a person.
- **The research has gaps** (see the brief's caveats).
  - Only about 9 of the 56 sources were read in full.
  - Reddit and the EA forums were unreachable.
  - Community opinion comes second-hand from reviews.
- **Assumed thresholds.** The 60% expected-value share, the 45% floor and the 95% display cap are
  starting points to tune, not findings.
