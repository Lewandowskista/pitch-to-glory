# Design research brief for Pitch to Glory

Method note. About 11 web searches were run (search snippets only, no full-page fetches). Claims tied to a search result carry source numbers [S#]. Claims from the author's prior knowledge of well-known books, talks and papers are marked "(from memory)". Specific numbers that could not be confirmed are marked "unverified". Sources marked "URL unverified" are real works whose exact URL was not checked this session.

Owner's pain points, used as the lens throughout: too much reading and menus; unclear next step; invisible progress; too many inconsequential events per match. Desired feel: pride in growth, a career story, EA FC Player Career as the reference.

---

## 1. Core frameworks

**1.1 Design the experience from the player's side (MDA).**

- Why: Hunicke, LeBlanc and Zubek split a game into Mechanics (rules), Dynamics (runtime behaviour) and Aesthetics (the emotions the player feels). Designers build from M upward but players experience from A downward, so you choose the target feeling first (from memory) [S1].
- Example: Slay the Spire chooses "tense, clever deck-building" and tunes card and relic mechanics to that.
- Apply: write the target aesthetics as sentences ("I earned that", "I watched myself grow", "that was my story") and audit each screen against them. Anything that serves none (an inbox event with no consequence) is cut or merged.

**1.2 Every screen should feed competence, autonomy or relatedness (SDT / PENS).**

- Why: Ryan, Rigby and Przybylski found the three needs each independently predicted enjoyment and future play. PENS is the measurement model. A later review says need satisfaction explains appeal but not problematic use, so it is a design target and not a retention hack [S2, S3].
- Example: Hades gives competence (visible mastery via mirror upgrades), autonomy (build choice) and relatedness (character relationships that grow per run) (from memory).
- Apply: competence = visible stat gain with clear cause; autonomy = real choices (role, risk, training focus) with differing outcomes; relatedness = rival, manager trust, teammates, fans, child heir. Tag each feature with its need in the design doc.

**1.3 Autonomy needs meaningful, distinguishable options, not more options.**

- Why: SDT autonomy is felt when choices express values and have visible consequences. Cosmetic-only choices do not satisfy it (from memory of PENS/SDT literature) [S3].
- Example: Football Manager's tactics screen gives few high-impact levers that the match visibly reflects.
- Apply: each decision-chain option should differ in risk/reward profile (safe pass vs through ball), not just in label.

**1.4 Flow needs clear goals, immediate feedback and challenge matched to skill.**

- Why: Csikszentmihalyi's flow conditions are clear goals, immediate feedback, and challenge/skill balance. Too easy produces boredom, too hard anxiety (from memory) [S4].
- Example: Games with dynamic difficulty (Resident Evil 4's hidden adjustment) keep players in the band (from memory, unverified detail).
- Apply: opponent strength, objectives and chain stakes scale with club tier and form. Let the player see the stakes before the first decision (already planned). Show a "form" and "confidence" modifier so the difficulty adjustment is legible.

**1.5 Sid Meier: a game is a series of interesting decisions.**

- Why: A decision is interesting when no option is always best, the context changes, and the player can reason about the trade-off. Dominant strategies and pure luck kill it (from memory) [S5].
- Example: Civilization's city placement, Into the Breach's single-turn puzzles.
- Apply: audit each of the 4-6 chains for a dominant option. If "safe pass" always has the best EV, the chain is not a decision. Tie option value to context (stamina, scoreline, opponent defender, archetype, instructions).

**1.6 Match the loop's tempo to the player's attention budget.**

- Why: MDA plus flow: if the dynamics demand reading when the player wants feeling, aesthetics collapse. Into the Breach's designers cut 60% of planned content to keep clarity (reported in interview) [S6].
- Example: Into the Breach removed city-building and tech trees to protect the core puzzle.
- Apply: the owner's "too much reading and menus" is a tempo mismatch. Cut or batch off-pitch content to the same standard (see section 8).

---

## 2. Meaningful decisions and transparency

**2.1 Show information that lets the player decide, before they commit.**

- Why: Into the Breach shows exactly what every enemy will do. Ma said the requirement that the player understands any situation "restricted our game design options considerably", which the team accepted [S6].
- Example: Into the Breach telegraphs attacks; losses feel like the player's own error.
- Apply: your % and reasons display is the right instinct. Keep reasons short (max 2-3 chips: "Finishing 74", "Tired -6", "Defender strong") so it does not become reading.

**2.2 Players read displayed odds emotionally, not mathematically ("95% miss").**

- Why: Jake Solomon said players treat 85% as near-certain and a miss feels like a bug. XCOM biased displayed numbers toward feel (an 85% shot is often closer to 95%), and he later said he should probably have offered a fixed-odds option [S7].
- Example: XCOM 2 and the "bad streak breaker" on easier modes; Dispatch reportedly auto-succeeds anything above 76% (reported by PC Gamer, secondhand) [S7].
- Apply: decide and document policy. Recommended: show true odds, rounded to 5s, and use a transparent pity rule that is disclosed in-game ("Your luck: you have missed 3 in a row, next big chance gets a boost") rather than hidden fudging. Disclosed pity respects the "decision transparency" pillar in AGENTS.md. Avoid showing 90%+ for outcomes that can fail; cap displayed confidence at 90% with true odds equal.

**2.3 Streak protection is fairness perception, not cheating, if it is bounded and visible.**

- Why: humans expect independent random events to "even out" (gambler's fallacy), so streaks feel rigged (from memory, Tversky/Kahneman line of work). Bounded pity systems reduce rage quits without changing averages much (from memory).
- Example: XCOM easy-mode streak breaker; Slay the Spire's rare-card chance offset rises each time a common is shown (from memory).
- Apply: use shuffled-bag or pity counters inside a chain sequence per match so a player with 70% choices does not see 0 of 5 in a match. Keep long-run averages test-asserted in the engine's 10,000-match tests.

**2.4 Make consequences visible: one-line cause plus a downstream effect.**

- Why: understanding why something happened is what turns outcome into learning (competence) and keeps losses from feeling arbitrary (from memory of feedback literature) [S3].
- Example: Football Manager's match analysis and attribute arrows explain why something happened.
- Apply: outcome line = cause ("Beaten for pace: his Pace 81 vs your 66"), then a tiny consequence tag ("Rating -0.3, Manager trust +0"). Ratings and XP changes should be traceable to specific choices.

**2.5 Risk and reward framing: label the stake, not only the probability.**

- Why: prospect theory says losses loom larger than gains, and people overweight small probabilities (from memory, Kahneman and Tversky 1979). Framing "70% to score, big XP" vs "30% to fail, rating drop" changes behaviour.
- Example: Slay the Spire elite fights show risk and reward before the choice.
- Apply: each option gets two tags: success payoff ("+goal, +0.8 rating") and failure cost ("lose ball, -0.2"). Keep a "safe" option that never hurts but pays less, so a decision is always interesting.

**2.6 Choice overload: keep 2-3 options and few decisions per session.**

- Why: Iyengar and Lepper's jam study found more options reduced purchase rates; later meta-analyses show the effect is conditional, strongest with complex, unfamiliar options (from memory, effect size contested). Hick's law: decision time grows with option count (from memory).
- Example: Hades offers three boons per choice; Slay the Spire card rewards show three cards (from memory).
- Apply: the planned 2-3 choices per step is right. Hold total match decisions near 4-6 (about 12-15 micro-choices at most) and keep every off-pitch screen to one primary decision at a time.

**2.7 Cut inconsequential decisions; consequence density beats quantity.**

- Why: the owner's complaint. Decisions with no visible effect teach players that decisions do not matter (from memory). Into the Breach cut content for the same reason [S6].
- Apply: merge or drop key moments that do not change rating, XP, score or story flags. Prefer 3 high-stakes chains over 6 low-stakes ones. Every moment should answer "what changes if I choose differently?".

---

## 3. Reward feel (juice) and feedback

**3.1 Juice amplifies a good action; it does not replace one.**

- Why: Jonasson and Purho's GDC Europe 2012 talk takes a plain block-breaker and layers particles, screen shake, sound and animation to make the same mechanic feel more satisfying [S8]. A later talk, "Don't Juice It or Lose It" (Kelly, 2014), argued juice can mask weak design [S8].
- Example: Vlambeer's Nuclear Throne gun feel: camera kick, fast-decaying shake and sound tuned per weapon [S9].
- Apply: put juice on the three moments that matter: a goal, a decision resolved, a level-up. Do not juice routine UI.

**3.2 Anticipation, then impact, then settle.**

- Why: Swink's _Game Feel_ frames feel as real-time control plus simulated response; animation principles (anticipation, impact, follow-through) make outcomes readable (from memory) [S10].
- Example: Vlambeer's hit pause and recoil on hits (from memory) [S9].
- Apply: for a decision outcome: 150-250 ms pause before the result, a brief hitstop (about 60-100 ms on goals, unverified tuning value), the result, then a calm hold so the one-line cause can be read. The pause itself builds tension, which fits a decision-based game.

**3.3 Count-ups and before/after pairs make a reward land.**

- Why: animated tallies stretch the reward moment and let players watch value accumulate (from memory; practice common in score screens).
- Example: EA FC and FUT animated rating and stat increases on a card; Football Manager shows attribute arrows after the update (from memory).
- Apply: post-match: rating counts to final value, XP bar fills and overflows into the level, attribute points appear as green "+" chips. Skippable with one tap.

**3.4 Layer sound and haptics, because they carry feel at low reading cost.**

- Why: audio and haptics give feedback without text and work for players who skim (from memory).
- Example: mobile puzzle games pair rising-pitch chimes with combos (from memory).
- Apply: a short procedural chime ladder for goal, level-up, tier-up; haptic tick on Android via the platform adapter (planned for milestone 11); all behind settings toggles and audio after first interaction.

**3.5 Reserve the biggest celebrations for rare milestones to avoid reward inflation.**

- Why: if everything celebrates, nothing does; habituation reduces the effect of repeated stimuli (from memory, habituation literature). "Don't Juice It" critique reinforces restraint [S8].
- Example: FUT walkouts and pack animations are tiered by rarity (from memory) so rare is loudest.
- Apply: three feel tiers: routine (small tick), notable (card pulse), milestone (full screen: first goal, tier-up, debut, trophy). Use the tier system you already have (Bronze to Icon) to scale it.

**3.6 Reduced motion: keep the information, remove the motion.**

- Why: WCAG 2.1 SC 2.3.3 and the `prefers-reduced-motion` media query let users opt out of non-essential animation; vestibular disorders make shake and parallax harmful [S11].
- Example: many modern games provide "reduce screen shake" toggles (from memory).
- Apply: under reduced motion replace shake and zoom with a colour flash, a held frame, a sound and a static before/after. Count-ups become instant with a "+N" badge. Never use shake as the only signal; always give text or icon and an aria-live announcement of results.

**3.7 Feedback latency: respond within about 100 ms.**

- Why: Nielsen's response-time limits: about 0.1 s feels instant (from memory) [S12]. The project already requires under 100 ms.
- Apply: acknowledge every tap instantly (press state) and then play the longer reveal.

---

## 4. Progression and visible growth

**4.1 Fast early levels, then slower: front-load the first wins.**

- Why: early rewards establish the loop and the habit of progress. Your X2 change already does this (levels 1-5 at 30/200/320/420/480 XP).
- Example: most RPGs and idle games grant the first few levels within minutes (from memory).
- Apply: ensure the first match ends with a visible level or tier event. The bonus debut skill point agreed with the owner supports this.

**4.2 Endowed progress and goal gradient: start the bar partly full and show it filling.**

- Why: Nunes and Dreze's car wash study: a 10-stamp card with 2 pre-stamped completed more (reported 34%) than an 8-stamp blank card (19%) [S13]. The goal-gradient effect says effort rises as people near a goal; the Kivetz coffee-card detail is secondhand (unverified) [S13].
- Example: LinkedIn profile completeness bars; a "quest log" with the first step done (from memory).
- Apply: every next-goal bar starts with credit ("Debut played: 1 of 3 toward Silver"). Show the next tier or skill as a bar with remaining XP on the hub. Use it for pride, not pressure: no countdown timers.

**4.3 Layer goals by time horizon.**

- Why: players need something to aim at now, soon and eventually (from memory, common F2P and RPG practice). Goal layers: this match (objectives), this week (training target), this season (league, cup, awards), career (tier, records, legacy).
- Example: Football Manager shows season objectives from the board while matches have their own stakes (from memory).
- Apply: hub shows one goal per layer, strongest first. Do not show all four at once on mobile.

**4.4 Make invisible growth visible: before/after, deltas, arrows.**

- Why: gradual stat changes are invisible unless compared against a past snapshot (from memory). Football Manager's attribute arrows and EA FC's "+N" card change are shipped answers.
- Example: FM's green and red arrows after a training update; FUT card OVR changes with an upgrade animation (from memory).
- Apply: player card shows last-5-matches deltas and a "since debut" ghost silhouette on a radar chart. A weekly "growth strip" (already on the hub) should show specific attributes that moved and why (training, match, trait).

**4.5 Milestones and named thresholds give growth a shape.**

- Why: round or named thresholds (100th appearance, first 10 goals, Silver tier) provide natural story beats and goals (from memory).
- Example: Achievements, FUT cards changing colour tier, NBA 2K badges tier-up (from memory).
- Apply: your tiers are the right frame. Add small named milestones ("First goal", "10 matches", "First MOTM") with a short celebration and a Chronicle entry.

**4.6 Mastery over grind: progression should come from play quality.**

- Why: Operation Sports reviewing MLB The Show 18 said that with microtransactions removed, progression tied to on-field performance made the reviewer feel more invested in their actual performance [S14]. The EA FC forum complaints include "moving percentage requirements" that feel like fake progression and slow progress for some builds [S15].
- Example: Road to the Show ties development to performance; FC Player Career complaints centre on opaque, grindy thresholds.
- Apply: XP must clearly come from what the player did (decisions, objectives), with the breakdown shown. Avoid hidden multipliers. Rebalance rather than lengthen if growth feels slow.

**4.7 Meta-progression: carry something across careers.**

- Why: Hades-style permanent upgrades give failure value (from memory).
- Example: Rogue-lites carry currency; EA's Legacy-like systems are limited.
- Apply: the heir, famous surname, persistent world, Hall of Fame and cosmetic unlocks are the meta layer. Make the first career's ending feel like a start (heir preview).

**4.8 Soft caps and potential should be visible and honest.**

- Why: hidden caps produce "my training does nothing" frustration (from memory of FM forums, unverified).
- Apply: show "Potential" as a range or a star band and mark attributes near cap, so players redirect effort instead of feeling stuck.

---

## 5. Engagement loops and ethical retention

**5.1 Think in nested loops: core, meta, social.**

- Why: a tight core (match) feeds a meta layer (growth, career) and a social or identity layer (rival, fans, legacy) (from memory, standard framing).
- Example: Hades: run (core), mirror and relationships (meta), story (identity).
- Apply: core = one match (2-3 minutes); meta = training, skills, transfers (a few taps a week); identity = rival and Chronicle. Each loop must reward without needing the next.

**5.2 "One more turn" comes from open loops with near-term payoffs.**

- Why: Civilization-style pull comes from overlapping unfinished goals (from memory). Zeigarnik-style open loops make unfinished goals salient (from memory; replication is mixed, unverified).
- Example: Football Manager's "just one more match" with transfers and objectives pending.
- Apply: end every session screen with a natural next hook: "Next: Derby vs City, you need 1 goal for Silver". This is information, not a nag.

**5.3 Respect session length: design to end well.**

- Why: mobile sessions are short; a clear stopping point reduces regret and builds trust (from memory; Hodent argues for player well-being in ethical engagement) [S16].
- Example: New Star Soccer is built around short play-by-play seasons (from memory, unverified details).
- Apply: a week takes about 3-5 minutes; autosave after every match and week (already required); a "good place to stop" summary after each match.

**5.4 Variable rewards: use for surprise and delight, not for compulsion.**

- Why: variable-ratio schedules drive persistent behaviour (Skinner, from memory) and are the basis of loot boxes, which critics call exploitative. Hodent prefers "exploitative patterns" as the framing and urges avoiding moral panic while taking concerns seriously [S16, S17].
- Example: FUT pack opening is the controversial pattern; Slay the Spire's random relics are variable but come from skill-based play.
- Apply: variation comes from performance and story events (an unexpected scout, a wonder goal) not from payment or loot. No loot boxes, no randomised paid rewards.

**5.5 No FOMO timers, no streak punishment, no manipulative scarcity.**

- Why: Zagal, Björk and Lewis catalogued "dark game design patterns" (grinding, temporal pacing, pay-to-skip and similar) where the creator's interest diverges from the player's; Deterding et al. later argued the 'dark pattern' label is itself contestable [S17, S18].
- Example: daily login streaks that lose progress on a missed day are the common abuse (from memory).
- Apply: cosmetic-only daily/weekly challenges that never expire punitively (a missed challenge simply rotates), no streak-loss mechanic, no energy gates, no paywalls. A "Welcome back" summary replaces catch-up pressure.

**5.6 Social loop without social pressure.**

- Why: relatedness is a core need; competition drives engagement but comparison can harm (from memory).
- Example: Chronicle sharing and seed-based Moments links are opt-in shares.
- Apply: shareable Moments and Chronicle images, an optional seed leaderboard for challenge runs, no forced social features.

**5.7 Be honest about engagement metrics.**

- Why: "fun vs addictive" is a spectrum; the same hooks produce well-being or harm depending on intent and transparency [S16].
- Apply: write a one-page ethics checklist into docs and review each new feature against it.

---

## 6. Narrative from systems

**6.1 Storylets: small, tagged, state-gated story units.**

- Why: Emily Short describes storylets as atomic, robust, recombinable pieces with preconditions on world state and effects after; Failbetter coined quality-based narrative (QBN), and Short contrasts it with salience-based systems that select the most applicable content [S19].
- Example: Fallen London/Sunless Sea; Hades uses a priority-ranked pool of lines gated by state (from memory).
- Apply: the in-progress X3 story cards should be storylets with conditions (age, tier, rivalry state, trust) and effects (flags, relationship changes), and a "salience" picker that chooses at most one or two cards per week.

**6.2 Surface the player's own history back to them (memory).**

- Why: callbacks make the world feel like it was paying attention (from memory). Hades' reactive dialogue references prior runs and boons (from memory, unverified specifics).
- Example: Football Manager press questions that reference past results; Nemesis orcs remember how they beat you.
- Apply: every story line should cite a stored fact ("After your hat-trick against Rovers..."). A fact store for key moments feeds both the news feed and the Chronicle.

**6.3 Rivals as a persistent character that reacts to you.**

- Why: Shadow of Mordor's Nemesis system turns outcomes into personal stories; Monolith's GDC talk focuses on maximising emotions of hating or loving a nemesis [S20].
- Example: Nemesis orcs get promoted by killing you and later comment on it.
- Apply: your rival should gain traits from head-to-head results, comment after awards, and appear in transfer races. Keep the rival's stats visible for comparison, which doubles as a growth benchmark.

**6.4 Emergent stories come from a few systems colliding with legible state.**

- Why: RimWorld's storyteller picks events to fit a desired drama curve (from memory); Crusader Kings generates stories from traits and relationships (from memory).
- Example: RimWorld's Cassandra, Phoebe and Randy storytellers pace events by different curves.
- Apply: a light "director" that watches recent form and morale and picks story cards to produce rise and fall (a slump followed by redemption), rather than random news.

**6.5 Chronicles and recaps turn events into a biography.**

- Why: a summary with chapters, causes and turning points reads as a life, not a log (from memory). Short [S19] distinguishes what the system selects from what the player selects, relevant for what the Chronicle chooses to include.
- Example: Football Manager's "player history" and career summary screens; Dwarf Fortress legends mode (from memory).
- Apply: Chronicle entries are authored from templates with one "why it mattered" clause; group by chapters (Debut, Breakthrough, Peak...); allow image export. Keep generation grounded in logged facts to avoid contradictions.

**6.6 Stakes make story: tie narrative to mechanical consequences.**

- Why: GameSpot's career-modes piece notes the appeal is "all about your player" and stakes like pressure moments, and warns that flavour features can feel tacked on [S21].
- Apply: each story card changes something real (manager trust, a minutes promise, a chain's difficulty or a trait) so players do not skip it.

**6.7 Keep text short; show story through the pitch and cards.**

- Why: the owner's reading complaint. Telegraph through headline (6-10 words), an image/icon, one consequence line.
- Apply: a story card is headline, one line, two buttons. Long text is behind "More".

---

## 7. Sports career modes: praise, critique, failure modes

**7.1 Praised: "it is all about your player", with stakes.**

- Why: GameSpot's career modes piece names player-centric focus and high-pressure moments as the core appeal [S21].
- Example: Road to the Show and NBA 2K MyCareer; EA FC Player Career's rise from a youth player.
- Apply: always put the player's personal objective on top of the team result.

**7.2 Praised: progression tied to on-field performance.**

- Why: Operation Sports on MLB The Show 18: progression through play made the reviewer more invested [S14].
- Apply: XP from decisions and objectives, and a visible link from match to level.

**7.3 Criticised: thin off-pitch systems and opaque progression.**

- Why: NHL Be A Pro feedback: conversations too infrequent, progression too opaque, off-ice immersion "non-existent", career state poorly tracked [S22]. EA FC forums: opaque, shifting percentage requirements and personality gating that some players never meet [S15].
- Apply: do not scatter shallow systems. Build fewer off-pitch systems with real consequences and transparent rules.

**7.4 Criticised: repetition and tacked-on flavour.**

- Why: GameSpot warns that cheap fixes can feel "cheesy" [S21]; Operation Sports criticised beat-for-beat narration [S14]. EA FC users say the mode gets few additions per year [S15].
- Apply: this is where your highlights-only match and story cards address the problem. Keep variety in story and objectives, not in padding.

**7.5 Failure mode: the AI and rating feel unfair.**

- Why: EA FC threads complain about AI and rating algorithms [S15] (forum samples are self-selected and negative).
- Apply: show what drove the rating; keep the rating formula deterministic and documented in BALANCING.md.

**7.6 Failure mode: the mode fights the player's role fantasy.**

- Why: Be A Pro and Player Career complaints include playstyle or archetype gating [S15]. (Specific archetype complaints appear in FC 26 forum threads; treat as anecdotal.)
- Apply: archetypes should bias, not gate. Make sure every archetype has a satisfying growth route and test that none lags.

**7.7 Not verified here: New Star Soccer, Football Superstars, Football Manager postmortems.**

- Status: unverified. No postmortem or review was retrieved this session. Treat any statements about them in this brief as memory-based. Suggested follow-up: read FM developer interviews and New Star Games' devlog.

---

## 8. UX for mobile management games

**8.1 One clear next action.**

- Why: Hick's law and the owner's "unclear what to do next" feedback; a single primary call-to-action reduces decision time (from memory).
- Example: Football Manager Touch and most mobile sims use a single "Continue" button as the primary action.
- Apply: the hub's primary button is always the next meaningful thing (Play match, Spend points, Choose training). The agreed slim hub with next match, at most two "Needs you" items and a growth strip fits this.

**8.2 Progressive disclosure: unlock complexity as it becomes relevant.**

- Why: new players learn faster when exposed to a few concepts at a time (from memory, Nielsen Norman Group) [S23].
- Example: Hades introduces systems gradually; FUT's menus grow with progress.
- Apply: lock or hide agent, lifestyle, media and contracts until a milestone (e.g., first season). Show a "new" dot rather than a menu.

**8.3 Teach inside the first match (FTUE, first 5 minutes).**

- Why: Hodent's _The Gamer's Brain_ applies UX and cognitive principles, notably limiting cognitive load and using signs and feedback (from memory) [S16, S24]. Learning by doing beats text tutorials (from memory).
- Example: Slay the Spire's first run teaches with one card at a time (from memory).
- Apply: a 5-minute target: create player (few steps), instant kick-off, first chain with hints, first goal or key moment, immediate XP and debut level-up, then the first skill choice. The bonus debut skill point from the owner's decisions supports this.

**8.4 Replace menus with cards and inline actions.**

- Why: fewer navigation levels cut taps and reading. Into the Breach's developer comment: sacrifice cool ideas for clarity (reported) [S6].
- Apply: inline action on the card (Accept, Decline, Train now), no separate screens for trivial decisions. Collapse inbox, news and social into one "Feed" with priorities.

**8.5 Hub hierarchy: what is next, what needs me, how am I growing.**

- Why: the owner's three complaints map to three hub blocks.
- Apply: top: next match plus one CTA. Middle: up to two "Needs you" items with deadline-free tone. Bottom: growth strip with deltas. Everything else lives in a "More" tab.

**8.6 Make every screen answer "what changed and what's next".**

- Why: orientation reduces lost players (from memory).
- Apply: post-match summary ends with next step and why it matters; Weekly summary shows the three biggest changes.

**8.7 Accessibility is a design input, not a layer.**

- Why: WCAG motion criteria and screen-reader semantics must be designed with animation and decisions (from memory) [S11].
- Apply: all % and reasons are text in the DOM (not only canvas); key-moment choices are keyboard (1-3) and focusable; reduced-motion path as in 3.6.

---

## Anti-patterns

- Hidden fudging of displayed odds with no disclosure (erodes trust when found; XCOM's designer later wished for a fixed-odds option) [S7].
- Many key moments with no mechanical consequence (inconsequential events; the owner's complaint).
- Always-visible dense stat tables and long text for routine events.
- Opaque or shifting progression thresholds (FC forum complaint) [S15].
- Juice on everything, or shake as the only feedback; reward inflation.
- Streak-loss, daily timers, FOMO events, paid randomised rewards [S17].
- Flavour systems tacked on without consequences (media, social) [S21, S22].
- Archetype or personality gating that locks players out of progress [S15].
- Story text that contradicts game state or repeats the same card.
- Large option lists in a decision step (more than 3) and chains longer than 3 steps.
- Hiding potential and caps so effort feels wasted.

---

## Priority recommendations for Pitch to Glory (synthesis, author's judgment)

1. Cut or merge key moments until each one changes rating, XP, score or a story flag; target 3-5 meaningful chains.
2. Adopt a disclosed pity rule and cap displayed odds; keep true odds equal to shown odds.
3. Build a three-tier reward feel system (routine, notable, milestone) with a full reduced-motion equivalent.
4. Make growth visible: post-match before/after, weekly deltas, ghost "since debut", endowed-progress bars to next tier or skill.
5. Make story cards storylets with conditions, effects and a fact store; add rival callbacks; Chronicle grouped into chapters.
6. Use progressive disclosure: unlock agent, lifestyle and media after the first season.
7. Hub = next match + two needs + growth strip, with one primary CTA.
8. Write an ethics checklist: no streaks, FOMO, paid randomness; cosmetic-only challenges.

---

## Sources

Verified through web search results this session (title and listing seen; full text not read):

- S1 Hunicke, LeBlanc, Zubek, "MDA: A Formal Approach to Game Design and Game Research" (2004). https://users.cs.northwestern.edu/~hunicke/MDA.pdf (URL unverified; work is well known)
- S2 Ryan, Rigby, Przybylski, "The Motivational Pull of Video Games" (2006), Motivation and Emotion. https://www.doi.org/10.1007/S11031-006-9051-8
- S3 Przybylski, Rigby, Ryan, "A Motivational Model of Video Game Engagement" (2010), Review of General Psychology. https://repository.essex.ac.uk/7228/ ; PENS page: https://selfdeterminationtheory.org/player-experience-of-needs-satisfaction-pens/
- S4 Csikszentmihalyi, _Flow: The Psychology of Optimal Experience_ (1990). Book; no URL checked.
- S5 Sid Meier, "Interesting Decisions" (GDC 2012 talk, GDC Vault). https://www.gdcvault.com/play/1015756/Interesting (URL unverified)
- S6 Into the Breach design postmortem (GDC 2019, Davis/Ma): https://www.gdcvault.com/play/1026333/contactUs ; interview on cut content: https://kotaku.com/the-creators-of-into-the-breach-came-very-close-to-givi-1833498295 ; UI clarity: https://gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-
- S7 Game Developer, "Jake Solomon explains the careful use of randomness in XCOM 2": https://www.gamedeveloper.com/design/jake-solomon-explains-the-careful-use-of-randomness-in-i-xcom-2-i- ; Softpedia on fixed hit chance regret: https://games.softpedia.com/blog/Lead-XCOM-Designer-Regrets-Fixed-Hit-Chance-Results-319573.shtml ; PC Gamer on Dispatch: https://www.pcgamer.com/games/strategy/just-like-xcom-superhero-comedy-dispatch-cheats-random-percentages-of-success-in-the-players-favor-anything-that-had-over-a-76-percent-success-chance-would-automatically-succeed
- S8 Jonasson and Purho, "Juice It or Lose It", GDC Europe 2012: https://gdcvault.com/play/1016487/Juice-It-or-Lose ; counterpoint "Don't Juice It or Lose It" (Kelly, 2014): https://gdcvault.com/play/1020861/Don-t-Juice-It-or
- S9 Nijman (Vlambeer), "The Art of Screenshake" and coverage: https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games
- S10 Steve Swink, _Game Feel_ (2008). Book; no URL checked.
- S11 W3C WCAG 2.1 SC 2.3.3 Animation from Interactions: https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions.html (URL unverified)
- S12 Nielsen, "Response Times: The 3 Important Limits": https://www.nngroup.com/articles/response-times-3-important-limits/ (URL unverified)
- S13 Nunes and Dreze, "The Endowed Progress Effect", J. Consumer Research (2006): https://msbfile03.usc.edu/digitalmeasures/jnunes/intellcont/Endowed Progress Effect-1.pdf ; summary: https://www.coglode.com/nuggets/endowed-progress-effect ; game application: https://www.psychologyofgames.com/2010/11/endowed-progress-effect-and-game-quests/ ; Kivetz, Urminsky, Zheng (2006) goal-gradient: unverified details.
- S14 Operation Sports, MLB The Show 18 Road to the Show impressions: https://operationsports.com/mlb-the-show-18-road-to-the-show-impressions
- S15 EA forums, FC Player Career feedback threads: https://forums.ea.com/discussions/fc-26-feedback-en/fix-player-career-mode/12713453 ; https://forums.ea.com/discussions/fc-27-career-mode-en/ea-fc-27-career-mode-review-%E2%80%94-frustrating-career-mode/13770135 (self-selected, negative sample)
- S16 Hodent, _The Gamer's Brain_ (2017); GamesBeat, "Fun or addictive?": https://gamesbeat.com/fun-or-addictive-addressing-warranted-concerns-while-avoiding-moral-panics-around-video-games-celia-hodent/
- S17 Zagal, Björk, Lewis, "Dark Patterns in the Design of Games" (FDG 2013): https://research.chalmers.se/en/publication/177148 ; summary: https://www.deceptive.design/articles/dark-patterns-in-the-design-of-games
- S18 Deterding, Stenros, Montola, "Against 'Dark Game Design Patterns'" (DiGRA 2020): https://eprints.whiterose.ac.uk/156460/1/DiGRA_2020_paper_189.pdf ; Game Developer on ethics: https://www.gamedeveloper.com:443/business/ethics-in-the-videogame-industry-a-mythbusting-and-scientific-approach
- S19 Emily Short, "Beyond Branching: Quality-Based and Salience-Based Narrative Structures" (2016): https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/ ; "Storylets: You Want Them": https://emshort.blog/tag/quality-based-narrative/ ; Kreminski, "Sketching a Map of the Storylets Design Space": https://mkremins.github.io/publications/Storylets_SketchingAMap.pdf
- S20 Chris Hoge, "Helping Players Hate (or Love) Their Nemesis" (GDC 2018): https://www.gdcvault.com/play/1025150/contactUs ; summary https://80.lv/articles/gdc-helping-players-hate-or-love-their-nemesis/?amp=1 ; Game Developer on Shadow of War Nemesis: https://gamedeveloper.com/design/video-how-the-nemesis-system-in-i-shadow-of-war-i-was-designed
- S21 GameSpot, "The Present and Future of Career Modes": https://gamespot.com/articles/the-present-and-future-of-career-modes/1100-6233941/
- S22 EA forums, NHL 26 Be A Pro feedback: https://forums.ea.com/discussions/nhl-26-general-discussion-en/nhl-26-be-a-pro-feedback-great-game-frustratingly-underdeveloped-career-mode/13663905
- S23 Nielsen Norman Group, "Progressive Disclosure": https://www.nngroup.com/articles/progressive-disclosure/ (URL unverified)
- S24 Hodent, GDC UX talks (UX in games): GDC Vault search needed; unverified URL.

Additional works referenced from memory only (not verified, no URL given): Iyengar and Lepper 2000 (choice overload); Kahneman and Tversky 1979 (prospect theory); Skinner (variable ratio schedules); Kivetz et al. 2006; Hick's law; RimWorld storyteller design commentary (Tynan Sylvester, _Designing Games_); Kasavin on Hades narrative (GDC 2021 talks, not retrieved this session).

Gaps and caveats. Reddit threads were not reachable via search; the career-mode critique rests on EA forum threads, reviews and a GameSpot feature, which skew negative. Football Manager, New Star Soccer, Football Superstars and NBA 2K MyCareer claims are largely unverified. Only about 11 searches were run, below the 40-60 budget, so the source list contains fewer than 25 independently verified URLs; unverified ones are flagged. Specific tuning numbers (hitstop ms, pause durations) are suggestions, not sourced.

---

---

# ADDENDUM (deepening pass): supersedes the "Gaps and caveats" paragraph above

Method for this pass: about 28 additional searches and page reads. Pages actually read in full or in part are marked [READ]; items seen only as search snippets are marked [SNIPPET]; items blocked or not reachable are marked [BLOCKED] or [UNVERIFIED]. Reddit could not be searched through the tool (no Reddit results returned), and EA forum, GameSpot and Push Square pages returned 403 on direct fetch, so career-mode themes rest on search-result summaries of those pages plus reviews. Treat community themes as self-selected and negative-skewed.

## A. Area 7 (sports career modes): recurring themes with sources

Per principle format: statement / why / example / apply.

**A1. Progression must be earned in the mode you are playing, not gated behind another economy.**

- Why: NBA 2K MyCareer reviews across years describe levelling tied to Virtual Currency: "to level up your MyCareer player, even in single-player, you must use VC" (Game Informer on 2K27), "obviously designed to be boring to level up so buying VC becomes a more enticing option" (GamingTrend on 2K19), "VC is a necessity to make any sort of quick progress" (Shacknews on 2K21) [S25, S26, S27 snippets]. MLB The Show 21 drew player complaints that Road to the Show progress was "extremely slow" unless tied to Diamond Dynasty; the developer replied that players can progress by playing Road to the Show alone [S28 snippet; Push Square page itself 403].
- Example: contrast Operation Sports on MLB The Show 18: with microtransactions removed from RTTS, progression tied to on-field play made the reviewer "more invested in my actual on-field performance" [S14 snippet].
- Apply: Pitch to Glory's XP and attribute growth come only from match play, training and story. Write this as a design rule in BALANCING.md; never add a premium currency to growth.

**A2. A career mode lives or dies on off-pitch depth that has consequences.**

- Why: EA forum themes on Player Career (FC 25/26/27): thin transfers/scouting/finances not working "as one system", opaque shifting percentage requirements called "fake progression", slow growth for some archetypes, and a mode that "gets a few additions each year" [S15, S29 snippets]. NHL Be A Pro feedback: conversations too infrequent, progression opaque, career state (rookie vs veteran) not tracked, "off-ice immersion non-existent" while NBA 2K MyCareer has press interviews and teammate interactions [S22 snippet]. MLB The Show 22 reviewers: "same dreary talking-head podcasts from last year stood in for real storytelling", mode "relegated to the backburner" [S30 snippet].
- Example: positive counterweight in NBA 2K19-era reviews: "beneath the layers of VC and the slow grind is a very good basketball game" (Sixth Axis, 2K25) shows the on-court core carries the mode when off-court monetisation is the complaint [S27 snippet].
- Apply: this matches the owner's wish for a "career story". Prefer few off-pitch systems that change real numbers (trust, minutes, offers, chain difficulty) and tracked career state ("Year 2 pro, 34 apps") over many shallow screens.

**A3. Short, puzzle-like matches plus RPG growth is a proven, addictive mobile formula.**

- Why: Simon Read (New Star Soccer) calls the mobile game a "boiled-down version of all the best bits", football as "fun mini-games" that feel like a puzzle (find the right pass or shot), requiring no football knowledge; appeal is "the progression of your character and your relationships"; only about half the game is football [S31 READ]. Reviews credit "quick matches" plus "the RPG aspect of carving out the individual career of your player" and a "good balance between user skill and an accurate reflection of your avatar's abilities" [S32 snippet].
- Example: New Star Soccer's tabloid insults ("style moron") for neglected lifestyle choices give the career a voice [S32 snippet].
- Apply: validates the highlights-reel plus decision chain concept and the lifestyle and media layers. Keep matches skill-meets-stats (player choice plus attributes), which is exactly the balance reviewers praised.

**A4. Mobile football management: pay-to-win and timers are the dominant complaint.**

- Why: Top Eleven user and store reviews (Metacritic user, App Store, TapTap) repeat "pay to win", timer gates unless tokens are spent, slow in-year improvement and resets that feel demoralising; Soccer Manager 2025 summaries cite bugs, AI and pay-to-win (one aggregator, weak evidence) [S33, S34 snippets]. Football Superstars: no player complaints retrievable (unverified).
- Example: PocketGamer's review of Top Eleven is gentler: "you can probably pay your way to success" but a team "can be more than the sum of its parts" [S33 snippet].
- Apply: confirms the no-pay-to-win, no-timer constraint is also a quality differentiator, not just ethics. Advertise it.

**A5. Football Manager: depth and emergent stories are loved; interface and stability sink goodwill.**

- Why: FM24 reviews were broadly positive (PC Gamer 83; Steam "Very Positive") though some critics called it "more of the same"; FM26 became one of Steam's worst-reviewed games over bugs, poor UI and missing features [S35 snippet; S36 READ headline only]. Sports Interactive notes fans publish books and blogs of their own careers, evidence of save-level story value [S37 snippet].
- Example: FM's player-made career blogs are the strongest proof that a database sim can feel like a biography.
- Apply: a legible UI and stable save beat feature count; and give players the raw material for stories (Chronicle export), which FM fans create by hand.

**A6. Repetition and stagnation across annual releases is the standing critique of Road to the Show.**

- Why: reviews of MLB The Show 21 to 23: "barebones", "awfully repetitive", "unchanged from last year outside of a few tweaks"; MLB The Show 25 got better notices where the developer invested more time in RTTS [S30 snippet].
- Apply: variety must come from content pools (storylets, objectives, opponents) that are tuned with coverage metrics, as Emily Short advises (see C1).

Not found: Reddit threads, Metacritic user text for FC Player Career, FM Steam reviews on player careers. These remain unverified; recommend the owner's team skim r/FIFACareers, r/EASportsFC and r/footballmanagergames manually.

## B. Areas 3 and 4 (juice and progression): primary sources and added principles

**B1. Primary sources for juice and game feel.**

- "Juice It or Lose It", Jonasson and Purho, GDC Europe 2012 Independent Games Summit: the speakers take a plain game and push its feel to an extreme using visual effects, audience reactions and release of the source code [S8 READ on GDC Vault page].
- "The Art of Screenshake", Jan Willem Nijman (Vlambeer): begins with a dull side-scroller and improves it through 30 small tweaks; examples reported are shaking the screen opposite to gunfire and giving enemies a 33% chance to explode harmlessly on death [S9 READ]. The principle: many small changes compound.
- Swink, _Game Feel_ (2008/2009): defined as real-time control of virtual objects in a simulated space, "with interactions emphasised by polish"; six components input, response, context, polish, metaphor, rules (Wikipedia lists "aesthetic" in place of polish); an academic paper argues the definition is narrow and that Doug Wilson distinguishes "Game Feel" (control) from "game feel" (any feeling communicated) [S10, S38 snippets].
- Implication for a non-real-time game: Swink's framework is about control, so Pitch to Glory should treat "input" as the decision tap and "response" as the clip and result, and treat polish as the sound, pause and count-up around that tap.

**B2. Reward reveals: choreograph anticipation (Hearthstone, Peggle).**

- Why: Hearthstone's art director Ben Thompson says each pack has its own storyboarded opening animation; the aim was "ripping that foil pack and feeling it give, that moment of excitement that anything's possible"; GDC 2015 notes say the team replicated the physical pack experience [S39 snippet, S40 snippet]. PC Gamer reports the animation is engineered to trigger anticipation and make cards feel valuable, which is also the mechanism critics call manipulative when paired with paid randomness [S40 snippet].
- Example: Peggle's Extreme Fever began as a joke placeholder message with "Ode to Joy" and was kept because players loved the over-the-top finale; a PopCap producer cited it as the "emotional lens" of juiciness [S41 snippet].
- Apply: use the choreography (anticipation, reveal, celebration) for earned rewards only (tier-up, goal of the season), never for paid or randomised unlocks. One bold over-the-top moment per match (a goal, a hat-trick) is enough.

**B3. Celebration design at scale is data-driven and pruned.**

- Why: King's GDC sessions focus on level design and data-driven tuning rather than celebration effects; no source on "Sweet/Delicious" messaging was found (unverified). King prunes weak levels using data [S42 snippet].
- Apply: instrument juice too. Track skip rate of the post-match count-up; if most players skip, shorten it.

**B4. Level curve design: fast early, then flatter.**

- Why: a Game Developer community blog ("Quantitative design: how to define XP thresholds") argues pure linear curves are too slow early or too fast later and moves to exponential; others note exponentials escalate to extreme late values, and gamedev.net threads describe "fast early, roughly linear in the middle, crawl late"; some designers start from desired time-per-level and derive the curve [S43 snippet, S44 snippet]. (Community blogs, not editorial; weak authority.)
- Example: the project's own X2 curve (30/200/320/420/480) follows this shape.
- Apply: define the curve by target match counts per level (e.g. level 1 after match one, level 3 within a first week) and test it in the engine, as the design intent is session-time pacing, not a formula.

**B5. Endowed progress: verified numbers.**

- Why: Nunes and Dreze car wash: both groups needed 8 purchases; the 10-stamp card with 2 free stamps was redeemed by 34% vs 19% for the blank 8-stamp card, and endowed customers returned sooner; a follow-up found the free stamps' value did not matter, so it is not loss aversion [S13 READ via Psychology of Games]. The same article proposes game applications (Fallout New Vegas "2 out of 12", pre-filled quest counters), noted as untested.
- Apply: as in 4.2: pre-credit first goals ("Debut played: 1/3").

**B6. Goal gradient: verified citation.**

- Why: Kivetz, Urminsky and Zheng, "The Goal-Gradient Hypothesis Resurrected: Purchase Acceleration, Illusionary Goal Progress, and Customer Retention", Journal of Marketing Research 43 (Feb 2006), pp. 39-58: customers in a coffee-shop rewards program purchased faster as they neared a free coffee, and a head start created an illusionary sense of progress [S45 snippet; PDF at Columbia Business School listed].
- Apply: show distance-to-next-tier on the hub; consider small "last stretch" visual emphasis near the tier boundary. Caution: acceleration near a goal can also push compulsive play, so avoid timers.

## C. Area 6 (narrative): added primary sources and principles

**C1. Storylets: Emily Short's practical advice.** [S19 READ]

- Why: a storylet is a short unit of content presenting a choice; QBN means storylets unlocked by "qualities" (numerical variables that rise and fall). Short's advice: storylets can be dropped in with limited side effects; large pools overwhelm players so rank or emphasise important ones; players chain storylets into unplanned side-quests; salience-based narrative lets the system pick "most applicable" content using condition tags with random tie-breaks; start with broad defaults then add specific content; low-consequence content like dialogue is safest to expand; sequencing can trigger a bad beat at the wrong time, so score by dramatic-arc variables; tune with a few constants ("a little, medium, a lot") and run many random playthroughs to find unused or overused content.
- Example: Failbetter's StoryNexus.
- Apply: X3 story cards = salience-picked storylets (system picks one or two a week) with qualities (confidence, trust, rivalry, tier). Add a simulation test that plays 1,000 careers and reports unused or overused cards and bad-beat sequencing.

**C2. RimWorld's storyteller: an event director with tension curves.** [S46 READ]

- Why: three pillars: a fixed starting framework, semi-autonomous characters, and an event system; storytellers (Cassandra, Phoebe, Randy) control event frequency and thus tension; one event can chain into others; failure is central to engagement; minimal visuals invite apophenia; off-screen actions create suspense. Sylvester's GDC 2017 talk frames RimWorld as a story generator [S47 snippet].
- Apply: treat the weekly story picker as a director with an arc (build-up, setback, comeback) rather than flat randomness; allow negative stories (injury, benching, rival wins) because stakes require them. Keep character presentation light and let players fill in meaning.

**C3. Crusader Kings II: stories from traits plus events, not scripts.** [S48 READ headline only]

- Why: Fahraeus's GDC 2014 talk "Emergent Stories in Crusader Kings II" explains that CK2 "tries to mimic real life... producing stories with neither plot nor script"; traits (including the Seven Deadly Sins and Virtues) change via events; he later said in hindsight he should have developed the emergent narrative further [S48, S49 snippets]. Detail of the talk itself not read (unverified).
- Apply: give the player and rival a few persistent traits that story cards read and modify ("Hot-headed", "Big-game player"). Traits make events specific and memorable.

**C4. Shadow of Mordor Nemesis: relationships that remember.**

- Why: Chris Hoge's GDC 2018 talk "Helping Players Hate (or Love) Their Nemesis" covers philosophies for maximising players' positive and negative emotions; Michael de Plater's postmortem says the system was designed over about three years and once had more layers [S20 snippet, S50 snippet]. The 80.lv page did not list principles (not read in detail).
- Apply: as 6.3. Keep the rival model small (3-4 persistent traits and a head-to-head record) because even the original system had to be simplified.

**C5. Hades: reactivity through condition-tagged content.**

- Why: Kasavin says dialogue varies with relationship state (three variations of a follow-up event depending on the relationship) and is "extremely reactive" even where not visible to the player; the team lacked visualisation of event connections, which made management hard as content grew [S51 snippet]. No formal priority-system description found (unverified).
- Apply: build a tool or debug page that visualises which story cards are eligible and why, from the start.

**C6. Football Manager's own stories: players write them down.**

- Why: Jacobson's interviews note fans publishing books and blogs of their careers [S37 snippet]. FM's dynamics feature (2018) adds personality-driven dressing-room situations [S52 snippet].
- Apply: provide Chronicle as the built-in version of that blog.

## D. Area 8 (mobile UX and FTUE): added sources

**D1. Teach by doing; delay advanced features; give a goal finishable in one session.**

- Why: PocketGamer.biz and GDC 2016 (deltaDNA and Thumbspire) material: on average less than 40% of free-to-play players return after one session; a soft-launch case raised D1 retention from 15% to 25% by simplifying menu navigation, clearer tutorial visuals and shortening the path between chapters; long chains of instructional pop-ups overwhelm; avoid forced logins and rating prompts early; avoid timed offers on day one [S53 snippet, S54 snippet]. Roblox's onboarding guide frames FTUE success by day-1 retention and onboarding-goal completion with a funnel per step [S55 snippet]. None of the sources were sports-management specific (so the transfer is by analogy; unverified for the genre).
- Example: the project's wizard overlap with world build (quick-start world builds while wizard runs) matches "shorten the path to play".
- Apply: instrument an FTUE funnel (wizard step, first kickoff, first chain, first level-up, first skill pick) with local analytics only, and review drop-offs in playtests. Put no ads or rating prompts in the first session.

**D2. Reduce navigation depth with fewer, clearer paths.**

- Why: King's later GDC talk on Candy Crush Soda redesigned "communication and navigation" after a decade of "feature sprawl, UX debt, and scattered entry points" [S56 snippet].
- Apply: avoid adding entry points for each new system; route everything through hub cards and one "More" area.

## E. Updated caveats

- Verified by reading the page: S8 (GDC Vault), S13/psychologyofgames, S9 (Game Developer on Vlambeer), S7 (Game Developer on XCOM 2 randomness, including the quotes "that 85 percent isn't actually 85 percent", "the game starts to feel punitive", "Random is never the way people expect it to be"), S19 (Short), S46 (RimWorld/Dwarf Fortress article), S31 (New Star Soccer interview).
- Search-snippet only: the review and forum themes (EA, NBA 2K, MLB, Top Eleven), Hearthstone pack design, Peggle, level curves.
- Blocked or unreachable: EA forums (403), GameSpot (403), Push Square (403), most GDC Vault talk bodies (members only), Reddit.
- Not verified: any claim about FM design talks (none found at GDC), Candy Crush celebration design, Football Superstars critique, and the content of Kasavin's and Hoge's talks beyond their descriptions.

## F. Additional sources (numbered continue from above; [READ]/[SNIPPET]/[BLOCKED])

- S25 Game Informer, NBA 2K27 review "Double Edge": https://gameinformer.com/review/nba-2k27/double-edge [SNIPPET]
- S26 GamingTrend, NBA 2K19 review: https://gamingtrend.com/feature/reviews/sign-of-the-times-nba-2k19-review [SNIPPET]
- S27 Shacknews NBA 2K21 review https://shacknews.com/article/120311/nba-2k21-review-a-flagrant-foul ; Kotaku NBA 2K19 MyCareer review https://kotaku.com/nba-2k19-mycareer-the-kotaku-review-1829382979 ; Sixth Axis 2K25 https://www.thesixthaxis.com/?p=453015 [SNIPPETS]
- S28 Push Square, MLB The Show 21 dev responds to RTTS criticism: https://www.pushsquare.com/news/2021/04/mlb_the_show_21_dev_responds_to_road_to_the_show_criticism [SNIPPET; page 403]
- S29 EA forums, FC 27 career mode review thread: https://forums.ea.com/discussions/fc-27-career-mode-en/ea-fc-27-career-mode-review-%E2%80%94-frustrating-career-mode/13770135 ; FC 26 player career feedback: https://forums.ea.com/discussions/fc-26-feedback-en/player-career-mode-feedback/13660381 [SNIPPETS; 403 on fetch]
- S30 PlayStation LifeStyle, MLB The Show 22 review: https://www.playstationlifestyle.net/2022/04/19/mlb-the-show-22-review-ps5-worth-playing/ ; Wccftech MLB The Show 23: https://wccftech.com/review/mlb-the-show-23/ ; Gaming Trend MLB The Show 25: https://gamingtrend.com/reviews/mlb-the-show-25-review-theres-no-better-nickname-than-cool-papa/ [SNIPPETS]
- S31 PocketGamer, Simon Read interview: https://www.pocketgamer.com/new-star-soccer/new-star-soccer-creator-simon-read-on-how-his-smartphone-sim-transcends-the-trad [READ]
- S32 PocketGamer New Star Soccer review https://www.pocketgamer.com/new-star-soccer/review/ ; 148Apps https://www.148apps.com/reviews/star-soccer-review [SNIPPETS]
- S33 PocketGamer Top Eleven review https://www.pocketgamer.com/top-eleven/review/ ; Metacritic user reviews https://www.metacritic.com/game/ios/top-eleven-2015---be-a-soccer-manager [SNIPPETS]
- S34 Pocketgamer.biz, monetisation of Top Eleven: https://www.pocketgamer.biz/the-iap-inspector/62768/a-new-season-the-monetisation-of-top-eleven/ [SNIPPET]
- S35 PC Gamer Football Manager 2024 review: https://pcgamer.com/football-manager-2024-review [SNIPPET]
- S36 GamesRadar, FM26 Steam reception: https://www.gamesradar.com/games/sports/after-a-2-year-wait-football-manager-26-becomes-the-7th-worst-rated-steam-game-ever-as-the-bug-laden-sequel-is-slammed-for-poor-ui-missing-features-and-more-this-is-the-worst-iteration-ever [headline only]
- S37 GamesRadar, Miles Jacobson FM2020 interview: https://gamesradar.com/football-manager-2020-miles-jacobson-interview [SNIPPET]
- S38 Game Developer / Gamasutra "Game Feel: The Secret Ingredient": https://www.gamedeveloper.com/game-platforms/feature-game-feel---the-secret-ingredient- ; arXiv 2011.09201: https://arxiv.org/pdf/2011.09201 ; Elsevier book listing https://shop.elsevier.com/books/game-feel/swink/9780123743282 [SNIPPETS]
- S39 TouchArcade, Hearthstone pack animations (Ben Thompson): https://toucharcade.com/2017/04/04/designing-hearthstone-card-packs-animations-iterations-ungoro-and-more-with-art-director-ben-thompson [SNIPPET]
- S40 PC Gamer, "Behind the addictive psychology and seductive art of loot boxes": https://pcgamer.com/behind-the-addictive-psychology-and-seductive-art-of-loot-boxes [SNIPPET]
- S41 PC Gamer, "The Making of Peggle": https://pcgamer.com/the-making-of-peggle ; Game Developer "Juicy: a useful game design term": https://gamedeveloper.com/design/juicy-a-useful-game-design-term- [SNIPPETS]
- S42 Mobilegamer.biz, how King defines a good Candy Crush level: https://mobilegamer.biz/how-king-defines-a-good-candy-crush-saga-level-and-why-it-constantly-prunes-the-bad-ones/ [SNIPPET]
- S43 Game Developer, "Quantitative design: how to define XP thresholds": https://www.gamedeveloper.com/design/quantitative-design---how-to-define-xp-thresholds- [SNIPPET]
- S44 Game Developer, "Creating a casual game progression curve": https://gamedeveloper.com/design/creating-a-casual-game-progression-curve [SNIPPET]
- S45 Kivetz, Urminsky, Zheng 2006 (PDF): https://business.columbia.edu/sites/default/files-efs/pubfiles/1200/goalgradient.pdf ; summary https://business.columbia.edu/insights/chazen-global-insights/goal-gradient-hypothesis-resurrected-purchase-acceleration [SNIPPET]
- S46 Game Developer, "RimWorld, Dwarf Fortress and procedurally generated storytelling": https://www.gamedeveloper.com/design/rimworld-dwarf-fortress-and-procedurally-generated-story-telling [READ]
- S47 Sylvester GDC talk coverage: https://gamedeveloper.com/design/video-how-i-rimworld-i-found-success-through-ridiculous-contrarian-design [SNIPPET]
- S48 Fahraeus, "Emergent Stories in Crusader Kings II", GDC 2014: https://gdcvault.com/play/1020175/Emergent-Stories-in-Crusader-Kings ; coverage https://www.gamedeveloper.com/design/video-designing-i-crusader-kings-ii-i-to-generate-strange-emergent-stories [READ headline]
- S49 Game Developer, "The Surprising Design of Crusader Kings II": https://www.gamedeveloper.com/design/the-surprising-design-of-i-crusader-kings-ii-i- [SNIPPET]
- S50 Game Developer, how the Nemesis system in Shadow of War was designed: https://gamedeveloper.com/design/video-how-the-nemesis-system-in-i-shadow-of-war-i-was-designed ; Game Informer: https://www.gameinformer.com/b/news/archive/2015/01/20/shadow-of-mordor-s-nemesis-system-was-once-a-bit-more-complicated.aspx [SNIPPETS]
- S51 Hades writer on script philosophy, GameSpot: https://gamespot.com/articles/hades-writer-explains-script-philosophy-after-player-discovers-incredible-detail/1100-6482650/ ; GDC 2021 "Breathing Life into Greek Myth: The Dialogue of Hades": https://www.gdcvault.com/play/1026975/contactUs [SNIPPETS]
- S52 Game Informer, "Inside the dynamics of Football Manager 2018": https://gameinformer.com/b/features/archive/2017/11/06/the-sports-desk-inside-the-dynamics-of-football-manager-2018 [SNIPPET]
- S53 PocketGamer.biz, FTUE pieces: https://www.pocketgamer.biz/first-impressions-count-creating-the-ultimate-first-time-user-experience ; https://www.pocketgamer.biz/pgc-digital-how-to-enhance-the-first-time-user-experience [SNIPPETS; redirect not followed]
- S54 deltaDNA and Thumbspire, GDC 2016 soft-launch strategies: https://www.slideshare.net/slideshow/gdc-top-soft-launch-strategies-for-awesome-metrics/72910231 [SNIPPET]
- S55 Roblox Creator Docs, onboarding: https://create.roblox.com/docs/production/game-design/onboarding [SNIPPET]
- S56 GDC Schedule, "The Invisible Layer: Redesigning Communication and Navigation in Candy Crush Soda Saga": https://schedule.gdconf.com/session/the-invisible-layer-redesigning-communication-and-navigation-in-candy-crush-soda-saga/915587 [SNIPPET]

Source total after this pass: 56 numbered items (S1-S56) plus a few unnumbered. Of these, about 9 were page-read, about 30 are search-snippet verified (title and URL returned by search), and the rest (S1, S4, S5, S10 book, S11, S12, S23, S24) remain URL-unverified from the first pass.
