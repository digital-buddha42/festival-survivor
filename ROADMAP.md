# Festival Survivor — Build Roadmap

Phased rebuild. **Each phase ends with something playable.** We do not move to
the next phase until the current one is fun on its own.

---

## Phase 0 — Teardown ✅

- Archive `src/App.tsx` → `src/App.legacy.tsx`
- Strip CRA boilerplate out of `src/`
- Write `GDD.md` and `ROADMAP.md`

---

## Phase 1 — Event Cards + Core Stat Loop

**Goal: the game is playable with zero graphics.** If the event cards aren't
fun as plain text on a dark background, no amount of pixel art will save them.

- [ ] `game/types.ts` — Stats, Phase, RunState, Item
- [ ] `game/balance.ts` — every tunable number in one place
- [ ] `game/engine.ts` — pure reducer, tick-based stat drain, death checks
- [ ] `game/events/` — card schema, weighted deck with requirement filtering
      and recency suppression
- [ ] Card content for Lot / Entry / Set One / Set Two / Encore
- [ ] `ui/` — stat bars, event card, phase banner, run summary
- [ ] Phase progression on a real clock, permadeath, run-over screen

**Done when:** a full 15-minute run can be played start to finish and losing
feels like your fault.

---

## Phase 2 — Set Break: The Crossing

**Goal: the Oregon Trail moment.** This is the single highest-value mechanic in
the game and it gets its own phase because it deserves the attention.

- [ ] Break-type roll: long / short / fake / cross-festival sprint
- [ ] Live countdown timer with its own urgent UI treatment
- [ ] Errand menu — each errand costs real seconds off the clock
- [ ] Interruption events that eat extra time mid-errand
- [ ] Sprint variant: distance bar, Energy burn, "your legs gave out"
- [ ] The punish: caught mid-errand at zero, banked time → Vibe
- [ ] Fake break reveal — the timer lies, the resolution is mean about it

**Done when:** a set break makes you tense with no art assets attached.

---

## Phase 3 — Canvas World

**Goal: you can see the festival.**

- [ ] 16×16 tile renderer, nearest-neighbour upscale, fixed timestep loop
- [ ] Hand-authored tile atlas (grass, path, stage, crowd, vendor, porta, tent)
- [ ] Player sprite with 4-direction 2-frame walk cycle
- [ ] NPC sprites for Kyle, Henderson, Zara, The Guy
- [ ] Day/night tint pass driven by phase
- [ ] Stage particles, crowd bob animation
- [ ] Event cards render as DOM over the canvas

**Done when:** the world is legible at a glance and the phase is readable from
the palette alone.

---

## Phase 4 — Movement & Spatial Play

**Goal: position matters.**

- [ ] Grid movement, collision, camera follow
- [ ] Location-triggered events (walking to the water station *is* the errand)
- [ ] Set break errands become physical routes across the map
- [ ] Crowd density zones that drain Sanity by proximity
- [ ] Security patrol vision cones at Entry

---

## Phase 5 — Audio

- [ ] Web Audio API layer — no files, synthesized
- [ ] Crowd noise bed that swells by phase
- [ ] UI blips, stat-critical warning tone
- [ ] Muffled band audio that gets louder as you approach the stage
- [ ] A stinger for set break starting. It should raise your heart rate.

---

## Phase 6 — Meta Progression

- [ ] `localStorage` run history — last 20 runs, cause of death, score
- [ ] Unlock system: characters, cards, venues
- [ ] Run summary screen with a shareable one-line epitaph
- [ ] Stats page (most common cause of death is the headline number)

---

## Phase 7 — Content & Polish

- [ ] Expand to 100+ event cards
- [ ] Multiple venues with distinct decks, heat, and break behaviour
- [ ] Character perks that actually change strategy
- [ ] Balance pass against real playtest data
- [ ] Mobile touch controls

---

## Working Rules

1. **Commit after each major piece.** Small, described, reversible.
2. **Content is data.** Adding an event card must never require touching logic.
3. **Balance lives in `balance.ts`.** Tuning must not mean editing the engine.
4. **The engine stays pure.** No React inside `game/` — it stays testable.
5. **Fun before features.** If a phase isn't fun, fix it before adding the next.
