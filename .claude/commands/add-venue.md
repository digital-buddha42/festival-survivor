Add a new venue to festival-survivor based on: $ARGUMENTS

Read src/App.tsx to understand the venue data structure (VENUES object, VENUE_ITEMS, map grid system using T.GRASS/STAGE/CROWD/VENDOR/WALL/TENT/WATER/PATH/PORTA tile types, securityPaths, dealerPos, wookCount, etc.).

Create a complete new venue entry with:
- A unique key and name fitting the festival theme
- Appropriate tier (1-4), difficulty, heat, repReward, stepGoal
- A hand-crafted 20x15 tile map (walls on all edges, mix of tile types)
- securityPaths as patrol routes
- dealerPos locations
- wookCount matching the difficulty
- startPos away from walls
- bands array with real or plausible festival acts
- emoji, location, desc

Add it to VENUES, VENUE_ITEMS (choose which items are available based on tier), and if tier 4 update any tier unlock requirements.

Commit the change with a descriptive message.
