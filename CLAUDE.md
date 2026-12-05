# Festival Survivor — Claude Session Context

## What This Is
Top-down survival game set at music festivals. Player navigates venues, manages four stats (vibe, energy, hydration, bladder), avoids security guards, interacts with wooks and dealers, and tries to survive to the headliner. Built in React + TypeScript with a Canvas 2D pixel-art renderer.

## Art Direction
Top-down 2D pixel art in the spirit of Game Boy-era Pokémon (Red/Blue/Yellow). A Three.js 3D renderer was tried and **removed** because it read as unpolished; do not reintroduce 3D. Improvements should go toward better pixel sprites and tiles, not more dimensions.

## Tech Stack & Hard Constraints
- React 19, TypeScript 4.9.5, react-scripts 5.0.1
- **tsconfig target is ES5** — no `for...of` on Maps, use `.forEach()` instead
- Branch: `claude/implement-commands-DbNrH`

## Architecture
Everything lives in **`src/App.tsx`**:
- All game state (playerPos, stats, guards, wooks, dealers, avatar, screen)
- All game logic (movement, NPC AI, stat decay, item effects, collision)
- All UI screens (title, avatar select, crew, venue select, game HUD, win/bust/gameover)
- Venue data, avatar data, item data all defined here as constants
- Canvas renderer (module-level functions above the component): `drawTileCanvas`, `drawStageAura`, `drawPlayerCanvas`, `drawGuardCanvas`, `drawWookCanvas`, `drawDealerCanvas`, stage particles, and `drawGame` which composes them

Rendering flow: a `useEffect` copies React state into `renderDataRef` (including the guard vision-cone tile set), and a separate `requestAnimationFrame` loop reads `renderDataRef` + `animRef` (walk frames, bobs, aura tick, particles) and redraws the canvas every frame. Sprites are hand-drawn with `fillRect` at scale `S=2` on 36px tiles.

## Current Game Content
**Venues (6, across 4 tiers):**
- Tier 1: The Rusty Nail (dive bar), The Paramount (theater)
- Tier 2: Amphitheater
- Tier 3: Small Festival
- Tier 4: Bonnaroo, Dick's Sporting Goods Park, Roskilde

**Avatars (5):** Dreadhead, Hippie, Raver, Deadhead, Cowboy — each with a unique perk

**Items (7):** water, granola bar, earplugs, flask, herbal supplements, magic mushrooms, mysterious powder — tiered by risk, priced accordingly

**NPCs:** security guards (patrol paths, vision cones), wooks (follow player), dealers (sell items)

**Stats:** hydration, energy, vibe, bladder (bladder fills based on what you consume), headyPoints (accrued in stage zone during active phases)

**Other systems:** cash earning, rep, set streak multiplier, crew shield mechanic, strikes system

**Concert attendance mechanic:** `SetPhase` defines named show phases (Pre-show, Opener, Headliner) with `startStep`, `endStep`, `headyMult`, `surpriseChance`, `isHeadliner`. `VENUE_SCHEDULES` maps venue key → `SetPhase[]`. `distToNearestStage()` and `calcPositionQuality()` are module-level helpers. Key state: `headyPoints`, `currentPhase`, `arrivalStep`, `inStageZone`, `positionQuality`. All have paired refs to avoid stale closures in `useEffect([steps])`. Arrival timing bonus fires once when headliner starts if player was already in zone. Boredom events trigger at 50 pre-show zone steps, then every 20 after. Surprise events fire once per phase keyed by `phase.startStep` using `surpriseFiredRef`. Win screen shows heady score with 5-tier rating.

## Rendering Details
- Player sprite has a green glow; colors vary by avatar
- Guards: navy uniform sprite with red glow; their vision cones are tinted red tiles
- Wooks bob; dealers pulse purple
- Stage spawns colored particles when the player is within 7 tiles
- `drawStageAura` draws a pulsing orange radial glow centered just in front of the stage, which marks the heady "vibe zone"

## What's NOT Built Yet (Roadmap)
1. **Tutorial/demo for first two venues** — GTA-style onboarding, walk player through mechanics one at a time, disable security initially at The Rusty Nail
2. ~~**Concert attendance mechanic**~~ ✅ DONE — `SetPhase` schedules, heady points, boredom/surprise events, win screen rating
3. **XP + leveling system** — earn XP from attending sets, surviving close calls, completing runs; each level unlocks something
4. **Larger scrolling maps** — expand from 20×15 to 40×30+ with camera viewport staying centered and respecting map edges
5. **NPC dialogue** — situational one-liners from guards, wooks, dealers reacting to player state

## Common Gotchas
- Map iteration: use `map.forEach((val, key) => {...})` not `for (const [k,v] of map)`
- The RAF loop only depends on `[screen]`; it reads state through `renderDataRef`, so never read React state directly inside `drawGame`
- Keyboard: the game wrapper div has `tabIndex={0}` and gets focus when the game screen opens; clicking the canvas re-focuses it

## Session Startup Checklist
1. `git checkout claude/implement-commands-DbNrH && git pull`
2. `npm install` (run after every pull that changes package.json)
3. `npm start` — say Y if asked about port conflict
4. Read `src/App.tsx` before making changes
