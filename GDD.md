# Festival Survivor — Game Design Document

> "FTL meets Stardew Valley at a Phish show."

---

## 1. Pitch

You are one person trying to survive one concert. The run lasts 15–20 minutes of
real time. You will be dehydrated, broke, overstimulated, and cornered by a wook
named Kyle. If you bonk out, the run is over — no continues, no saves. Every run
is assembled from a deck of random events, so no two shows go the same way.

The tone is Adult Swim meets jam band culture: genuinely funny, but the stakes
are real. The joke lands harder because you actually lose.

---

## 2. Design Pillars

1. **Every choice costs something.** There are no free options on an event card.
   The "safe" pick is usually just a slower loss.
2. **Permadeath makes the comedy bite.** A gag about drinking warm lot beer is
   funnier when it's the reason you died.
3. **Runs are short and re-runnable.** 15–20 minutes. Losing should make you
   immediately start again.
4. **The culture is the content.** Lot slang, band references, tour archetypes.
   Specificity is the humor. Never generic "music festival."
5. **Set break is the crossing.** Every run has one moment of pure time pressure
   where all your resource management gets tested at once.

---

## 3. Stats

Five stats. Four can kill you; one is your currency.

| Stat | Range | Death condition | Drains from |
|---|---|---|---|
| 💧 Hydration | 0–100 | Hits 0 → heatstroke | Time, heat, dancing, alcohol |
| ⚡ Energy | 0–100 | Hits 0 → you bonk | Time, sprinting, pushing crowds |
| 🎵 Vibe | 0–100 | Hits 0 → you're checked out, run ends | Bad events, missing sets, indignity |
| 🧠 Sanity | 0–100 | Hits 0 → you lose the plot, run ends | Wooks, crowd density, bad decisions, chemicals |
| 💰 Cash | 0–∞ | Not lethal | Spending; not a survival stat, an options stat |

**Why Sanity is new and load-bearing:** Hydration and Energy are physical and
predictable — you can plan around them. Sanity is the social/psychological
meter, and it degrades from things you *choose* (crowd surfing, mystery
substances, talking to Kyle for the fourth time). It's the stat that punishes
greed. Vibe is the reward stat; Sanity is its price.

