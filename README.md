# Festival Survivor

A top-down pixel-art survival game set at music festivals, in the style of old Game Boy RPGs. Keep your vibe, energy, hydration and bladder in check, dodge security, deal with wooks and dealers, and make it to the headliner.

**▶ Play it:** https://digital-buddha42.github.io/festival-survivor/

Works in a desktop browser (keyboard or a game controller) and on phones (touch controls).

## Guides

- **[Player guide](https://digital-buddha42.github.io/festival-survivor/guide.html)**: how to play and how to win, plus every venue, item, substance and festival-day feature on one page.
- **[Make your own game](https://digital-buddha42.github.io/festival-survivor/make-a-game/)**: a no-coding guide to building your own browser game with Claude, with a copy-paste starter prompt.

## What's in it

- 7 venues across 4 tiers, from a dive bar to a three-stage international festival, unlocked with rep
- 3-night and 3-day runs, with "the afters" between nights (city streets or a campground where you have to find your tent)
- Festival days on a real clock: plan which sets to catch, side quests, tent errands, showers and naps
- 5 avatars with their own perks, a crew, XP and levels
- A porta-potty minigame, Shakedown Alley, substances with their own effects and screen looks
- Outfits, a merch booth, band tees and a poster stall you can flip for cash, plus odd jobs and a three-slot belt for quick items
- Side quests with races, deadlines and secret sets
- Badges for every playstyle: Road Warrior, Hustler, Vet, Best Dressed, Poster Collector and more, each with three tiers
- An optional online leaderboard and sync code, plus in-game feedback for testers
- An original chiptune soundtrack synthesized in the browser

Every band, venue and festival name in the game is a parody.

## Running it locally

```
npm install
npm start
```

Then open http://localhost:3000. `npm run build` makes a production build. Pushing to `master` deploys the live site through GitHub Actions.

Built with React, TypeScript and a Canvas 2D renderer.
