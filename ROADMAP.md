# Festival Survivor — Build Roadmap

Phased rebuild. **Each phase ends with something playable.** We do not move to
the next phase until the current one is fun on its own.

---

## Phase 0 — Teardown ✅

- Archive `src/App.tsx` → `src/App.legacy.tsx`
- Strip CRA boilerplate out of `src/`
- Write `GDD.md` and `ROADMAP.md`

---

## Phase 1 — Event Cards + Core Stat Loop ✅

**Goal: the game is playable with zero graphics.** If the event cards aren't
fun as plain text on a dark background, no amount of pixel art will save them.

- [x] `game/types.ts` — Stats, Phase, RunState, Item
- [x] `game/balance.ts` — every tunable number in one place
- [x] `game/engine.ts` — pure reducer, tick-based stat drain, death checks
- [x] `game/events/` — card schema, weighted deck with requirement filtering
      and recency suppression
- [x] 35 cards across Lot / Entry / Set One / Set Two / Encore
- [x] `ui/` — stat bars, event card, phase banner, run summary
- [x] Phase progression on a real clock, permadeath, run-over screen

**Balance:** headless simulation of 400 runs per strategy. Careful play
survives ~23%, reckless ~3%.

---

## Phase 2 — Set Break: The Crossing ✅

**Goal: the Oregon Trail moment.** This is the single highest-value mechanic in
the game and it gets its own phase because it deserves the attention.

- [x] Break-type roll: long / short / fake / cross-festival sprint
- [x] Live countdown timer with its own urgent UI treatment
- [x] Errand menu — each errand costs real seconds off the clock
- [x] Interruption events that eat extra time mid-errand
- [x] Sprint variant: distance bar, Energy burn, "your legs gave out"
- [x] The punish: caught mid-errand at zero, banked time → Vibe
- [x] Fake break reveal — the timer lies, the resolution is mean about it

**The rule that makes it work:** an in-progress set break is never paused, not
even while an interruption is on screen. Event cards freeze the world; set
break does not.

**Balance:** greedy play is caught mid-errand 86–99% of the time. Paced
sprinting arrives 82%; reckless sprinting fails 67%.

---

## Phase 3 — Canvas World + Movement ✅

**Goal: the gaps between cards become gameplay.**

Originally this phase was renderer-only, with movement deferred to Phase 4.
That split was wrong. A static world would have made the dead air prettier
without making it playable, and the dead air was the actual complaint. The two
halves only pay off together, so they shipped together.

- [x] 16×16 tile renderer, nearest-neighbour upscale, rAF loop
- [x] Procedural tile atlas — no image assets, every tile drawn in code
- [x] Maps authored as string art, validated at load
- [x] Player sprite with 4-direction 2-frame walk cycle
- [x] Grid movement with collision, tap-to-step and held-key repeat
- [x] Five interactable object types on per-object cooldowns
- [x] Day/night tint per phase, eased off the stage so it stays the brightest
      thing on screen
- [x] Animated lighting truss, crowd bob, hash-jittered crowd figures
- [x] Event cards render as DOM over the canvas — the world stays visible
- [x] NPC sprites for Kyle, Henderson, Zara, Deb and The Guy (landed in Phase 4)

**The mechanic that makes it a game:** zones. The rail pays Vibe and charges
Sanity; the open edges do the reverse. Neither is a safe place to park, so
"where do I stand" is a live decision for the whole set.

---

## Phase 4 — The Bladder, NPCs, Pause ✅

- [x] Pause (P / Esc), covering the viewport and holding the set break too
- [x] Bladder meter — fills passively, faster when you drink, empties only at a
      porta. Relief scales with how badly you needed it; 100 causes an accident
      once per run
- [x] Four bladder-gated event cards behind a `bladderAbove` requirement
- [x] Five wandering NPCs with their own conversation decks: Kyle, Officer
      Henderson, Zara, Deb, The Guy
- [x] Kyle walks toward the player, because being found by Kyle is the joke
- [x] `npm run sim` — headless balance simulator, committed this time

**Why the bladder matters more than it sounds:** hydration used to be free and
unlimited, so drinking wasn't a decision. Now water fills a meter that bleeds
Sanity and Vibe until you walk away from the show to deal with it.

**Balance:** careful play survives 41%, deaths split evenly between Vibe and
energy, every degenerate strategy at 0%. The simulator does not talk to NPCs,
so that figure is a floor — exploring should beat it.

---

## Phase 5 — Spatial Consequences

**Goal: the map and the systems stop being separate.**

- [ ] Location-triggered events (walking to the water station *is* the errand)
- [ ] Set break errands become physical routes across the map
- [ ] Security patrol vision cones at Entry
- [ ] Cards that reference where you're standing when they fire
- [ ] Crowd that physically thickens toward the rail as the set builds
- [ ] NPC memory that persists across a run (Zara's prices, Kyle's debt)
- [ ] "Hustle on lot" — an active thing to do during the Lot phase
- [ ] Campsite variety: rival crew's campsite, strangers' campsite, random
      encounters (not every campsite is your homies')

---

## Phase 6 — Audio ✅

- [x] Web Audio API layer — no files, synthesized
- [x] Crowd noise bed that swells by phase
- [x] UI blips, stat-critical warning tone
- [x] Mute toggle
- [x] A stinger for set break starting. It should raise your heart rate.
- [ ] Muffled band audio that gets louder as you approach the stage

---

## Phase 7 — Meta Progression ✅

- [x] `localStorage` run history — last 20 runs, cause of death, score
- [x] Save/continue — auto-saves every 5s, resume on reload
- [ ] Unlock system: characters, cards, venues
- [ ] Run summary screen with a shareable one-line epitaph
- [ ] Stats page (most common cause of death is the headline number)

---

## Phase 8 — Content & Polish

- [ ] Expand to 100+ event cards
- [ ] Multiple venues with distinct decks, heat, and break behaviour
- [ ] Character perks that actually change strategy
- [ ] Balance pass against real playtest data
- [x] Mobile touch controls
- [x] Error boundary
- [x] Deployment readiness (Netlify _redirects, manifest, viewport meta)

---

## Working Rules

1. **Commit after each major piece.** Small, described, reversible.
2. **Content is data.** Adding an event card must never require touching logic.
3. **Balance lives in `balance.ts`.** Tuning must not mean editing the engine.
4. **The engine stays pure.** No React inside `game/` — it stays testable.
5. **Fun before features.** If a phase isn't fun, fix it before adding the next.