**Stat interactions:**
- Vibe above 75 slows Sanity drain (you're locked in, nothing bothers you).
- Sanity below 25 causes Vibe to drain passively (paranoia).
- Hydration below 25 doubles Energy drain.
- Cash cannot be spent below 0 — no debt, just refusal.

---

## 4. Run Structure

A run is five phases, played in order. Phase determines which event deck is
active, the tempo of stat drain, and the palette of the screen.

| # | Phase | Real time | What it is |
|---|---|---|---|
| 1 | 🌤️ **The Lot** | ~4 min | Pre-show. Gear up, meet crew, buy supplies, find deals, work the lot for cash. Low drain, high opportunity. |
| 2 | 🚪 **Entry** | ~1 min | Security gauntlet. What you're carrying now matters. Short, tense, mostly resolved by earlier choices. |
| 3 | 🎸 **Set One** | ~5 min | The show begins. Stat drain ramps. Events get chaotic. |
| 4 | ⏱️ **Set Break** | 2–5 min *live timer* | **The crossing.** See §6 — this is the centerpiece. |
| 5 | 🌌 **Set Two** | ~5 min | Highest drain, highest Vibe payoff. Sanity is the binding constraint here. |
| 6 | ✨ **Encore** | ~1 min | Final push. Big payoff if you make it. Score multiplier on surviving stats. |

Then the run ends: you either walk back to the lot with a score, or you don't.

**Day/night cycle:** the background palette shifts continuously across phases —
afternoon gold in the Lot, dusk orange at doors, deep purple by Set Two, cold
blue-black at Encore. Purely visual, but it's the clock the player feels.

---

## 5. Event System

The core loop. Every **30–60 seconds**, an event card slides in and the world
holds its breath.

**Card anatomy:**
- An emoji/portrait and a title
- 1–3 sentences of setup, written in voice
- **2–3 choices**, each with a visible cost hint but a hidden magnitude
- Resolution text after you pick — the punchline

**Selection:** cards are drawn from a weighted deck filtered by the current
phase. A card can declare requirements (`minCash`, `hasItem`, `phase`,
`sanityBelow`) so the deck stays situational. Recently-seen cards are suppressed
so a run doesn't repeat itself.

**Card categories:**
- 😂 **Bits** — mostly funny, small stakes. Texture.
- 🎯 **Clutch** — a real resource swing. The reason you're still alive.
- 🪤 **Traps** — the appealing option is the wrong one. Teaches the game.
- 🎲 **Gambles** — explicit dice roll, stated odds, real downside.

Target mix per run: ~40% bits, ~30% clutch, ~20% traps, ~10% gambles.

### The Bladder

A fifth meter, tracked separately from the four stats because it works
backwards: it fills toward danger instead of draining toward it.

It fills passively over roughly eleven minutes, and much faster when you drink.
It is never lethal on its own — it kills indirectly, by bleeding Sanity and
Vibe in escalating bands (55 / 76 / 92) until you deal with it. Emptying it
means finding a porta-potty, and relief scales with how badly you needed one:
walking into one at 10% wastes the trip and the game says so. Reaching 100
causes an accident, exactly once per run.

The reason it exists: hydration was previously free and unlimited, so drinking
was not a decision. The bladder is the price of water, and the porta trip is
the price of the price — it takes you off the rail, which costs Vibe.

---

**Recurring NPCs** (they have names, and they remember):
- 🧟 **Kyle** — a wook. Wants your water, your lighter, and 40 minutes of your
  time. Drains Sanity. Occasionally, inexplicably, saves your run.
- 👮 **Officer Henderson** — venue security. Not evil, just tired. Reasonable if
  you're clean. Ruinous if you're not.
- 🌮 **Zara** — lot vendor. Fair prices, better prices if she likes you.
  Reputation with Zara persists within a run.
- 🎻 **Deb** — been on tour since '94. Gives advice that is either priceless or
  completely insane, with no tonal difference between the two.
- 🕶️ **The Guy** — never named, always around. Sells you things. Zero warranty.

NPCs wander the map and you talk to them by walking up and pressing E. A
conversation is an ordinary event card drawn from that character's own pool, so
it gets choices, requirements and weighted outcomes for free. Each person has a
cooldown before they'll talk again — Kyle actively walks toward you, and
without one you could stand still and farm him.

Conversation payouts are *not* scaled down the way random-event payouts are.
Talking to Zara is a deliberate act of exploration, so it pays like a world
interaction rather than like something that happened to you.

---

## 6. Set Break — The Crossing

**This is the Oregon Trail river crossing of Festival Survivor.**

Set One ends. The house lights come up half-way. A **countdown timer** appears
and the entire UI changes character — the calm event-card rhythm is replaced by
a live clock and a menu of errands that all take real time you do not have.

### The window

The break length is rolled per run, and the player is *told* the type — but not
always truthfully.

| Type | Window | Feel |
|---|---|---|
| 🟢 **Long break** (Phish-style) | 20–25 min in-fiction / ~150s real | Enough time to do everything. So do you push your luck and do one more thing? |
| 🟡 **Short break** | 5–10 min / ~70s real | Triage. Pick the two things that matter. |
| 🔴 **Fake break** | Announced long, actually ~35s | The band walks back out while you're still in the porta line. Sanity tanks. |
| 🚨 **Cross-festival sprint** | ~90s + distance | Set break at Stage A overlaps Stage B's opener. Do you run? How far? What's your Energy at? |

### Errands

Each errand costs **seconds off the clock** and returns stats. The costs are
visible; the interruptions are not.

| Errand | Time | Payoff |
|---|---|---|
| 💧 Water refill | 25s | +35 Hydration |
| 🚽 Porta line | 40s | Relief, +Sanity — line length varies, can blow up to 70s |
| 🌮 Food from Zara | 30s | +Energy, −Cash |
| 👥 Find your crew | 35s | +Vibe, +Sanity, chance of free supplies |
| 🤫 Restock from The Guy | 30s | Buy items — but you're carrying them into Set Two |
| 🪑 Just sit down | 20s | +Energy, +Sanity, boring, correct |
| 🏃 Hold your spot | 0s | Bank the remaining clock as Vibe |

### Interruptions

Every errand has a chance to trigger a **break event** that eats extra time —
these are the ones that make the crossing:

- **Kyle blocks your path** and starts a story about a '97 show. Push past him
  (−Sanity, cheap) or wait it out (−25s).
- **Security checkpoint between stages.** Officer Henderson. Are you carrying?
- **The porta line is 40 deep with 4 minutes left.** Hold, or bail and take the
  Sanity hit.
- **You find $20 mid-sprint.** Stop for it (−8s) or leave it.
- **Someone hands you something.** Three seconds to decide. The timer keeps
  running while you read.
- **Your crew has supplies** — but they're 30 seconds the wrong direction.

### The cross-festival sprint

The sprint variant replaces the errand menu with a **distance bar**. Running
burns Energy per second and closes distance; stopping to do anything costs
distance you can't get back. Get there in time for a huge Vibe payoff. Fall
short and: *"Your legs gave out halfway to the other stage."* You watch the
opener from a field. −Vibe, −Sanity, and you start Set Two exhausted.

### The punish

When the clock hits zero, **Set Two starts whether you're ready or not.**

- Still mid-errand → you lose prime position. −20 Vibe, −10 Sanity.
- Clock banked unused → converts to Vibe at 1 point per 5 seconds. Discipline
  is rewarded, but barely — hoarding time is a worse play than using it well.
- Fake break, caught in line → −30 Vibe, −20 Sanity, and a resolution card that
  is genuinely mean about it.

The design goal: **urgent, hilarious, punishing.** You should finish a set break
slightly out of breath.

---

## 7. Items & Inventory

Small inventory (6 slots). Items are consumed for stat swings, but each carries
a **risk tier** that matters at Entry and at any security event.

- 🟢 **Clean** — water, granola, earplugs, sunscreen. No risk.
- 🟡 **Grey** — flask, herbal supplements. Confiscation + fine.
- 🔴 **Hot** — mystery powder, anything from The Guy. Strike; three strikes ends
  the run.

The tension: hot items have the best Vibe payoffs and you have to walk them past
Officer Henderson.

---

## 8. Visual Style

Top-down pixel art, **16×16 tiles** rendered to an HTML5 Canvas, upscaled with
`imageSmoothingEnabled = false`. Reference point: Pokémon Red/Blue overworld,
but the overworld is a festival grounds.

- Animated 2-frame walk cycles for the player and NPCs
- Ambient crowd sprites that bob on a sine wave
- Stage particles during sets
- Day/night tint applied as a full-screen composite pass keyed to phase
- UI chrome in `Press Start 2P`, dark background, neon accents

Canvas is the world layer; event cards render as React DOM on top of it. This
keeps card text crisp and accessible while the world stays pixel-perfect.

---

## 9. Meta Progression

Between runs, `localStorage` keeps:
- **Run history** — last 20 runs, with phase reached, cause of death, score
- **Unlocks** — new starting characters, new event cards, new venues, earned by
  hitting milestones ("survive an encore", "clear a fake break clean")
- **Stats** — total runs, best score, most common cause of death (this last one
  is the funniest number in the game)

No currency between runs. Unlocks only. The run is the game.

---

## 10. Scoring

Final score = surviving stat total × phase multiplier + cash + bonuses.

| Bonus | Points |
|---|---|
| Reached Encore | ×2 multiplier |
| Zero security strikes | +150 |
| Cleared set break with time banked | +100 |
| Survived a fake break | +250 |
| Made the cross-festival sprint | +300 |

---

## 11. Technical Architecture

```
src/
  index.tsx              entry
  App.tsx                screen router / run shell
  App.legacy.tsx         archived v1 (reference only)
  game/
    types.ts             Stats, Phase, RunState, Item
    balance.ts           all tunable numbers in one place
    engine.ts            pure reducer: (RunState, Action) -> RunState
    events/
      types.ts           EventCard, Choice, Requirement
      deck.ts            weighted draw, requirement filter, recency
      cards.lot.ts       ...one file per phase deck
    setbreak/            break types, errands, interruptions
    storage.ts           localStorage history + unlocks
  ui/
    theme.ts             palette, phase tints, shared styles
    ...screens & components
```

**Principles:**
- The engine is a **pure reducer**. No React inside `game/`. This makes the
  balance testable and the run deterministic given a seed.
- All tunable numbers live in `balance.ts`. Design iteration should never
  require touching logic.
- Content (event cards) is **data**, not code. Adding a card is adding an object
  to an array.
