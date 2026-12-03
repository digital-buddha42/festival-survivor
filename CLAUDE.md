# Festival Survivor — Claude Session Context

## What This Is
Top-down survival game set at music festivals. Player navigates venues, manages four stats (vibe, energy, hydration, bladder), avoids security guards, interacts with wooks and dealers, and tries to survive to the headliner. Built in React + TypeScript + Three.js.

## Tech Stack & Hard Constraints
- React 19, TypeScript 4.9.5, react-scripts 5.0.1
- **tsconfig target is ES5** — no `for...of` on Maps, use `.forEach()` instead
- **`@types/three` pinned to 0.155.0** — newer versions require TypeScript 5 and break compilation
- Three.js `^0.185.1` for rendering
- Branch: `claude/implement-commands-DbNrH`

## Architecture
Two-file core:

**`src/App.tsx`** (~1400 lines) — everything React:
- All game state (playerPos, stats, guards, wooks, dealers, avatar, screen)
- All game logic (movement, NPC AI, stat decay, item effects, collision)
- All UI screens (title, avatar select, crew, venue select, game HUD, win/bust/gameover)
- Venue data, avatar data, item data all defined here as constants

**`src/three/GameWorld.ts`** (~700 lines) — pure rendering:
- `GameWorld` class: owns the Three.js scene, camera, renderer, RAF loop
- `buildMap(map)`: builds 3D tile geometry for all 9 tile types
- `update(state: GameState)`: called from React when game state changes — moves character meshes, updates camera target
- `animate()`: internal RAF loop — stage light pulse, wook bob, camera lerp
- `dispose()`: cleanup, ResizeObserver disconnect
- **Never touches React state. Never has game logic.**

The contract: React owns state, GameWorld owns pixels. State flows one way: App → GameWorld via `world.update(state)`.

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

## 3D Rendering Details
- GTA-style top-down camera: PerspectiveCamera FOV 52, position y=14 z+10 from target
- Camera snaps to player on first frame, then smooth lerps (no startup drift)
- Player has green glowing ring on ground for identification
- Guards have 👮 emoji billboard + red vision cone (child of guard group, auto-rotates)
- Wooks have 🧟 emoji billboard, dealers have 🤫 emoji billboard
- Stage has orange pulsing aura on ground (the "vibe zone")
- Stage has backdrop, LED strip, speaker stacks, performer silhouette

## What's NOT Built Yet (Roadmap)
1. **Tutorial/demo for first two venues** — GTA-style onboarding, walk player through mechanics one at a time, disable security initially at The Rusty Nail
2. ~~**Concert attendance mechanic**~~ ✅ DONE — `SetPhase` schedules, heady points, boredom/surprise events, win screen rating
3. **XP + leveling system** — earn XP from attending sets, surviving close calls, completing runs; each level unlocks something
4. **Larger scrolling maps** — expand from 20×15 to 40×30+ with camera viewport staying centered and respecting map edges
5. **NPC dialogue** — situational one-liners from guards, wooks, dealers reacting to player state

## Common Gotchas
- Map iteration: use `this.map.forEach((val, key) => {...})` not `for (const [k,v] of this.map)`
- Three.js disposal: when removing NPC meshes, `scene.remove(group)` handles children, but geometry/material should be disposed for long-running sessions
- Camera: `cameraLookAt` and `cameraDesired` are updated in `update()` (React-driven), camera position lerps toward `cameraDesired` in `animate()` (RAF-driven) — these two loops are independent
- Focus: Three.js canvas steals keyboard focus — the game div has `onClick` to re-focus and a `setTimeout` in the init useEffect to grab focus after canvas mounts
- `stageAuraMesh` is pushed to `tileMeshes[]` and gets cleaned up on `buildMap()` rebuild, but the class property still holds the old reference — reassign in `buildMap()` if rebuilding maps

## Session Startup Checklist
1. `git checkout claude/implement-commands-DbNrH && git pull`
2. `npm install` (if first time)
3. `npm start` — say Y if asked about port conflict
4. Read `src/App.tsx` and `src/three/GameWorld.ts` before making changes
