import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { TripFx, drawFrame, createAnim, messagesIdle, messageShowing, advanceMessage, visibleFanTiles, tentColor, stageRegions, AnimState, RenderData, RenderSpot, StageShow, Region, CANVAS_W, CANVAS_H, MOBILE_CANVAS_W, MOBILE_CANVAS_H } from "./pixel/renderer";
import { Music, Sfx } from "./audio/music";
import PortaPotty, { PortaResult, BathroomStyle } from "./ui/PortaPotty";
import TitleScene from "./ui/TitleScene";
import OutfitPreview from "./ui/OutfitPreview";
import { startGamepad } from "./input/gamepad";
import { Outfit, OutfitItem, SLOTS, NAKED, START_OUTFIT, DRESS_CODE, DRESS_THEME, THEME_VIBE, MERCH_VIBE, STYLE_NAMES, STYLE_EMOJI, MATCH_BONUS, OUTFIT_ITEMS, cleanOutfit, cleanWardrobe, itemById, itemsFor, matchCount, themeCount, wearingMerch, owns, startWardrobe, outfitMult, wornBand, BAND_BONUS } from "./outfit";
import { MAX_POSTERS, POSTER_PRICE, SIGNED_PRICE, Poster, posterId, parsePoster, cleanPosters, posterBands, posterName, sellOffer } from "./posters";
import Travel from "./ui/Travel";
import BadgesScreen from "./ui/Badges";
import { setFeedbackContext, openFeedback } from "./feedback";
import { Career, emptyCareer, cleanCareer, mergeCareer, badgeViews, newTiers, topBadge, TIER_NAMES as BADGE_TIERS, TIER_COLORS as BADGE_COLORS } from "./badges";
import { TRAVEL, JourneyFx } from "./travel";
import { LeaderboardScreen, ScorePanel, SyncScreen } from "./ui/Online";
import { cloudEnabled, CloudSave, mergeSaves, pullSave, pushSave, getPlayerCode, setPlayerCode, syncOn, setSyncOn, RUN_KEY } from "./cloud/cloud";

const T = { GRASS:0,STAGE:1,CROWD:2,VENDOR:3,WALL:4,TENT:5,WATER:6,PATH:7,PORTA:8 };

const AVATARS = [
  {id:"dreads",emoji:"🧑‍🎤",name:"Dreadhead",desc:"Veteran tour rat",perk:"Dealers trust you — 10% discount"},
  {id:"hippie",emoji:"🌸",name:"Hippie",desc:"Free spirit, been doing this since '97",perk:"Wooks leave you alone 20% more"},
  {id:"raver",emoji:"🕺",name:"Raver",desc:"Runs on bass and energy drinks",perk:"Energy drains 25% slower"},
  {id:"deadhead",emoji:"\u2620\uFE0F",name:"Deadhead",desc:"Has seen it all. Twice.",perk:"Security suspicion slightly lower"},
  {id:"cowboy",emoji:"🤠",name:"Cowboy",desc:"Showed up from a country show next door",perk:"Vendors charge you less for food"},
];

const ITEMS = [
  {id:"water",name:"Water Bottle",emoji:"💧",risk:0,riskLabel:"🟢",weight:1,effect:{hydration:40},price:5,desc:"Stay hydrated out there"},
  {id:"granola",name:"Granola Bar",emoji:"🍫",risk:0,riskLabel:"🟢",weight:1,effect:{energy:20},price:4,desc:"Trail mix energy"},
  {id:"earplugs",name:"Earplugs",emoji:"🎧",risk:0,riskLabel:"🟢",weight:1,effect:{vibe:5},price:3,desc:"Your future self thanks you"},
  {id:"flask",name:"Flask",emoji:"🥃",risk:1,riskLabel:"🟡",weight:1,effect:{vibe:20,hydration:-10},price:12,desc:"Pre-gamed, nice"},
  {id:"herbs",name:"Herbal Supplements",emoji:"🌿",risk:1,riskLabel:"🟡",weight:1,effect:{vibe:25,energy:10},price:20,desc:"All natural, obviously"},
  {id:"shrooms",name:"Magic Mushrooms",emoji:"🍄",risk:2,riskLabel:"🔴",weight:1,effect:{vibe:50,energy:-10},price:40,desc:"For the journey"},
  {id:"molly",name:"Mysterious Powder",emoji:"✨",risk:2,riskLabel:"🔴",weight:1,effect:{vibe:60,energy:20,hydration:-20},price:50,desc:"Pure vibes"},
];

const ITEM_BLADDER: Record<string,number> = {
  water:22, granola:5, earplugs:0, flask:28, herbs:8, shrooms:12, molly:-5,
};

// How much each thing raises your buzz (0–100). Buzz wears off as you walk and makes aiming in the bathroom harder.
const ITEM_BUZZ: Record<string,number> = { flask:20, herbs:15, shrooms:30, molly:25 };
const BEER_BUZZ = 15;

// ─── What's in your system: each substance has its own effect, stats and look ───
// Levels run 0-100 and wear off a little every step. Intensity (0-1) drives both the game and the screen.
type FxKind = keyof TripFx;
const FX_KINDS: FxKind[] = ["drunk", "chill", "trip", "roll"];
const FX_INFO: Record<FxKind, { name: string; emoji: string; color: string; decay: number; does: string }> = {
  drunk: { name: "Drunk", emoji: "🍺", color: "#f0c040", decay: 1.2, does: "+50% crowd vibe. Thirstier, fuller bladder, and you stumble" },
  chill: { name: "Chill", emoji: "🌿", color: "#7ad070", decay: 1.4, does: "Energy drains half as fast, +15% Heady. Munchies, a little paranoia" },
  trip: { name: "Tripping", emoji: "🍄", color: "#ff70f0", decay: 0.8, does: "+50% Heady at live sets. Kicks in late, and guard cones melt away" },
  roll: { name: "Rolling", emoji: "✨", color: "#80e0ff", decay: 1.3, does: "Energy climbs, +30% Heady. Very thirsty, then a comedown" },
};
const ITEM_FX: Record<string, [FxKind, number]> = { flask: ["drunk", 40], herbs: ["chill", 60], shrooms: ["trip", 75], molly: ["roll", 70] };
const BEER_FX = 25;
const TRIP_ONSET = 8;
type FxState = Record<FxKind, { level: number; onset: number; peak: number }>;
const blankFx = (): FxState => ({ drunk: { level: 0, onset: 0, peak: 0 }, chill: { level: 0, onset: 0, peak: 0 }, trip: { level: 0, onset: 0, peak: 0 }, roll: { level: 0, onset: 0, peak: 0 } });
const fxLevel = (f: FxState, k: FxKind) => f[k].onset > 0 ? 0 : Math.min(1, f[k].level / 70);
const fxView = (f: FxState): TripFx => ({ drunk: fxLevel(f, "drunk"), chill: fxLevel(f, "chill"), trip: fxLevel(f, "trip"), roll: fxLevel(f, "roll") });
// What the item does once it's in you, shown in the bag and at the dealer.
const itemDoes = (id: string) => { const f = ITEM_FX[id]; return f ? `${FX_INFO[f[0]].emoji} ${FX_INFO[f[0]].name}: ${FX_INFO[f[0]].does}` : ""; };
const TRIP_LINES = ["The stage lights are breathing.", "Wait. Has that guy always been a tree?", "The bass is a color now. It's purple.", "Everyone here is your best friend.", "Your hands are SO interesting.", "The glowsticks are leaving trails.", "You can hear the grass."];
const ROLL_LINES = ["Everyone here is beautiful.", "You just hugged a stranger. Twice.", "This song is the best song ever written.", "Your jaw is doing its own thing.", "You love this guy. Who is he?"];
const DRUNK_LINES = ["Whoa. Who moved the ground?", "You stumble sideways. Smooth.", "Is it hot in here or is it the beer?"];
const CHILL_LINES = ["Is that guard looking at you?", "Munchies. That burrito stand smells incredible.", "Everything is fine. Totally fine.", "Duuuude."];

function buzzLabel(buzz: number): string {
  return buzz<15?"Sober":buzz<40?"Buzzed":buzz<70?"Drunk":"Cosmic";
}

const VENUE_ITEMS = {
  diveBar:["water","granola","earplugs","flask","herbs"],
  theater:["water","granola","earplugs","flask","herbs"],
  amphitheater:["water","granola","earplugs","flask","herbs","shrooms"],
  smallFest:["water","granola","earplugs","flask","herbs","shrooms"],
  bonnaroo:["water","granola","earplugs","flask","herbs","shrooms","molly"],
  dicks:["water","granola","earplugs","flask","herbs","shrooms","molly"],
  roskilde:["water","granola","earplugs","flask","herbs","shrooms","molly"],
  dicksAfters:["water","granola","earplugs","flask","herbs","shrooms","molly"],
  bonnarooAfters:["water","granola","earplugs","flask","herbs","shrooms","molly"],
  smallFestAfters:["water","granola","earplugs","flask","herbs","shrooms"],
  roskildeAfters:["water","granola","earplugs","flask","herbs","shrooms","molly"],
};

// Big maps are drawn as text: # wall/trees, . grass/floor, S stage, c crowd, V vendor, T tent, W water, = path, P porta.
const MAP_CODES: Record<string, number> = { "#": 4, ".": 0, S: 1, c: 2, V: 3, T: 5, W: 6, "=": 7, P: 8 };
function parseMap(rows: string[]): number[][] {
  return rows.map(r => r.split("").map(ch => MAP_CODES[ch] ?? 0));
}

// The campground at night, shared by every festival's afters: a late-night stage up top, four camps of tents below.
const FEST_AFTERS_MAP = parseMap([
      "########################################",
      "#.....SSSSSSSSSSSS.....P.P.P.....W.....#",
      "#.....SSSSSSSSSSSS...................#.#",
      "#.....cccccccccccc....V.V.V............#",
      "#.....cccccccccccc............#...#....#",
      "#.....cccccccccccc.....................#",
      "#......................................#",
      "#======================================#",
      "##.................==.................##",
      "#.T..T..T..T..T..T.==.T..T..T..T..T..T.#",
      "#........#.........==.........#........#",
      "#..................==..................#",
      "#.T..T..T..T..T..T.==.T..T..T..T..T..T.#",
      "#..................==..................#",
      "#..................==..................#",
      "#======================================#",
      "##.................==.................##",
      "#.T..T..T..T..T..T.==.T..T..T..T..T..T.#",
      "#........#.........==.........#........#",
      "#..................==..................#",
      "#.T..T..T..T..T..T.==.T..T..T..T..T..T.#",
      "#.........W........==........W.........#",
      "#..................==..................#",
      "########################################",
]);
const festAfters = (name: string, location: string) => ({
  name, tier:5, location, emoji:"⛺", difficulty:3, heat:60, repReward:0,
  desc:"The campground after dark.", bands:["Late-night"], map:FEST_AFTERS_MAP,
  startPos:{x:19,y:6}, securityPaths:[[[1,7],[38,7]],[[38,15],[1,15]]],
  wookCount:6, dealerPos:[{x:20,y:11},{x:3,y:22}],
});

const VENUES = {
  diveBar:{
    name:"The Rusty Nail",tier:1,location:"Your Town, USA",emoji:"🍺",
    difficulty:1,heat:70,repReward:25,
    desc:"Local dive. Sticky floors, great sound.",
    bands:["Local opener","Headliner"],
    map:[
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,0,0,0,0,0,1,1,1,1,1,1,1,1,0,0,0,0,0,4],
      [4,0,0,0,0,0,1,1,1,1,1,1,1,1,0,0,0,0,8,4],
      [4,3,0,0,0,2,2,2,2,2,2,2,2,2,2,0,0,0,8,4],
      [4,3,0,0,0,2,2,2,2,2,2,2,2,2,2,0,0,0,0,4],
      [4,3,0,0,0,0,2,2,2,2,2,2,2,2,0,0,0,0,6,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,4,4,4,0,0,0,0,0,0,0,0,0,0,0,0,4,4,4,4],
      [4,0,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,0,4],
      [4,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,4],
      [4,0,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,4,4,4,4,4,4,4,4,7,7,4,4,4,4,4,4,4,4,4],
    ],
    startPos:{x:10,y:13},
    securityPaths:[[[2,11],[17,11],[17,11],[2,11]]],
    wookCount:1,dealerPos:[{x:17,y:13}],
  },
  theater:{
    name:"The Tantamount",tier:1,location:"Downtown",emoji:"🎶",
    difficulty:1,heat:68,repReward:30,
    desc:"Seated venue. Someone's always in your spot.",
    bands:["Opening Act","Main Event"],
    map:parseMap([
      "########################",
      "#...SSSSSSSSSSSSSSSS...#",
      "#...SSSSSSSSSSSSSSSS...#",
      "#......................#",
      "#.cccccccc====cccccccc.#",
      "#.cccccccc====cccccccc.#",
      "#.cccccccc====cccccccc.#",
      "#.cccccccc====cccccccc.#",
      "#.cccccccc====cccccccc.#",
      "#.cccccccc====cccccccc.#",
      "#======================#",
      "#.cccccccc====cccccccc.#",
      "#.cccccccc====cccccccc.#",
      "######.###====###.######",
      "#V....T.T.====.......PP#",
      "#V........====....W....#",
      "#V........====.......PP#",
      "##########====##########",
    ]),
    startPos:{x:11,y:16},
    securityPaths:[[[1,10],[22,10]],[[1,15],[9,15]]],
    wookCount:2,dealerPos:[{x:15,y:15}],
  },
  amphitheater:{
    name:"Fiddlesticks Green",tier:2,location:"The Suburbs, CO",emoji:"🏟️",
    difficulty:2,heat:80,repReward:50,
    desc:"Lawn rats vs pavilion snobs. You're lawn. Sneak down to the good seats.",
    bands:["Opener","The Mozzarella Stick Situation"],
    map:parseMap([
      "################################",
      "#.......SSSSSSSSSSSSSSSS.......#",
      "#.......SSSSSSSSSSSSSSSS.......#",
      "#..............................#",
      "#...cccccccccccccccccccccccc...#",
      "#...cccccccccccccccccccccccc...#",
      "#...cccccccccccccccccccccccc...#",
      "#...cccccccccccccccccccccccc...#",
      "#==============================#",
      "#..............................#",
      "#..c.c..c..c.c...c..c.c..c..c..#",
      "#..............................#",
      "#.c..c.c...c..c..c...c.c..c..c.#",
      "#..............................#",
      "#==============================#",
      "#.V..V..W..P.P.P.......V..V..W.#",
      "#..............................#",
      "#..T.T..........=.........T.T..#",
      "#...............=..............#",
      "#..T.T....V.....=.....V....T.T.#",
      "#...............=..............#",
      "################==##############",
    ]),
    startPos:{x:16,y:20},
    securityPaths:[[[1,8],[30,8]],[[30,8],[1,8]],[[1,14],[30,14]]],
    wookCount:3,dealerPos:[{x:6,y:11},{x:24,y:18}],
  },
  smallFest:{
    name:"Low Sierra Music Fest",tier:2,location:"The Foothills, CA",emoji:"🎪",
    difficulty:2,heat:85,repReward:60,
    desc:"First real camping fest. You're not ready.",
    bands:["The Jam Sandwich","mo'.","Leftover Halibut","Cousin Banjo"],
    map:parseMap([
      "##################################",
      "#..SSSSSSSSSS........SSSSSS......#",
      "#..SSSSSSSSSS...V.V..SSSSSS...W..#",
      "#................................#",
      "#.ccccccccccccc......cccccccccc..#",
      "#.ccccccccccccc......cccccccccc..#",
      "#.ccccccccccccc......cccccccccc..#",
      "#.ccccccccccccc..P.P.cccccccccc..#",
      "#................................#",
      "#================================#",
      "#..T.T.T.T..=..T.T.T.T..=..T.T.T.#",
      "#...........=...........=........#",
      "#..T.T.T.T..=..V.....V..=..T.T.T.#",
      "#...........=...........=........#",
      "#..T.T.T.T..=..T.T.T.T..=..T.T.T.#",
      "#================================#",
      "#.W..P.P.P....V....V....P.P.P..W.#",
      "#................................#",
      "################==################",
    ]),
    startPos:{x:16,y:17},
    securityPaths:[[[1,9],[32,9]],[[32,15],[1,15]],[[12,10],[12,14]]],
    wookCount:4,dealerPos:[{x:2,y:13},{x:30,y:11}],
  },
  bonnaroo:{
    name:"Bananaroo",tier:3,location:"Middle of Nowhere, TN",emoji:"🌻",
    difficulty:3,heat:95,repReward:80,
    desc:"4 days of music in the Tennessee heat.",
    bands:["Fysh","The Mozzarella Stick Situation","mo'.","Moderate Panic","DJ Sunburn","Sweet Tea Disco"],
    map:parseMap([
      "####################################",
      "#..TT..TT....SSSSSSSSSS....TT..TT..#",
      "#..TT..TT....SSSSSSSSSS....TT..TT..#",
      "#............SSSSSSSSSS............#",
      "#..P.P......================....W..#",
      "#...........=cccccccccccc=.........#",
      "#..V........=cccccccccccc=......V..#",
      "#...........=cccccccccccc=.........#",
      "#..W........=cccccccccccc=......P..#",
      "#...........=cccccccccccc=.........#",
      "#...........==============.........#",
      "#==================================#",
      "#....V..V..V.......T.T.T.T.T.T.T...#",
      "#.......=..........T.T.T.T.T.T.T...#",
      "#..SSSSS=..W.......................#",
      "#..SSSSS=..........TT..TT..TT..TT..#",
      "#..ccccc=..P.P.....TT..TT..TT..TT..#",
      "#..ccccc=..........................#",
      "#..ccccc=.....V....TT..TT..TT..TT..#",
      "#.......=..........TT..TT..TT..TT..#",
      "#=========.........................#",
      "#.....W.=....W.........P.P.P.......#",
      "#.......=..........................#",
      "################==##################",
    ]),
    startPos:{x:16,y:22},
    securityPaths:[[[1,11],[34,11]],[[12,4],[27,4]],[[8,13],[8,22]],[[19,17],[34,17]]],
    wookCount:6,dealerPos:[{x:33,y:13},{x:2,y:19},{x:31,y:22},{x:26,y:6}],
  },
  dicks:{
    name:"Fysh @ Rick's",tier:3,location:"Commerce-ish City, CO",emoji:"🐟",
    difficulty:3,heat:75,repReward:80,
    desc:"Fysh under Colorado stars. Start in the lot on Shakedown Alley.",
    bands:["Fysh"],
    map:parseMap([
      "######################################",
      "#..........SSSSSSSSSSSSSSSS..........#",
      "#..W.......SSSSSSSSSSSSSSSS.......W..#",
      "#..........SSSSSSSSSSSSSSSS..........#",
      "#..P..=.========================.=..P#",
      "#..P..=.cccccccccccccccccccccc..=...P#",
      "#..V..=.cccccccccccccccccccccc..=..V.#",
      "#.....=.cccccccccccccccccccccc..=....#",
      "#..V..=.cccccccccccccccccccccc..=..V.#",
      "#.....=.cccccccccccccccccccccc..=....#",
      "#..W..=.cccccccccccccccccccccc..=..W.#",
      "#.....=.cccccccccccccccccccccc..=....#",
      "#..P..=........................=..P..#",
      "#..P..=........................=..P..#",
      "#====================================#",
      "#..V..V..V..V......W......V..V..V..V.#",
      "#....................................#",
      "##################==##################",
      "#..T.T..V....=.........=....V..T.T...#",
      "#..T.T.......=..V...V..=.......T.T...#",
      "#.............=========..............#",
      "#..V....T.T...=...W...=...T.T....V...#",
      "#.............=.......=..............#",
      "#..T.T..V.....=..V.V..=.....V..T.T...#",
      "#.............=.......=..............#",
      "################==####################",
    ]),
    startPos:{x:16,y:24},
    securityPaths:[[[6,4],[6,13]],[[8,4],[29,4]],[[32,4],[32,13]],[[1,14],[36,14]],[[14,18],[14,24]]],
    wookCount:6,dealerPos:[{x:35,y:19},{x:2,y:22},{x:26,y:24},{x:20,y:13}],
  },
  roskilde:{
    name:"Rockskilde Festival",tier:4,location:"Somewhere in Denmark",emoji:"🇩🇰",
    difficulty:4,heat:65,repReward:100,
    desc:"8 days in Denmark — survive the mud!",
    bands:["Radiohat","The Regional","The Cave Dwellers","Viking Disco","Fjord Focus","Herring & the Pickles"],
    map:parseMap([
      "########################################",
      "#..SSSSSSSS.........SSSSS.......SSSS...#",
      "#..SSSSSSSS.........SSSSS.......SSSS...#",
      "#..SSSSSSSS............................#",
      "#..........==========......=======.....#",
      "#.cccccccccc=..V..V..=.ccccc=..cccc..W.#",
      "#.cccccccccc=........=.ccccc=..cccc....#",
      "#.cccccccccc=..W.....=.ccccc=..........#",
      "#.cccccccccc=........=.......=..P.P.P..#",
      "#=====================================.#",
      "#......................................#",
      "#..TT.TT.TT.TT.....V.V.V.....TT.TT.TT..#",
      "#..TT.TT.TT.TT...............TT.TT.TT..#",
      "#..........=.......W..........=........#",
      "#..TT.TT.TT=TT..P.P.P.P......=TT.TT.TT.#",
      "#..TT.TT.TT=TT...............=TT.TT.TT.#",
      "#..........=..................=........#",
      "#===========.......=..........=========#",
      "#..W.....P.=.......=......V...=....W...#",
      "#..........=.......=..........=........#",
      "#..TT.TT...=..TT...=...TT.TT..=.TT.TT..#",
      "#..TT.TT...=..TT...=...TT.TT..=.TT.TT..#",
      "#..........=.......=..........=........#",
      "##################==####################",
    ]),
    startPos:{x:18,y:22},
    securityPaths:[[[1,9],[37,9]],[[11,4],[21,4]],[[1,17],[11,17]],[[19,17],[19,22]],[[31,17],[38,17]]],
    wookCount:7,dealerPos:[{x:38,y:11},{x:2,y:13},{x:24,y:19},{x:36,y:6}],
  },
  // Not on the venue list: you get here by choosing "hit the afters" after a night at Rick's.
  dicksAfters:{
    name:"The Afters",tier:5,location:"Commerce-ish City, 12 AM",emoji:"🌙",
    difficulty:3,heat:60,repReward:0,
    desc:"The show's over. The night isn't.",
    bands:["Late-night"],
    map:parseMap([
      "####################################",
      "#...P.P.P....=========.....V.V.V...#",
      "#............=.......=.............#",
      "#..V.V...W...=...#...=........W....#",
      "#............=.......=.............#",
      "#..#.........=========.............#",
      "#..................................#",
      "#==================================#",
      "##############.......#############.#",
      "#SSSSSSSSSSSS#.......#############.#",
      "#SSSSSSSSSSSS#.......#############.#",
      "#cccccccccccc#.......#############.#",
      "#cccccccccccc#.......#############.#",
      "#............#.......#############.#",
      "##############.......#############.#",
      "#==================================#",
      "#..................................#",
      "#.###########.........###########..#",
      "#.###########.........###########..#",
      "#.###########.........###########..#",
      "#..............==W==...............#",
      "#..................................#",
      "####################################",
    ]),
    startPos:{x:17,y:1},
    securityPaths:[[[1,6],[34,6]],[[34,16],[1,16]],[[17,8],[17,14]]],
    wookCount:5,dealerPos:[{x:6,y:21},{x:34,y:11}],
  },
  bonnarooAfters:festAfters("Bananaroo Campgrounds","Middle of Nowhere, TN, 12 AM"),
  smallFestAfters:festAfters("Low Sierra Campground","The Foothills, CA, 12 AM"),
  roskildeAfters:festAfters("Rockskilde Camping","Somewhere in Denmark, 12 AM"),
};

const TIER_NAMES: Record<number,string> = {1:"🍺 LOCAL",2:"🎪 REGIONAL",3:"🌻 NATIONAL",4:"🇩🇰 INTERNATIONAL"};
const TIER_REQ: Record<number,number> = {1:0,2:50,3:150,4:300};

const STAGE_MOMENTS = [
  "🎸 45-minute second set opener. You're locked in.",
  "🌀 Type II territory. The crowd goes silent.",
  "🥁 Drum solo into full band reprise. Old heads losing it.",
  "🎹 Piano ballad. Lighters everywhere. You tear up.",
  "⚡ Lightning bolt jam. Peak festival moment.",
  "🎺 Horn section in the encore. Unexpected perfection.",
];

interface SetPhase {
  name: string;
  sub?: string;
  startStep: number;
  endStep: number;
  headyMult: number;
  surpriseChance?: number;
  isHeadliner?: boolean;
  /** Festivals: which stage this set is on, a unique id for once-per-set events, and the corner label. */
  stage?: string;
  id?: number;
  label?: string;
}

interface BoredomEventDef {
  text: string;
  yesStats?: Partial<Stats>;
  noStats?: Partial<Stats>;
  yesMove?: boolean;
  noSecurity?: boolean;
  autoStats?: Partial<Stats>;
  autoHeady?: number;
}

interface SurpriseEventDef { text: string; headyDelta: number; vibeDelta: number; }

const FEST_AFTERS_SCHEDULE: SetPhase[] = [
  {name:"Midnight",startStep:0,endStep:25,headyMult:0,sub:"FIND YOUR TENT. OR DON'T."},
  {name:"Late-Night Set",startStep:25,endStep:65,headyMult:1.2,surpriseChance:0.3,sub:"THE LATE-NIGHT STAGE IS ON"},
  {name:"3 AM",startStep:65,endStep:95,headyMult:0,sub:"NOTHING GOOD HAPPENS NOW"},
  {name:"Sunrise Set",startStep:95,endStep:125,headyMult:0.9,surpriseChance:0.3,sub:"DANCE THE SUN UP"},
];

// Steps are the show clock (roughly a minute each). The night ends when the last phase ends.
const VENUE_SCHEDULES: Record<string, SetPhase[]> = {
  diveBar:[
    {name:"Pre-show",startStep:0,endStep:25,headyMult:0},
    {name:"Opener",startStep:25,endStep:50,headyMult:0.5,surpriseChance:0.05},
    {name:"Headliner",startStep:50,endStep:110,headyMult:1.0,isHeadliner:true},
  ],
  theater:[
    {name:"Pre-show",startStep:0,endStep:30,headyMult:0},
    {name:"Opener",startStep:30,endStep:60,headyMult:0.5,surpriseChance:0.08},
    {name:"Set Break",startStep:60,endStep:75,headyMult:0},
    {name:"Headliner",startStep:75,endStep:150,headyMult:1.2,isHeadliner:true},
  ],
  amphitheater:[
    {name:"Pre-show",startStep:0,endStep:30,headyMult:0},
    {name:"Opener",startStep:30,endStep:65,headyMult:0.5,surpriseChance:0.1},
    {name:"Break",startStep:65,endStep:80,headyMult:0},
    {name:"Headliner",startStep:80,endStep:170,headyMult:1.3,isHeadliner:true},
  ],
  smallFest:[
    {name:"Pre-show",startStep:0,endStep:25,headyMult:0},
    {name:"Opener",startStep:25,endStep:65,headyMult:0.6,surpriseChance:0.12},
    {name:"Headliner",startStep:65,endStep:150,headyMult:1.4,isHeadliner:true},
  ],
  bonnaroo:[
    {name:"Pre-show",startStep:0,endStep:35,headyMult:0},
    {name:"Opener",startStep:35,endStep:70,headyMult:0.6,surpriseChance:0.15},
    {name:"Headliner",startStep:70,endStep:180,headyMult:1.5,surpriseChance:0.2,isHeadliner:true},
  ],
  dicks:[
    {name:"Pre-show",startStep:0,endStep:40,headyMult:0},
    {name:"Set 1",startStep:40,endStep:110,headyMult:1.5,surpriseChance:0.25,isHeadliner:true},
    {name:"Set Break",startStep:110,endStep:130,headyMult:0},
    {name:"Set 2",startStep:130,endStep:210,headyMult:2.0,surpriseChance:0.3},
    {name:"Encore",startStep:210,endStep:235,headyMult:2.5,surpriseChance:0.4},
  ],
  dicksAfters:[
    {name:"Midnight",startStep:0,endStep:30,headyMult:0,sub:"BED BY SUNRISE. OR DON'T."},
    {name:"Late-Night Set",startStep:30,endStep:80,headyMult:1.2,surpriseChance:0.35,sub:"THE LATE-NIGHT IS ON"},
    {name:"3 AM",startStep:80,endStep:108,headyMult:0,sub:"NOTHING GOOD HAPPENS NOW"},
    {name:"First Light",startStep:108,endStep:125,headyMult:0,sub:"THE BIRDS ARE JUDGING YOU"},
  ],
  bonnarooAfters:FEST_AFTERS_SCHEDULE,
  smallFestAfters:FEST_AFTERS_SCHEDULE,
  roskildeAfters:FEST_AFTERS_SCHEDULE,
  roskilde:[
    {name:"Pre-show",startStep:0,endStep:35,headyMult:0},
    {name:"Opener",startStep:35,endStep:75,headyMult:0.6,surpriseChance:0.15},
    {name:"Headliner",startStep:75,endStep:190,headyMult:1.6,surpriseChance:0.25,isHeadliner:true},
  ],
};

// ─── Festival lineups: every stage runs its own schedule, so you pick which sets to catch ───
interface StageSet { band: string; start: number; end: number; heady: number; headliner?: boolean; }
interface FestStage { name: string; short: string; at: { x: number; y: number }; sets: StageSet[]; }
const FEST_LINEUPS: Record<string, FestStage[]> = {
  smallFest: [
    { name: "MAIN STAGE", short: "MAIN", at: { x: 5, y: 1 }, sets: [
      { band: "Leftover Halibut", start: 20, end: 55, heady: 0.7 },
      { band: "The Jam Sandwich", start: 85, end: 150, heady: 1.4, headliner: true },
    ] },
    { name: "GRANDSTAND", short: "GRAND", at: { x: 22, y: 1 }, sets: [
      { band: "mo'.", start: 50, end: 85, heady: 0.9 },
      { band: "Cousin Banjo", start: 115, end: 145, heady: 0.8 },
    ] },
  ],
  bonnaroo: [
    { name: "MAIN STAGE", short: "MAIN", at: { x: 15, y: 1 }, sets: [
      { band: "Moderate Panic", start: 30, end: 70, heady: 0.8 },
      { band: "The Mozzarella Stick Situation", start: 95, end: 130, heady: 1.1 },
      { band: "Fysh", start: 140, end: 180, heady: 1.6, headliner: true },
    ] },
    { name: "SIDE TENT", short: "TENT", at: { x: 4, y: 14 }, sets: [
      { band: "Sweet Tea Disco", start: 15, end: 45, heady: 0.6 },
      { band: "mo'.", start: 60, end: 100, heady: 1.0 },
      { band: "DJ Sunburn", start: 125, end: 160, heady: 0.9 },
    ] },
  ],
  roskilde: [
    { name: "TANGERINE STAGE", short: "TANGERINE", at: { x: 4, y: 1 }, sets: [
      { band: "The Regional", start: 40, end: 85, heady: 0.9 },
      { band: "Radiohat", start: 125, end: 190, heady: 1.7, headliner: true },
    ] },
    { name: "THE TENT", short: "TENT", at: { x: 21, y: 1 }, sets: [
      { band: "Herring & the Pickles", start: 20, end: 55, heady: 0.6 },
      { band: "The Cave Dwellers", start: 85, end: 125, heady: 1.2 },
    ] },
    { name: "THE SHED", short: "SHED", at: { x: 33, y: 1 }, sets: [
      { band: "Fjord Focus", start: 55, end: 90, heady: 0.8 },
      { band: "Viking Disco", start: 140, end: 180, heady: 1.0 },
    ] },
  ],
};
const lineupFor = (key: string | null | undefined) => (key && FEST_LINEUPS[key]) || null;
// Index of each lineup stage in the renderer's stage regions (the block of stage tiles its anchor sits in).
function lineupRegions(map: number[][], lineup: FestStage[]): Region[] {
  const regions = stageRegions(map);
  return lineup.map(st => regions.filter(r => st.at.x >= r.x0 && st.at.x <= r.x1 && st.at.y >= r.y0 && st.at.y <= r.y1)[0] || regions[0]);
}
function distToRegion(r: Region, x: number, y: number): number {
  return Math.abs(Math.max(r.x0, Math.min(r.x1, x)) - x) + Math.abs(Math.max(r.y0, Math.min(r.y1, y)) - y);
}
// The stage you're "at": the closest one, but only switch once you're clearly nearer another (no flicker halfway).
function pickStage(map: number[][], lineup: FestStage[], cur: number, x: number, y: number): number {
  const d = lineupRegions(map, lineup).map(r => distToRegion(r, x, y));
  let best = 0;
  d.forEach((v, i) => { if (v < d[best]) best = i; });
  return best !== cur && (d[best] <= 5 || d[best] + 3 < d[cur]) ? best : cur;
}
const setUp = (s: string) => s.toUpperCase();
// What one stage is doing at this step of the show clock.
function stagePhase(stage: FestStage, idx: number, step: number): SetPhase {
  let i = 0;
  while (i < stage.sets.length && stage.sets[i].end <= step) i++;
  const set = stage.sets[i], prev = stage.sets[i - 1];
  if (set && step >= set.start) return {
    name: set.band, sub: `ON THE ${stage.name}`, startStep: set.start, endStep: set.end, headyMult: set.heady,
    isHeadliner: set.headliner, surpriseChance: set.headliner ? 0.25 : 0.15, stage: stage.name, id: set.start * 10 + idx,
    label: `♪ ${setUp(shortBand(set.band))}`,
  };
  if (!set) return { name: "Stage's done", sub: `${stage.name} IS DONE FOR THE DAY`, startStep: prev ? prev.end : 0, endStep: 9999, headyMult: 0, stage: stage.name, label: `${stage.short}: DONE` };
  return {
    name: prev ? "Changeover" : "Pre-show", sub: `NEXT ON THE ${stage.name}: ${setUp(set.band)}`, startStep: prev ? prev.end : 0, endStep: set.start,
    headyMult: 0, stage: stage.name, label: `NEXT ${festClock(set.start)}: ${setUp(shortBand(set.band))}`,
  };
}
// ─── Festival days run on a real clock ───
// A festival day plays in real time: the show clock ticks on its own (walking doesn't move it),
// so a whole day takes about FEST_DAY_MS. On screen it reads as a real day from 2 PM, 4 minutes per step.
const FEST_DAY_MS = 25 * 60 * 1000;
const FEST_START_MIN = 14 * 60, FEST_STEP_MIN = 4;
const isFestDay = (key: string | null | undefined) => !!lineupFor(key);
function festClock(step: number): string {
  const m = FEST_START_MIN + Math.round(step) * FEST_STEP_MIN, h24 = Math.floor(m / 60) % 24, mm = m % 60;
  return `${h24 % 12 === 0 ? 12 : h24 % 12}:${mm < 10 ? "0" : ""}${mm} ${h24 < 12 ? "AM" : "PM"}`;
}
const setKey = (stageIdx: number, set: StageSet) => set.start * 10 + stageIdx;
interface PlanRow { key: number; stage: string; stageIdx: number; set: StageSet; }
function planRows(key: string): PlanRow[] {
  const lineup = lineupFor(key) || [];
  const rows: PlanRow[] = [];
  lineup.forEach((st, i) => st.sets.forEach(set => rows.push({ key: setKey(i, set), stage: st.name, stageIdx: i, set })));
  return rows.sort((a, b) => a.set.start - b.set.start || a.stageIdx - b.stageIdx);
}
const clashes = (a: StageSet, b: StageSet) => a.start < b.end && b.start < a.end;
const shortBand = (b: string) => b.length > 16 ? b.slice(0, 15) + "…" : b;
// You "caught" a set if you were in its glow for at least half of it.
const CAUGHT = 0.5;

// Characters who pull you away during a festival day. Each one shows up at most once a day.
const WALKABLE = [0, 7];
// Things you left in your tent. Your crew texts you to grab one before a set.
const TENT_ERRANDS = [
  { item: "sunscreen", ok: "🧴 Sunscreen on. Your shoulders thank you. +8 vibe", okFx: { vibe: 8 }, fail: "🦞 No sunscreen. You are a lobster now. -20 energy", failFx: { energy: -20, vibe: -5 } },
  { item: "rain poncho", ok: "🌧️ The sky opens up and you're the only dry person here. Smug. +12 vibe", okFx: { vibe: 12 }, fail: "🌧️ The sky opens up. You're soaked to the bone. -20 vibe, -10 energy", failFx: { vibe: -20, energy: -10 } },
  { item: "phone charger", ok: "🔌 Battery pack in hand. +40% phone", okFx: { battery: 40 }, fail: "🪫 No charger. Your crew can't reach you all set. -10 vibe", failFx: { vibe: -10, battery: -10 } },
  { item: "totem", ok: "🦩 You hoist the flamingo totem. Your whole crew finds you. +8 Heady, +10 vibe", okFx: { heady: 8, vibe: 10 }, fail: "🦩 No totem. Your crew wanders the field looking for you all set. -10 vibe", failFx: { vibe: -10 } },
  { item: "camp chair", ok: "🪑 You set up the chair at the back. Elite. +20 energy", okFx: { energy: 20 }, fail: "🪑 No chair. Your legs are filing a complaint. -12 energy", failFx: { energy: -12 } },
];
// Not showering caps your vibe: fresh 100 = no cap, filthy = vibe tops out at 55.
const vibeCap = (fresh: number) => Math.round(55 + 0.45 * fresh);
const SHOWER_COST = 8;

const samePhase = (a: SetPhase | null, b: SetPhase | null) => a === b || (!!a && !!b && a.name === b.name && a.startStep === b.startStep && a.stage === b.stage && a.label === b.label);

function nightEnd(key: string): number {
  const sch = VENUE_SCHEDULES[key];
  return sch ? sch[sch.length - 1].endStep : 150;
}
// Rows of the Rick's map below the venue wall: the parking lot, where Shakedown Alley is.
const SHAKEDOWN_ROW = 18;
const SHOW_OVER: SetPhase = { name: "Show's over", startStep: 0, endStep: 0, headyMult: 0 };

// ─── The afters ───────────────────────────────────────────
// Rick's is a three-night run. After nights 1 and 2 you can hit the afters: a night-time street map where
// the goal is to get to your hotel before sunrise. Whatever shape you're in at the end carries into the next show.
const AFTERS_KEY = "dicksAfters";
const RUN_NIGHTS = 3;
// Multi-night runs: Rick's (city afters) and the camping festivals (campground afters).
const RUNS: Record<string, { afters: string; unit: string; city: boolean }> = {
  dicks: { afters: "dicksAfters", unit: "Night", city: true },
  bonnaroo: { afters: "bonnarooAfters", unit: "Day", city: false },
  smallFest: { afters: "smallFestAfters", unit: "Day", city: false },
  roskilde: { afters: "roskildeAfters", unit: "Day", city: false },
};
const isAftersKey = (key: string | null | undefined) => !!key && /Afters$/.test(key);
const isFestAfters = (key: string | null | undefined) => isAftersKey(key) && key !== AFTERS_KEY;
const runOfAfters = (key: string) => { let r = "dicks"; Object.keys(RUNS).forEach(k => { if (RUNS[k].afters === key) r = k; }); return r; };
const AFTERS_END = 125; // each step is 3 minutes, so this is 6:15 AM
const CLUB = { x0: 1, y0: 9, x1: 12, y1: 13, inside: { x: 11, y: 13 }, outside: { x: 14, y: 12 } };
const inClub = (x: number, y: number) => x >= CLUB.x0 && x <= CLUB.x1 && y >= CLUB.y0 && y <= CLUB.y1;
const HOTEL_OUT = { x: 27, y: 16 };
const PARTY_OUT = { x: 7, y: 16 };
const SHUTTLE_DROP = { x: 25, y: 16 };
type SpotId = "rideshare" | "shuttle" | "club" | "diner" | "gas" | "party" | "hotel" | "smoke"
  | "disco" | "showers" | "medic" | "campA" | "campB" | "campC" | "campD" | "fireA" | "fireB" | "fireC" | "fireD";
const AFTERS_SPOTS: (RenderSpot & { id: SpotId })[] = [
  { id: "rideshare", x: 17, y: 3, kind: "sign", label: "RIDES", color: "#ff5ad0" },
  { id: "shuttle", x: 3, y: 5, kind: "sign", label: "SHUTTLE", color: "#5ad0ff" },
  { id: "club", x: 13, y: 12, kind: "door", label: "THE LOW END", color: "#b070ff" },
  { id: "diner", x: 21, y: 10, kind: "door", label: "DINER 24H", color: "#ff6060" },
  { id: "gas", x: 21, y: 13, kind: "door", label: "GAS N GO", color: "#60ff90" },
  { id: "party", x: 7, y: 17, kind: "door", label: "THE PINES", color: "#ffb040" },
  { id: "hotel", x: 27, y: 17, kind: "door", label: "YOUR HOTEL", color: "#f8f0a0" },
];
const FEST_SPOTS: (RenderSpot & { id: SpotId })[] = [
  { id: "disco", x: 30, y: 4, kind: "sign", label: "SILENT DISCO", color: "#60f0ff" },
  { id: "showers", x: 34, y: 4, kind: "sign", label: "SHOWERS", color: "#80b0ff" },
  { id: "medic", x: 37, y: 2, kind: "sign", label: "FIRST AID", color: "#ff5050" },
  { id: "campA", x: 1, y: 8, kind: "sign", label: "CAMP A", color: "#f8e070" },
  { id: "campB", x: 38, y: 8, kind: "sign", label: "CAMP B", color: "#f8e070" },
  { id: "campC", x: 1, y: 16, kind: "sign", label: "CAMP C", color: "#f8e070" },
  { id: "campD", x: 38, y: 16, kind: "sign", label: "CAMP D", color: "#f8e070" },
  { id: "fireA", x: 9, y: 10, kind: "fire", label: "", color: "#ff8a30" },
  { id: "fireB", x: 30, y: 10, kind: "fire", label: "DRUM CIRCLE", color: "#ff8a30" },
  { id: "fireC", x: 9, y: 18, kind: "fire", label: "", color: "#ff8a30" },
  { id: "fireD", x: 30, y: 18, kind: "fire", label: "", color: "#ff8a30" },
];
// Every show venue has a smoking area on a wall far from the stage: somewhere to recharge between sets (or get distracted).
const SMOKE_SPOT = (x: number, y: number): (RenderSpot & { id: SpotId })[] => [{ id: "smoke", x, y, kind: "smoke", label: "SMOKING AREA", color: "#ff7a40" }];
const SMOKE_SPOTS: Record<string, (RenderSpot & { id: SpotId })[]> = {
  theater: SMOKE_SPOT(23, 15), amphitheater: SMOKE_SPOT(31, 16), smallFest: SMOKE_SPOT(33, 17),
  bonnaroo: SMOKE_SPOT(35, 21), roskilde: SMOKE_SPOT(39, 18), dicks: SMOKE_SPOT(37, 22),
};
const spotsFor = (key: string | null | undefined) => key === AFTERS_KEY ? AFTERS_SPOTS : isFestAfters(key) ? FEST_SPOTS : (key && SMOKE_SPOTS[key]) || [];
// Which camp a campground tile belongs to.
function campAt(x: number, y: number): string { return (y < 15 ? (x < 19 ? "A" : "B") : (x < 19 ? "C" : "D")); }
function aftersClock(step: number): string {
  const m = Math.min(step, AFTERS_END) * 3, h = Math.floor(m / 60), mm = m % 60;
  return `${h === 0 ? 12 : h}:${mm < 10 ? "0" : ""}${mm} AM`;
}
// The vibe zone counts only where you can actually see a band (inside the club on the afters map).
function zoneAt(map: number[][], key: string, x: number, y: number): boolean {
  return distToNearestStage(map, x, y) <= 5 && (key !== AFTERS_KEY || inClub(x, y));
}

type AftersEnding = "bed" | "crash" | "lobby" | "sunrise" | "passout" | "straight" | "sunriseset" | "medic";
const ENDINGS: Record<AftersEnding, { emoji: string; title: string; text: string }> = {
  bed: { emoji: "🛏️", title: "MADE IT TO BED", text: "Face down on the hotel bed with your shoes on. Responsible, by tour standards." },
  crash: { emoji: "🛋️", title: "WOKE UP IN ROOM 418", text: "You woke up on a stranger's floor under a tapestry that isn't yours. Someone is making coffee in the ice bucket." },
  lobby: { emoji: "🪑", title: "SLEPT IN THE LOBBY", text: "You woke up in the lobby armchair. The breakfast buffet staff have questions." },
  sunrise: { emoji: "🌅", title: "THE SUN CAME UP", text: "You never found a bed. You watched the sunrise from a curb with a guy named Moondog. Moondog says hi." },
  passout: { emoji: "🛁", title: "YOU PASSED OUT", text: "You woke up in a bathtub at the wrong hotel. Your wallet is $40 lighter and you have a new friendship bracelet." },
  straight: { emoji: "😴", title: "STRAIGHT TO BED", text: "Lights out by 1 AM. You slept like a baby. The group chat is 300 messages deep and they all start with 'DUDE'." },
  sunriseset: { emoji: "🌄", title: "DANCED TILL SUNRISE", text: "You danced the sun up with five hundred strangers. Zero sleep. Zero regrets." },
  medic: { emoji: "⛑️", title: "WOKE UP IN FIRST AID", text: "A volunteer named Sunshine woke you with an electrolyte packet and zero judgment." },
};
// The campground tells the same endings differently.
const FEST_ENDINGS: Partial<Record<AftersEnding, { emoji: string; title: string; text: string }>> = {
  bed: { emoji: "⛺", title: "MADE IT TO YOUR TENT", text: "You crawled in fully clothed. A sleeping bag has never felt this good. Somebody nearby is still playing bongos." },
  crash: { emoji: "🏕️", title: "WOKE UP IN THE WRONG TENT", text: "You woke up in a stranger's tent. They made you coffee on a camp stove. You're friends now." },
  sunrise: { emoji: "🌅", title: "THE SUN CAME UP", text: "You never found your tent. You watched the sunrise sitting on a cooler. It was twenty feet away the whole time." },
  passout: { emoji: "🪢", title: "PASSED OUT IN A HAMMOCK", text: "You woke up in a stranger's hammock with a glow stick necklace, a sunburn and $40 less than you remember." },
  straight: { emoji: "😴", title: "STRAIGHT TO YOUR TENT", text: "Asleep by 12:30 with earplugs in. The campground partied without you. You heard all of it anyway." },
};
const endingFor = (kind: AftersEnding, city: boolean) => (!city && FEST_ENDINGS[kind]) || ENDINGS[kind];
interface Carry { stats: Stats; inventory: Item[]; buzz: number; battery: number; headyBonus: number; /** Camping runs: how clean you are (100 = fresh). */ fresh?: number; /** Show-clock steps you slept through. */ lateStart?: number; }
interface RunState { venue: string; night: number; nightHeady: number[]; aftersHeady: number[]; }
interface Morning { city: boolean; ending: AftersEnding; story: string[]; heady: number; clock: string | null; carry: Carry; hangover: boolean; }
// How you wake up: the earlier you got to a real bed, the more energy you get back.
function morningCarry(kind: AftersEnding, s: Stats, buzz: number, battery: number, step: number, inventory: Item[], headyBonus: number): Carry {
  const rest = Math.max(0, (AFTERS_END - step) / AFTERS_END);
  let e = s.energy, h = s.hydration, v = s.vibe, c = s.cash, b = battery;
  if (kind === "bed") { e += 35 + 45 * rest; h += 25; b = 100; }
  else if (kind === "crash") { e += 20 + 25 * rest; h += 10; v += 10; }
  else if (kind === "lobby") { e += 25 + 20 * rest; h += 10; v -= 10; }
  else if (kind === "sunrise") { e += 10; v -= 10; }
  else if (kind === "sunriseset") { e += 10; v += 20; }
  else if (kind === "medic") { e += 30 + 20 * rest; h += 30; v -= 5; }
  else if (kind === "passout") { e = 35; h = 40; v -= 20; c -= 40; }
  else { e += 70; h += 30; v -= 10; b = 100; }
  if (buzz >= 40) e -= 15;
  const cl = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  // You eat and drink something during the day, so nobody starts a show at death's door.
  return { stats: { energy: Math.max(35, cl(e)), hydration: Math.max(45, cl(h)), vibe: cl(v), cash: Math.max(0, Math.round(c)) }, inventory, buzz: Math.round(buzz * 0.2), battery: cl(b), headyBonus };
}

// Speech bubbles from people near the player. Fans react to the show and to how you look.
const FAN_CHATTER: Record<string, string[]> = {
  preshow: ["Heard they might open with a bustout.", "Anyone got a setlist guess?", "I've seen them 47 times. This is 48.", "Saving this spot for my friend. They're 'almost here.'", "Who brings a tarp to this?"],
  live: ["THIS JAM!!", "Best show of the tour. No question.", "I can't feel my legs and I love it.", "WOOOOO!", "They're totally gonna segue.", "The light guy is a GENIUS."],
  setbreak: ["Bathroom run! Go go go!", "Setbreak is for snacks and strategy.", "Second set's gonna be NUTS."],
  over: ["What a night.", "See you at the next one!", "My ears are ringing in a good way."],
  parched: ["You look parched. Water's free, friend.", "Hydrate or die-drate."],
  potty: ["You good? You're doing the potty dance.", "Bathroom line is NOT short right now."],
  cosmic: ["Whoa. You're like... vibrating, man.", "Your aura is SO purple right now."],
};
const MENTOR_TIPS = [
  "Sweet spot's a few rows back. The rail is cramped and guards love it.",
  "Hit the bathroom during set break, never during the headliner.",
  "Water's free. Drink before you're thirsty.",
  "Stand in the glow and dance. The show comes to you.",
  "Keep your pockets clean when security's around.",
  "Wooks can smell an open wallet. Walk wide.",
  "Call your crew when the vibe's high. They come through.",
];
const GUARD_CHATTER = ["Keep it moving.", "I see you.", "No crowd surfing. I mean it.", "Long night. Don't make it longer.", "Pockets clean? Good."];
const WOOK_CHATTER = ["Heyyy, got any extra kind bud?", "Spare a dollar for a miracle?", "Love your energy, man. Got a smoke?", "Trading this crystal for a grilled cheese."];
const DEALER_CHATTER = ["Psst... need anything?", "You didn't see me.", "Got what you need. Ask around.", "..."];

const BOREDOM_EVENTS: BoredomEventDef[] = [
  {text:"You've been standing here 45 minutes. Buy a beer?",yesStats:{vibe:5,cash:-8},noStats:{vibe:-5}},
  {text:"Some rando won't stop talking to you. -8 vibe.",autoStats:{vibe:-8}},
  {text:"Soundcheck snippet is actually fire.",autoStats:{vibe:10},autoHeady:5},
  {text:"Security is eyeing you. Move around a bit?",yesMove:true,noSecurity:true},
];

const OPENER_SURPRISES: SurpriseEventDef[] = [
  {text:"Headliner member sits in for a song!",headyDelta:15,vibeDelta:0},
  {text:"Rare cover song — nobody expected this.",headyDelta:10,vibeDelta:10},
  {text:"The opener is way better than expected.",headyDelta:0,vibeDelta:20},
];

const HEADLINER_SURPRISES: SurpriseEventDef[] = [
  {text:"They opened with a song they haven't played in 10 years!",headyDelta:20,vibeDelta:0},
  {text:"The light show is absolutely incredible.",headyDelta:15,vibeDelta:0},
  {text:"BUST OUT! They played a song from 1993!",headyDelta:25,vibeDelta:0},
];

const WOOK_ENCOUNTERS: { text: string; effect: WookEffect }[] = [
  {text:"🧟 A wook asks to 'borrow' $10. You hesitate... they already have it.",effect:{cash:-10}},
  {text:"🧟 Wook grabs your lighter and vanishes into the crowd.",effect:{}},
  {text:"🧟 Wook bear hugs you for 3 minutes. You lose track of time.",effect:{steps:-8}},
  {text:"🧟 A wook offers unsolicited life advice. -10 vibe.",effect:{vibe:-10}},
  {text:"🧟 Wook asks for a sip of your water... and finishes it.",effect:{hydration:-20}},
  {text:"🧟 You spot the wook first and slip past. Found $6 they dropped.",effect:{cash:6}},
  {text:"🧟 Wook tries to trade you a crystal. You flip it to the next guy for $15.",effect:{cash:15,vibe:5}},
  {text:"🧟 You out-weird the wook. They back off, dropping a $10 bill.",effect:{cash:10}},
];

// The Rusty Nail doubles as the tutorial. The show clock is held until the player reaches the ZONE step.
const TUTORIAL_VENUE = "diveBar";
const TUT = { MOVE: 0, WATER: 1, BAR: 2, WOOK: 3, SECURITY: 4, ZONE: 5, SHOW: 6 };
const MENTOR = "Dusty";
const MENTOR_BAR_SPOT = { x: 2, y: 5 };
const TUTORIAL_STEPS: { objective: string; say: string[] }[] = [
  { objective: "Walk around with the arrow keys", say: [
    "🎪 Welcome to The Rusty Nail. Your first show!",
    `${MENTOR}: Name's ${MENTOR}. Been on tour since before you were born. Stick with me, kid.`,
    `${MENTOR}: Walk around with the arrow keys and get your legs under you.`,
  ]},
  { objective: "Drink at the water jug on the right wall (walk up to it, press Space)", say: [
    `${MENTOR}: Rule one: hydrate. You lose water with every step, and faster in a packed crowd.`,
    `${MENTOR}: Water jug's on the right wall. Walk up to it and hit Space.`,
  ]},
  { objective: "Buy something at the bar on the left wall (Space)", say: [
    `${MENTOR}: Atta kid. Your cash is up top.`,
    `${MENTOR}: Bar's on the left wall. Grab a burrito for energy or a beer for vibe.`,
  ]},
  { objective: "Hang out and mingle", say: [
    `${MENTOR}: Now go ahead and mingle. What could go wrong?`,
  ]},
  { objective: `Hold ${MENTOR}'s flask`, say: [
    `${MENTOR}: Heh. Now you know a valuable lesson about wooks. Dreads, beard, no shoes, big smile: keep your distance.`,
    `${MENTOR}: Here, hold my flask for a sec, kid. Gotta tie my shoe.`,
  ]},
  { objective: "Get into the orange glow in front of the stage", say: [
    `${MENTOR}: ...and that was MY flask. Now you know a valuable lesson about security. Clean pockets, and stay out of the red light.`,
    `${MENTOR}: Doors are open and the clock's running. Time passes as you move, and as you dance in the glow. Let's grab a spot up front. A few rows back is the sweet spot.`,
  ]},
  { objective: "Stand in the glow and dance until the band comes on", say: [
    `✨ ${MENTOR}: This is the vibe zone. Being here while a band plays earns HEADY points. That's what tonight's about.`,
    `${MENTOR}: Now just stand here and groove. The show clock keeps running while you dance in the glow.`,
  ]},
];
const TUTORIAL_DONE = [
  "🎸 The band's on! Stay in the glow to rack up Heady.",
  `${MENTOR}: Watch your water and your bladder. Bathrooms are on the right. I'll be at the bar. Go have the night of your life, kid.`,
];

type Layout = "desktop" | "portrait" | "landscape";
function getLayout(): Layout {
  const w = window.innerWidth, h = window.innerHeight;
  if (w >= 900 && h >= 640) return "desktop";
  return w > h ? "landscape" : "portrait";
}
// Progress survives reloads: rep (which unlocks venues), best Heady per venue, and crew names.
interface SaveData { rep: number; best: Record<string, number>; crew: string[]; xp: number; avatar?: string; bathroom?: string; outfit?: Outfit; wardrobe?: string[]; posters?: string[]; belt?: string[]; career?: Career; }
const SAVE_KEY = "fs-save-v1";
function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      return { rep: Number(d.rep) || 0, best: d.best && typeof d.best === "object" ? d.best : {}, crew: Array.isArray(d.crew) ? d.crew.slice(0, 4).map(String) : [], xp: Number(d.xp) || 0, avatar: typeof d.avatar === "string" ? d.avatar : undefined, bathroom: typeof d.bathroom === "string" ? d.bathroom : undefined, wardrobe: Array.isArray(d.wardrobe) ? cleanWardrobe(d.wardrobe) : undefined, posters: Array.isArray(d.posters) ? cleanPosters(d.posters) : undefined, belt: Array.isArray(d.belt) ? cleanBelt(d.belt) : undefined, career: d.career ? cleanCareer(d.career) : undefined, outfit: d.outfit && typeof d.outfit === "object" ? cleanOutfit(d.outfit, Array.isArray(d.wardrobe) ? cleanWardrobe(d.wardrobe) : []) : undefined };
    }
  } catch (e) { /* storage unavailable or corrupt */ }
  return { rep: 0, best: {}, crew: [], xp: 0 };
}
const BELT_SLOTS = 3;
/** The belt keeps three item kinds (ids) for one-key use. "" is an empty slot. */
function cleanBelt(raw: unknown): string[] {
  const out: string[] = [];
  for (let i = 0; i < BELT_SLOTS; i++) {
    const id = Array.isArray(raw) ? String(raw[i] ?? "") : "";
    out.push(ITEMS.some(it => it.id === id) ? id : "");
  }
  return out;
}
const INITIAL_SAVE = loadSave();

// A run in progress (3 nights / 3 days) is checkpointed at the start of each night, day and afters, so closing the tab loses nothing.
// Cleared runs leave a tombstone (cleared: true) so a synced device can't bring a finished run back.
const SAVE_TS_KEY = "fs-save-ts";
interface RunCheckpoint { v: 1; savedAt: number; run: RunState; key: string; carry: Carry | null; avatar: string; }
function readRawRun(): any { try { const r = localStorage.getItem(RUN_KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
function writeRawRun(d: unknown) { try { localStorage.setItem(RUN_KEY, JSON.stringify(d)); } catch (e) { /* storage unavailable */ } }
function readCheckpoint(): RunCheckpoint | null {
  const d = readRawRun();
  if (!d || d.cleared || d.v !== 1 || !d.run || !d.key) return null;
  const okKey = (VENUES as Record<string, unknown>)[d.key] && (RUNS[d.key] || isAftersKey(d.key));
  const r = d.run;
  if (!okKey || !RUNS[r.venue] || !(r.night >= 1 && r.night <= RUN_NIGHTS) || !Array.isArray(r.nightHeady) || !Array.isArray(r.aftersHeady)) return null;
  const c = d.carry;
  if (c !== null && !(c && c.stats && typeof c.stats.energy === "number" && Array.isArray(c.inventory))) return null;
  return d as RunCheckpoint;
}
const saveCheckpoint = (cp: Omit<RunCheckpoint, "v" | "savedAt">) => writeRawRun({ v: 1, savedAt: Date.now(), ...cp });
const clearCheckpoint = () => writeRawRun({ cleared: true, savedAt: Date.now() });
const checkpointLabel = (cp: RunCheckpoint) => {
  const home = (VENUES as Record<string, { name: string }>)[cp.run.venue].name;
  return `${home} · ${RUNS[cp.run.venue].unit} ${cp.run.night}${isAftersKey(cp.key) ? " afters" : ""}`;
};

// XP comes from each night's Heady score; every level unlocks a permanent perk.
const LEVELS: { xp: number; perk: string }[] = [
  { xp: 0, perk: "" },
  { xp: 60, perk: "Pocket Money: start each night with +$20" },
  { xp: 150, perk: "Prepared: start each night with a water bottle" },
  { xp: 280, perk: "Seasoned: +10% Heady" },
  { xp: 450, perk: "Iron Bladder: your bladder fills 15% slower" },
  { xp: 700, perk: "Crew Chief: crew calls recharge twice as fast" },
  { xp: 1000, perk: "Tour Legend: +20% Heady total" },
];
function levelFor(xp: number): number {
  let lv = 1;
  LEVELS.forEach((l, i) => { if (xp >= l.xp) lv = i + 1; });
  return lv;
}

// Rewrites keyboard instructions for touch players.
function toTouch(t: string): string {
  return t.replace(/the arrow keys \(or WASD\)/g, "the D-pad")
    .replace(/Space\/Enter to interact, I for inventory, P to pause/g, "A to interact, B for your bag, PAUSE to pause")
    .replace(/arrow keys/g, "D-pad")
    .replace(/hit Space/g, "tap A")
    .replace(/press Space/g, "tap A")
    .replace(/\(Space\)/g, "(A)");
}
const IS_TOUCH = typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

const pf = `@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');`;

interface ItemEffect { hydration?: number; energy?: number; vibe?: number; cash?: number; }
interface Item { id: string; name: string; emoji: string; risk: number; riskLabel: string; weight: number; effect: ItemEffect; price: number; desc: string; uid?: number; /** Secretly not what the dealer said it was. */ bunk?: boolean; }
type Dir = "right"|"left"|"down"|"up";
interface Guard { id: number; pathIdx: number; pathDir: number; x: number; y: number; path: number[][]; dir: Dir; }
interface Wook { id: number; x: number; y: number; }
interface Dealer { id: number; x: number; y: number; }
interface WookEffect { cash?: number; vibe?: number; hydration?: number; steps?: number; }
interface Stats { hydration: number; energy: number; vibe: number; cash: number; }
interface HomieOption { label: string; desc: string; effect: Partial<Stats>; log?: string; riskAdd?: Item; shield?: boolean; buzz?: number; }
type Modal =
  | { type: "security"; item: Item; newStrikes: number }
  | { type: "tile"; tile: number }
  | { type: "dealer"; dealer: Dealer }
  | { type: "homie"; homie: string; options: HomieOption[] }
  | { type: "pause" }
  | { type: "boredom"; idx: number }
  | { type: "porta" }
  | { type: "plan" }
  | { type: "choice"; emoji: string; title: string; text: string; color: string; choices: Choice[] };
// Afters decisions. cash/battery are requirements; act applies the outcome (and may open another choice).
interface Choice { label: string; hint?: string; cash?: number; battery?: number; act: () => void; }
interface Fx { hydration?: number; energy?: number; vibe?: number; cash?: number; heady?: number; buzz?: number; battery?: number; time?: number; to?: { x: number; y: number }; log?: string; story?: string; sfx?: Sfx; }
type VenueKey = keyof typeof VENUES;
type VenueData = typeof VENUES[VenueKey] & { key: VenueKey };
type AvatarData = typeof AVATARS[number];
const BATHROOM_STYLES: { id: BathroomStyle; emoji: string; name: string; desc: string }[] = [
  { id: "mix", emoji: "🔀", name: "MIX IT UP", desc: "It depends on the day. Either way each visit is different" },
  { id: "stand", emoji: "🧍", name: "STAND UP", desc: "The aiming game: quicker, but harder to keep steady" },
  { id: "sit", emoji: "🪑", name: "SIT DOWN", desc: "Steadier aim, but it takes longer and the seat is a gamble" },
];

function btnStyle(color: string, textColor?: string) {
  return {
    background:"transparent", border:`2px solid ${color}`, color:textColor||color,
    padding:"10px 20px", fontSize:8, fontFamily:"'Press Start 2P',monospace",
    cursor:"pointer", width:"100%", marginBottom:2,
  };
}

// Patrol routes are written as waypoints; guards walk them one tile at a time.
function expandPath(path: number[][]): number[][] {
  const out: number[][] = [];
  path.forEach(([wx, wy]) => {
    if (!out.length) { out.push([wx, wy]); return; }
    let [x, y] = out[out.length - 1];
    while (x !== wx) { x += Math.sign(wx - x); out.push([x, y]); }
    while (y !== wy) { y += Math.sign(wy - y); out.push([x, y]); }
  });
  return out.length > 1 ? out : [path[0], path[0]];
}

function randomOpenTile(map: number[][]): { x: number; y: number } {
  for (let i = 0; i < 200; i++) {
    const x = 1 + Math.floor(Math.random() * (map[0].length - 2)), y = 1 + Math.floor(Math.random() * (map.length - 2));
    if (map[y][x] !== T.WALL) return { x, y };
  }
  return { x: 1, y: 1 };
}

function getConePositions(guard: Guard, map: number[][]) {
  const {x,y,dir} = guard;
  const coneLength = 3, coneWidth = 2;
  const cells = [];
  const deltas = {
    right: Array.from({length:coneLength},(_,i)=>Array.from({length:coneWidth*2+1},(_,j)=>({dx:i+1,dy:j-coneWidth}))).flat(),
    left:  Array.from({length:coneLength},(_,i)=>Array.from({length:coneWidth*2+1},(_,j)=>({dx:-(i+1),dy:j-coneWidth}))).flat(),
    down:  Array.from({length:coneLength},(_,i)=>Array.from({length:coneWidth*2+1},(_,j)=>({dx:j-coneWidth,dy:i+1}))).flat(),
    up:    Array.from({length:coneLength},(_,i)=>Array.from({length:coneWidth*2+1},(_,j)=>({dx:j-coneWidth,dy:-(i+1)}))).flat(),
  };
  for (const d of (deltas[dir]||[])) {
    const nx=x+d.dx, ny=y+d.dy;
    if (nx<0||nx>=map[0].length||ny<0||ny>=map.length) continue;
    if (map[ny][nx]===T.WALL) continue;
    const steps = Math.max(Math.abs(d.dx), Math.abs(d.dy));
    let blocked = false;
    for (let s=1; s<steps; s++) {
      const ix=Math.round(x+(d.dx/steps)*s), iy=Math.round(y+(d.dy/steps)*s);
      if (ix>=0&&ix<map[0].length&&iy>=0&&iy<map.length&&map[iy][ix]===T.WALL) { blocked=true; break; }
    }
    if (!blocked) cells.push({x:nx,y:ny});
  }
  return cells;
}

function getAdjacentTile(map: number[][], px: number, py: number) {
  const checks = [{x:px,y:py-1},{x:px,y:py+1},{x:px-1,y:py},{x:px+1,y:py}];
  for (const c of checks) {
    if (c.y>=0&&c.y<map.length&&c.x>=0&&c.x<map[0].length) {
      const t = map[c.y][c.x];
      if ([T.STAGE,T.VENDOR,T.WATER,T.TENT,T.PORTA,T.CROWD].includes(t)) return {tile:t,pos:c};
    }
  }
  return null;
}

function isAdjacentToDealer(px: number, py: number, dealers: Dealer[]) {
  for (const d of dealers) {
    if (Math.abs(d.x-px)<=1 && Math.abs(d.y-py)<=1 && !(d.x===px&&d.y===py)) return d;
  }
  return null;
}

function getTileActions(tile: number, key?: string | null): string[] {
  if(tile===T.WATER&&isFestDay(key)) return ["drink","shower","never_mind"];
  if(tile===T.STAGE) return ["watch","never_mind"];
  if(tile===T.VENDOR) return key===TUTORIAL_VENUE||isAftersKey(key)?["burrito","beer","never_mind"]:["burrito","beer","jobs","merch","never_mind"];
  if(tile===T.WATER) return ["drink","never_mind"];
  if(tile===T.TENT) return ["rest","never_mind"];
  if(tile===T.PORTA) return ["use","never_mind"];
  if(tile===T.CROWD) return ["push","never_mind"];
  return ["never_mind"];
}


function distToNearestStage(map: number[][], px: number, py: number): number {
  let minDist = 999;
  for (let r = 0; r < map.length; r++) {
    for (let c = 0; c < map[0].length; c++) {
      if (map[r][c] === T.STAGE) {
        const d = Math.abs(c - px) + Math.abs(r - py);
        if (d < minDist) minDist = d;
      }
    }
  }
  return minDist;
}

function calcPositionQuality(map: number[][], px: number, py: number, guards: Guard[]): number {
  const dist = distToNearestStage(map, px, py);
  let q = dist <= 1 ? 60 : dist <= 4 ? 100 : dist === 5 ? 75 : dist <= 8 ? 45 : 15;
  for (const g of guards) {
    if (Math.abs(g.x - px) + Math.abs(g.y - py) <= 3) { q -= 35; break; }
  }
  return Math.max(0, q);
}

export default function FestivalSurvivor() {
  const [screen, setScreen] = useState("title");
  const [travelKey, setTravelKey] = useState<VenueKey|null>(null);
  const tripRef = useRef<JourneyFx|null>(null);
  const startTravelRef = useRef<(k:VenueKey)=>void>(()=>{});
  const [avatar, setAvatar] = useState<AvatarData | null>(()=>AVATARS.find(a=>a.id===INITIAL_SAVE.avatar)||null);
  const [crew, setCrew] = useState<string[]>(INITIAL_SAVE.crew);
  // Optional: how your character handles a porta-john (picked on the avatar screen).
  const [bathroom, setBathroom] = useState<BathroomStyle>(()=>BATHROOM_STYLES.some(b=>b.id===INITIAL_SAVE.bathroom)?INITIAL_SAVE.bathroom as BathroomStyle:"mix");
  // Show outfit: head, top, feet and a trinket. Only the fancy venue has a dress code (Heady); festivals have loose themes (vibe).
  // Gear you own (the starter set for your character, then whatever vendors sell, trade or give you).
  const [wardrobe, setWardrobe] = useState<string[]>(()=>INITIAL_SAVE.wardrobe||(INITIAL_SAVE.avatar?startWardrobe(INITIAL_SAVE.avatar):[]));
  const [outfit, setOutfit] = useState<Outfit>(()=>INITIAL_SAVE.outfit||(INITIAL_SAVE.avatar&&START_OUTFIT[INITIAL_SAVE.avatar])||NAKED);
  const wardrobeRef = useRef(wardrobe); wardrobeRef.current=wardrobe;
  // Poster collection (bought and sold at merch booths).
  const [posters, setPosters] = useState<string[]>(()=>INITIAL_SAVE.posters||[]);
  const postersRef = useRef(posters); postersRef.current=posters;
  // The belt: three quick slots for the stuff you reach for (keys 1-2-3, or tap). New safe items pin themselves until you set it up yourself.
  const [belt, setBelt] = useState<string[]>(()=>cleanBelt(INITIAL_SAVE.belt));
  const beltRef = useRef(belt); beltRef.current=belt;
  // Career: what you've done over all your shows. Badges are worked out from this plus what you own right now.
  const [career, setCareer] = useState<Career>(()=>INITIAL_SAVE.career||emptyCareer());
  const careerRef = useRef(career); careerRef.current=career;
  // Tester feedback gets this attached, so a bug report says where it happened.
  setFeedbackContext(()=>({
    version:(process.env.REACT_APP_VERSION||"dev").slice(0,7), screen, venue:venue?.key||null, night:runRef.current?.night||null,
    steps:stepRef.current, stats:statsRef.current, strikes, level:levelRef.current, rep, avatar:avatarIdRef.current,
    recent:log.slice(0,5).map(l=>String(l).slice(0,120)),
    device:{w:window.innerWidth,h:window.innerHeight,layout:getLayout(),touch:IS_TOUCH,ua:navigator.userAgent.slice(0,160)},
  }));
  const [newBadges, setNewBadges] = useState<{emoji:string;name:string;tier:number}[]>([]);
  const beltCustomRef = useRef(!!INITIAL_SAVE.belt&&INITIAL_SAVE.belt.some(x=>x!==""));
  const [slotCursor, setSlotCursor] = useState(0);
  // Picking a different character puts you in their starter outfit (what you already own stays yours).
  const chooseAvatar = (av: typeof AVATARS[number]) => {
    if(avatarIdRef.current!==av.id||!wardrobeRef.current.length){
      setWardrobe(w=>{ const n=w.slice(); startWardrobe(av.id).forEach(id=>{ if(n.indexOf(id)<0) n.push(id); }); return n; });
      setOutfit(START_OUTFIT[av.id]||NAKED);
    }
    setAvatar(av);
  };
  const outfitRef = useRef(outfit); outfitRef.current=outfit;
  const [crewInput, setCrewInput] = useState(()=>[0,1,2,3].map(i=>INITIAL_SAVE.crew[i]??""));
  const [homieCooldown, setHomieCooldown] = useState(0);
  const [crewShield, setCrewShield] = useState(false);
  const [rep, setRep] = useState(INITIAL_SAVE.rep);
  const [xp, setXp] = useState(INITIAL_SAVE.xp);
  const level = levelFor(xp);
  const levelRef = useRef(level);
  levelRef.current = level;
  const [xpResult, setXpResult] = useState<{earned:number;levelUp:number|null}|null>(null);
  const xpAwardedRef = useRef(false);
  const awardXp = (earned: number) => {
    if(xpAwardedRef.current) return;
    xpAwardedRef.current=true;
    const before=levelFor(xp), after=levelFor(xp+earned);
    setXp(x=>x+earned);
    setXpResult({earned,levelUp:after>before?after:null});
  };
  const [bestHeady, setBestHeady] = useState<Record<string,number>>(INITIAL_SAVE.best);
  const [newBest, setNewBest] = useState(false);
  const [finalHeady, setFinalHeady] = useState(0);
  const wonRef = useRef(false);
  useEffect(()=>{
    try {
      const str=JSON.stringify({rep, best:bestHeady, crew, xp, avatar:avatar?.id, bathroom, outfit, wardrobe, posters, belt, career});
      if(localStorage.getItem(SAVE_KEY)!==str){ localStorage.setItem(SAVE_KEY,str); localStorage.setItem(SAVE_TS_KEY,String(Date.now())); }
    } catch(e) { /* storage unavailable */ }
  },[rep,bestHeady,crew,xp,avatar,bathroom,outfit,wardrobe,posters,belt,career]);
  const avatarIdRef = useRef(avatar?.id||"");
  if(avatar) avatarIdRef.current=avatar.id;
  const saveRef = useRef<CloudSave["save"]>({rep,best:bestHeady,crew,xp,avatar:avatar?.id,bathroom,outfit,wardrobe,posters,belt,career});
  saveRef.current={rep,best:bestHeady,crew,xp,avatar:avatar?.id,bathroom,outfit,wardrobe,posters,belt,career};

  // ── Online: run checkpoint, cloud sync and the leaderboard ──
  const [cp, setCp] = useState<RunCheckpoint | null>(readCheckpoint);
  const [syncEnabled, setSyncEnabled] = useState(syncOn);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMsg, setSyncMsg] = useState("");
  const [finalSteps, setFinalSteps] = useState(0);
  const [boardKey, setBoardKey] = useState<string | undefined>(undefined);
  const localCloud = (): CloudSave => ({ updatedAt: Number(localStorage.getItem(SAVE_TS_KEY))||0, save: saveRef.current, run: readRawRun() });
  const applyMerged = (m: CloudSave) => {
    const cur=saveRef.current, n=m.save;
    if(n.rep!==cur.rep) setRep(n.rep);
    if(n.xp!==cur.xp) setXp(n.xp);
    if(JSON.stringify(n.best)!==JSON.stringify(cur.best)) setBestHeady(n.best);
    if(JSON.stringify(n.crew)!==JSON.stringify(cur.crew)){ setCrew(n.crew); setCrewInput([0,1,2,3].map(i=>n.crew[i]??"")); }
    if(n.bathroom&&n.bathroom!==cur.bathroom&&BATHROOM_STYLES.some(b=>b.id===n.bathroom)) setBathroom(n.bathroom as BathroomStyle);
    if(n.belt){ const nb=cleanBelt(n.belt); if(JSON.stringify(nb)!==JSON.stringify(cur.belt||[])){ setBelt(nb); if(nb.some(x=>x!=="")) beltCustomRef.current=true; } }
    if(n.career&&JSON.stringify(cleanCareer(n.career))!==JSON.stringify(cur.career)) setCareer(cleanCareer(n.career));
    const np=cleanPosters(n.posters);
    if(JSON.stringify(np)!==JSON.stringify(cur.posters||[])) setPosters(np);
    const nw=cleanWardrobe(n.wardrobe);
    if(JSON.stringify(nw)!==JSON.stringify(cur.wardrobe||[])) setWardrobe(nw);
    if(n.outfit&&JSON.stringify(n.outfit)!==JSON.stringify(cur.outfit)) setOutfit(cleanOutfit(n.outfit,nw));
    if(n.avatar&&n.avatar!==cur.avatar){ const a=AVATARS.find(x=>x.id===n.avatar); if(a){ avatarIdRef.current=a.id; setAvatar(a); } }
    const rawNow=readRawRun();
    if(m.run&&JSON.stringify(m.run)!==JSON.stringify(rawNow)){ writeRawRun(m.run); setCp(readCheckpoint()); }
  };
  // Pull the cloud save, merge it with this device, and push the result back.
  const syncNow = async (adopt=false) => {
    const cloud=await pullSave(getPlayerCode());
    const merged=mergeSaves(localCloud(),cloud,adopt);
    applyMerged(merged);
    await pushSave(merged);
    return !!cloud;
  };
  const syncNowRef = useRef(syncNow);
  syncNowRef.current=syncNow;
  useEffect(()=>{ if(cloudEnabled&&syncOn()) syncNowRef.current().catch(()=>{}); },[]);
  useEffect(()=>{
    if(!cloudEnabled||!syncEnabled) return;
    const t=setTimeout(()=>{ (screen==="game"?pushSave(localCloud()):syncNowRef.current()).catch(()=>{}); },1500);
    return ()=>clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[rep,bestHeady,crew,xp,avatar,bathroom,outfit,wardrobe,posters,belt,screen,syncEnabled]);
  const turnOnSync = async () => {
    setSyncBusy(true); setSyncMsg("");
    try { await syncNow(false); setSyncOn(true); setSyncEnabled(true); setSyncMsg("✅ Sync is on. Your progress is saved online."); }
    catch(e:any) { setSyncMsg(e?.message||"Couldn't reach the server."); }
    setSyncBusy(false);
  };
  const adoptCode = async (code: string) => {
    setSyncBusy(true); setSyncMsg("");
    try {
      const cloud=await pullSave(code);
      if(!cloud||!(cloud as CloudSave).save){ setSyncMsg("No save found for that code. Check it and try again."); setSyncBusy(false); return; }
      setPlayerCode(code); setSyncOn(true); setSyncEnabled(true);
      const merged=mergeSaves(localCloud(),cloud,true);
      applyMerged(merged);
      await pushSave(merged);
      setSyncMsg("✅ Loaded! Your character, crew and progress match that save now.");
    } catch(e:any) { setSyncMsg(e?.message||"Couldn't reach the server."); }
    setSyncBusy(false);
  };
  const resumeRun = () => {
    const c=readCheckpoint(); if(!c) return;
    const av=AVATARS.find(a=>a.id===c.avatar)||avatar||AVATARS[0];
    avatarIdRef.current=av.id; setAvatar(av);
    setCrew(crewInput.filter(Boolean));
    runRef.current=c.run; setRun(c.run);
    goToVenue(c.key as VenueKey,c.carry||undefined);
  };
  const resumeRef = useRef(resumeRun);
  resumeRef.current=resumeRun;
  const [venue, setVenue] = useState<VenueData | null>(null);
  const isAfters = isAftersKey(venue?.key);
  // Strength (0-1, nearer the stage = stronger) of the heady zone on every tile, for the renderer to paint gold.
  const zoneGrid = useMemo(()=>{
    if(!venue) return null;
    return venue.map.map((row,y)=>row.map((t,x)=>{
      if(t===T.WALL||t===T.STAGE||!zoneAt(venue.map,venue.key,x,y)) return 0;
      return Math.max(0.15,1-distToNearestStage(venue.map,x,y)/6);
    }));
  },[venue]);
  // Small passive notes (found cash, bought a water) show in the corner and never stop the player or wait for a keypress.
  const [toasts, setToasts] = useState<{id:number;text:string}[]>([]);
  const toastIdRef = useRef(0);
  const toast = (text: string) => {
    const id=++toastIdRef.current;
    setToasts(t=>[...t,{id,text}].slice(-3));
    window.setTimeout(()=>setToasts(t=>t.filter(x=>x.id!==id)),3200);
  };

  // Rick's three-night run and the afters between nights.
  const [run, setRun] = useState<RunState | null>(null);
  const runRef = useRef<RunState | null>(null);
  runRef.current = run;
  const [battery, setBattery] = useState(100);
  const batteryRef = useRef(100);
  const [morning, setMorning] = useState<Morning | null>(null);
  const ticketRef = useRef<"none"|"in"|"left">("none");
  const storyRef = useRef<string[]>([]);
  const aftersDoneRef = useRef(false);
  const lastEncounterRef = useRef(0);
  const encountersSeenRef = useRef<Set<string>>(new Set());
  const headyBonusNextRef = useRef(0);
  const buzzRef = useRef(0);
  const inventoryRef = useRef<Item[]>([]);
  const myTentRef = useRef<{x:number;y:number;camp:string;color:string}|null>(null);
  const [tentPin, setTentPin] = useState<{x:number;y:number}|null>(null);
  const checkedTentsRef = useRef<Set<string>>(new Set());
  const wrongTentLinesRef = useRef<number[]>([]);
  const [playerPos, setPlayerPos] = useState({x:10,y:8});
  const [stats, setStats] = useState<Stats>({hydration:80,energy:80,vibe:60,cash:120});
  const [inventory, setInventory] = useState<Item[]>([]);
  const [strikes, setStrikes] = useState(0);
  const [steps, setSteps] = useState(0);
  const [setStreak, setSetStreak] = useState(0);
  const [guards, setGuards] = useState<Guard[]>([]);
  const [wooks, setWooks] = useState<Wook[]>([]);
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [modal, setModal] = useState<Modal | null>(null);
  const [showInventory, setShowInventory] = useState(false);
  const showInventoryRef = useRef(false);
  showInventoryRef.current = showInventory;
  const bagOpenedAtRef = useRef(0);
  if(showInventory&&!bagOpenedAtRef.current) bagOpenedAtRef.current=Date.now();
  if(!showInventory) bagOpenedAtRef.current=0;
  const [log, setLog] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const [modalCursor, setModalCursor] = useState(0);
  const [inventoryCursor, setInventoryCursor] = useState(0);
  const [bladder, setBladder] = useState(0);
  const [buzz, setBuzz] = useState(0);
  const fxRef = useRef<FxState>(blankFx());
  // Festival day: your plan, how long you watched each set, what's been reported, side quests, your tent, showers.
  const [plan, setPlan] = useState<number[]>([]);
  const planRef = useRef<number[]>([]);
  const watchedRef = useRef<Record<number, number>>({});
  const reportedRef = useRef<Set<number>>(new Set());
  const [planResult, setPlanResult] = useState<{ rows: { band: string; pct: number; caught: boolean }[]; caught: number; total: number; bonus: number } | null>(null);
  const lastQuestRef = useRef(0);
  const questsSeenRef = useRef<Set<string>>(new Set());
  const dayTentRef = useRef<{ x: number; y: number } | null>(null);
  const errandRef = useRef<{ idx: number; deadline: number; band: string; done: boolean } | null>(null);
  const errandAtRef = useRef(9999);
  // A side quest with a place to be and a clock: reach the yellow arrow before the deadline.
  interface QuestGoal { label: string; x: number; y: number; deadline: number; win: Fx; lose: Fx; done: boolean; }
  const questGoalRef = useRef<QuestGoal | null>(null);
  const [goalOn, setGoalOn] = useState(false);
  const [errandOn, setErrandOn] = useState(false);
  const [fresh, setFresh] = useState(100);
  const freshRef = useRef(100);
  const capWarnedRef = useRef(0);
  const blackoutRef = useRef<{ trip: boolean; drunk: boolean }>({ trip: false, drunk: false });
  const [fxNow, setFxNow] = useState<TripFx>(fxView(blankFx()));
  const lastFxLineRef = useRef(0);
  const [headyPoints, setHeadyPoints] = useState(0);
  const [currentPhase, setCurrentPhase] = useState<SetPhase | null>(null);
  const [arrivalStep, setArrivalStep] = useState<number | null>(null);
  const [inStageZone, setInStageZone] = useState(false);
  const [positionQuality, setPositionQuality] = useState(0);
  const gameRef = useRef<HTMLDivElement>(null);
  const vibeMilestonesRef = useRef<Set<number>>(new Set());
  const thirstWarnedRef = useRef<Set<number>>(new Set());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const animRef = useRef<AnimState>(createAnim());
  const renderDataRef = useRef<RenderData>({venueKey:null,map:null,playerPos:{x:10,y:8},guards:[],wooks:[],dealers:[],avatarId:"dreads",coneSet:new Set(),phase:null,phaseProgress:0,messages:[],messageSeq:0,paused:false,targets:[],mentor:null,bubbles:[],playerDancing:false});
  const stepRef = useRef(0);
  const posRef = useRef({x:10,y:8});
  const statsRef = useRef(stats);
  const headyPointsRef = useRef(0);
  const inStageZoneRef = useRef(false);
  const arrivalStepRef = useRef<number | null>(null);
  const currentPhaseRef = useRef<SetPhase | null>(null);
  const positionQualityRef = useRef(0);
  const stepsInPreShowZoneRef = useRef(0);
  const lastBoredomStepRef = useRef(0);
  const surpriseFiredRef = useRef<Set<number>>(new Set());
  // Festivals: index (into the venue's lineup) of the stage you're at.
  const stageIdxRef = useRef(0);
  const headlinerBonusAppliedRef = useRef(false);
  const crewShieldRef = useRef(false);
  const modalRef = useRef<Modal | null>(null);
  const securityCooldownRef = useRef(0);
  const logSeqRef = useRef(0);
  const nearDustyRef = useRef(false);
  // A message on screen waits for the player: it blocks walking and freezes guards, wooks and the show clock.
  const msgUp = () => messageShowing(animRef.current, logSeqRef.current);
  const nextMsg = () => { if(advanceMessage(animRef.current)) sfx("select"); };
  if(process.env.NODE_ENV!=="production") { (window as unknown as Record<string,unknown>).__fsMsg = msgUp; (window as unknown as Record<string,unknown>).__fsTent = () => myTentRef.current; (window as unknown as Record<string,unknown>).__fsPos = () => posRef.current; }
  const musicRef = useRef<Music | null>(null);
  const sfx = (n: Sfx) => musicRef.current?.sfx(n);
  const lastBumpRef = useRef(0);
  const lastMoveRef = useRef(0);
  const dancingUntilRef = useRef(0);
  const [bubbles, setBubbles] = useState<{id:number;x:number;y:number;text:string}[]>([]);
  const bubbleIdRef = useRef(0);
  const lastChatterRef = useRef(0);
  const addBubble = (x: number, y: number, text: string) => {
    const id = ++bubbleIdRef.current;
    setBubbles(b => [...b.slice(-1), {id,x,y,text}]);
    window.setTimeout(() => setBubbles(b => b.filter(x2 => x2.id !== id)), Math.min(7000, 2600 + text.length * 70));
  };
  // Take something: raises that effect's level. Mushrooms take a while to kick in.
  const dose = (k: FxKind, amt: number) => {
    const f=fxRef.current, e=f[k];
    if(k==="trip"&&e.level<5&&e.onset===0){ e.onset=TRIP_ONSET; addLog("🍄 You ate the mushrooms. Nothing's happening yet... give it a minute."); }
    e.level=Math.min(100,e.level+amt); e.peak=Math.max(e.peak,e.level);
    setFxNow(fxView(f));
  };
  // Thoughts float over your head as a bubble so they don't stop you walking.
  const fxThought = (lines: string[], emoji: string) => {
    if(Date.now()-lastFxLineRef.current<9000) return;
    lastFxLineRef.current=Date.now();
    addBubble(posRef.current.x,posRef.current.y,`${emoji} ${lines[Math.floor(Math.random()*lines.length)]}`);
  };
  // One step of the show clock: everything wears off a little; powder has a comedown.
  const tickFx = () => {
    const f=fxRef.current;
    FX_KINDS.forEach(k=>{
      const e=f[k];
      if(e.onset>0){ e.onset--; if(e.onset===0) addLog("🍄 ...oh. Oh, there it is. The ground is breathing."); return; }
      if(e.level<=0) return;
      e.level=Math.max(0,e.level-FX_INFO[k].decay);
      if(e.level===0){
        if(k==="roll"&&e.peak>=30){ setStats(p=>({...p,energy:Math.max(0,p.energy-20),vibe:Math.max(0,p.vibe-15)})); sfx("sad"); addLog("😩 The comedown hits. Everything is grey for a bit. -20 energy, -15 vibe"); }
        e.peak=0;
      }
    });
    // Way too much: a hard trip or a blackout eats a chunk of time.
    if(f.trip.onset===0&&f.trip.level>=85&&!blackoutRef.current.trip&&Math.random()<0.25){ blackoutRef.current.trip=true; window.setTimeout(()=>loseTime("trip"),200); }
    if(f.drunk.level>=90&&!blackoutRef.current.drunk&&Math.random()<0.25){ blackoutRef.current.drunk=true; window.setTimeout(()=>loseTime("drunk"),200); }
    if(f.trip.level<40) blackoutRef.current.trip=false;
    if(f.drunk.level<40) blackoutRef.current.drunk=false;
    const v=fxView(f);
    setFxNow(v);
    const strongest=FX_KINDS.filter(k=>v[k]>0.5).sort((a,b)=>v[b]-v[a])[0];
    if(strongest&&Math.random()<0.12) fxThought(strongest==="trip"?TRIP_LINES:strongest==="roll"?ROLL_LINES:strongest==="drunk"?DRUNK_LINES:CHILL_LINES,FX_INFO[strongest].emoji);
  };
  // Using something from the bag. Buying only puts it in the bag (security can find it there).
  const takeItem = (item: Item) => {
    setStats(p=>{const n={...p};if(item.effect.hydration)n.hydration=Math.max(0,Math.min(100,n.hydration+item.effect.hydration));if(item.effect.energy)n.energy=Math.max(0,Math.min(100,n.energy+item.effect.energy));if(item.effect.vibe)n.vibe=Math.max(0,Math.min(100,n.vibe+item.effect.vibe));return n;});
    const bd=ITEM_BLADDER[item.id]??0;
    if(bd) setBladder(b=>Math.max(0,Math.min(100,b+bd)));
    const bz=ITEM_BUZZ[item.id]??0; if(bz) setBuzz(b=>Math.min(100,b+bz));
    toast(`${item.emoji} Used ${item.name}`);
    if(item.bunk){ bunkOutcome(item); return; }
    const f=ITEM_FX[item.id]; if(f) dose(f[0],f[1]);
  };
  // Belt: use the first matching item from the bag without opening it.
  const beltUse = (slot: number) => {
    const id=beltRef.current[slot];
    if(!id) { toast(`🎒 Belt slot ${slot+1} is empty. Open the bag (I) and press ${slot+1} on an item.`); return; }
    const item=inventoryRef.current.filter(i=>i.id===id)[0];
    if(!item){ sfx("bump"); toast(`🎒 Out of ${ITEMS.filter(i=>i.id===id)[0]?.name??"that"}.`); return; }
    takeItem(item);
    setInventory(p=>{ const ix=p.findIndex(x=>x.uid===item.uid); return ix<0?p:p.slice(0,ix).concat(p.slice(ix+1)); });
  };
  // Pin (or unpin) the bag's selected kind to a belt slot.
  const beltPin = (slot: number, itemId: string) => {
    beltCustomRef.current=true;
    sfx("select");
    setBelt(b=>{
      const n=b.slice();
      if(n[slot]===itemId) n[slot]="";
      else { const other=n.indexOf(itemId); if(other>=0) n[other]=""; n[slot]=itemId; }
      return n;
    });
  };
  useEffect(()=>{
    if(beltCustomRef.current) return;
    const n=beltRef.current.slice(); let ch=false;
    inventory.forEach(it=>{ if(it.risk===0&&n.indexOf(it.id)<0){ const e=n.indexOf(""); if(e>=0){ n[e]=it.id; ch=true; } } });
    if(ch) setBelt(n);
  },[inventory]);
  if(process.env.NODE_ENV!=="production") (window as unknown as Record<string,unknown>).__fsToast = toast;
  if(process.env.NODE_ENV!=="production") (window as unknown as Record<string,unknown>).__fsGive = (id: string) => { const it=ITEMS.filter(i=>i.id===id)[0]; if(it) setInventory(p=>[...p,{...it,uid:Date.now()+Math.random()}]); };
  if(process.env.NODE_ENV!=="production") (window as unknown as Record<string,unknown>).__fsSet = (o: {stats?: Partial<Stats>; fresh?: number; steps?: number; heady?: number}) => { if(o.steps!==undefined){ stepRef.current=o.steps; setSteps(o.steps); } if(o.heady!==undefined){ headyPointsRef.current=o.heady; setHeadyPoints(o.heady); } if(o.stats){ const v=o.stats; setStats(p=>({...p,...v})); } if(o.fresh!==undefined){ freshRef.current=o.fresh; setFresh(o.fresh); } };
  if(process.env.NODE_ENV!=="production") (window as unknown as Record<string,unknown>).__fsState = () => ({ steps: stepRef.current, plan: planRef.current, watched: watchedRef.current, fresh: freshRef.current, errand: errandRef.current, tent: dayTentRef.current });
  if(process.env.NODE_ENV!=="production") (window as unknown as Record<string,unknown>).__fsFx = (k: FxKind, level: number) => { const e=fxRef.current[k]; e.level=level; e.onset=0; e.peak=level; setFxNow(fxView(fxRef.current)); };
  const streakRef = useRef(0);
  const [layout, setLayout] = useState<Layout>(()=>getLayout());
  const touchUiRef = useRef(false);
  touchUiRef.current = IS_TOUCH||layout!=="desktop";
  const ctlText = (t: string) => touchUiRef.current?toTouch(t):t;
  useEffect(()=>{
    const onResize=()=>setLayout(getLayout());
    window.addEventListener("resize",onResize);
    window.addEventListener("orientationchange",onResize);
    return ()=>{ window.removeEventListener("resize",onResize); window.removeEventListener("orientationchange",onResize); };
  },[]);
  const [tut, setTut] = useState<number | null>(null);
  const tutRef = useRef<number | null>(null);
  const tutMovesRef = useRef(0);
  const [mentorPos, setMentorPos] = useState<{x:number;y:number}|null>(null);
  // During the tutorial, guards and wooks stay put until their scripted lesson has played.
  const guardsAsleep = () => tutRef.current!==null&&tutRef.current<=TUT.SECURITY;
  const wooksAsleep = () => tutRef.current!==null&&tutRef.current<=TUT.WOOK;
  const wookCollisionOff = () => tutRef.current!==null&&tutRef.current<TUT.WOOK;

  useEffect(()=>{
    if(tutRef.current===TUT.ZONE&&inStageZone) advanceTut(TUT.ZONE);
  },[inStageZone,tut]);

  useEffect(()=>{
    const live=!!currentPhase&&currentPhase.headyMult>0;
    if(!live||tutRef.current===null||tutRef.current<TUT.ZONE) return;
    setTutStep(null);
    TUTORIAL_DONE.forEach(addLog);
  },[currentPhase,tut]);
  // A connected controller sends the same key events as the keyboard, to the game when it's up, otherwise to the page.
  const [padConnected, setPadConnected] = useState(false);
  useEffect(()=>startGamepad(()=>gameRef.current&&document.body.contains(gameRef.current)?gameRef.current:document.body,setPadConnected),[]);
  const [muted, setMuted] = useState(()=>{ try { return localStorage.getItem("fs-muted")==="1"; } catch(e) { return false; } });

  useEffect(()=>{
    musicRef.current?.setMuted(muted);
    try { localStorage.setItem("fs-muted",muted?"1":"0"); } catch(e) { /* storage unavailable */ }
  },[muted]);

  useEffect(()=>{
    const m=musicRef.current; if(!m) return;
    if(screen!=="game"){ m.setTrack(null); return; }
    m.setVenue(venue?.key??null);
    const live=!!currentPhase&&currentPhase.headyMult>0;
    if(isAftersKey(venue?.key)){ m.setTrack(live&&inStageZone?"opener":"preshow"); return; }
    m.setTrack(!live?"preshow":(currentPhase!.isHeadliner||currentPhase!.headyMult>=1)?"headliner":"opener");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[screen,currentPhase,inStageZone]);

  useEffect(()=>{
    musicRef.current?.setPaused(modal?.type==="pause");
    musicRef.current?.setMuffled(modal?.type==="porta");
  },[modal]);

  useEffect(()=>()=>{ musicRef.current?.dispose(); musicRef.current=null; },[]);

  // Dev-only shortcut for testing: localhost:3000/?afters (Rick's) or ?afters=bonnaroo jumps straight into the afters after night 1.
  useEffect(()=>{
    if(process.env.NODE_ENV==="production"||!/[?&]afters/.test(window.location.search)) return;
    setAvatar(AVATARS[0]);
    const which=(/[?&]afters=(\w+)/.exec(window.location.search)||[])[1]||"dicks";
    const home=RUNS[which]?which:"dicks";
    const r={venue:home,night:1,nightHeady:[50],aftersHeady:[]};
    runRef.current=r; setRun(r);
    initVenue(RUNS[home].afters as VenueKey,{stats:{hydration:60,energy:20,vibe:60,cash:150},inventory:[],buzz:20,battery:50,headyBonus:0});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  useEffect(()=>{
    if(screen==="gameover"||screen==="busted") awardXp(Math.round(headyPoints/2));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[screen]);

  useEffect(()=>{ statsRef.current=stats; },[stats]);
  useEffect(()=>{ buzzRef.current=buzz; },[buzz]);
  useEffect(()=>{ headyPointsRef.current=headyPoints; },[headyPoints]);
  useEffect(()=>{ inventoryRef.current=inventory; },[inventory]);
  useEffect(()=>{ posRef.current=playerPos; },[playerPos]);
  useEffect(()=>{ crewShieldRef.current=crewShield; },[crewShield]);
  useEffect(()=>{ modalRef.current=modal; },[modal]);
  useEffect(()=>{ setCursor(screen==="avatar"?Math.max(0,AVATARS.findIndex(a=>a.id===avatarIdRef.current)):0); },[screen]);
  useEffect(()=>{ setModalCursor(0); },[modal]);
  useEffect(()=>{ setInventoryCursor(0); },[showInventory]);

  // Festivals: what every stage is doing, indexed like the renderer's stage regions.
  const stageShows = (key: string, map: number[][], step: number): StageShow[]|undefined => {
    const lineup=lineupFor(key); if(!lineup) return undefined;
    const over=step>=nightEnd(key);
    const regions=stageRegions(map), at=lineupRegions(map,lineup);
    return regions.map(r=>{
      const i=at.indexOf(r); if(i<0) return {phase:null,progress:0,name:""};
      const ph=over?SHOW_OVER:stagePhase(lineup[i],i,step);
      const prog=ph.endStep>ph.startStep&&ph.endStep<9999?Math.max(0,Math.min(1,(step-ph.startStep)/(ph.endStep-ph.startStep))):1;
      return {phase:ph,progress:prog,name:lineup[i].name};
    });
  };
  const phaseProgressNow = () => currentPhase?Math.max(0,Math.min(1,(steps-currentPhase.startStep)/Math.max(1,currentPhase.endStep-currentPhase.startStep))):0;

  const venueKeyRef = useRef<string|null>(null);
  venueKeyRef.current = venue?venue.key:null;
  // Festival days: the clock runs in real time. It pauses while a window, the bag or a message is up.
  useEffect(()=>{
    if(screen!=="game"||!venue||!isFestDay(venue.key)) return;
    // Dev builds: ?fastday plays a whole festival day in about a minute and a half, for testing.
    const dayMs=process.env.NODE_ENV!=="production"&&/fastday/.test(window.location.search)?90000:FEST_DAY_MS;
    const tickMs=dayMs/nightEnd(venue.key);
    let acc=0, last=Date.now();
    const id=window.setInterval(()=>{
      const now=Date.now(), dt=now-last; last=now;
      if(modalRef.current||showInventoryRef.current||showOverRef.current||msgUp()) return;
      acc+=dt;
      if(acc>=tickMs){ acc-=tickMs; advanceClockRef.current(posRef.current.x,posRef.current.y); }
    },250);
    return ()=>window.clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[screen,venue]);
  // Standing still in the glow means you're dancing: the show clock keeps ticking about once a second.
  useEffect(()=>{
    if(screen!=="game") return;
    const id=window.setInterval(()=>{
      if(modalRef.current||showInventoryRef.current||showOverRef.current||msgUp()) return;
      if(tutRef.current!==null&&tutRef.current<TUT.ZONE) return;
      if(!inStageZoneRef.current||Date.now()-lastMoveRef.current<1000) return;
      dancingUntilRef.current=Date.now()+1600;
      if(!isFestDay(venueKeyRef.current)) advanceClockRef.current(posRef.current.x,posRef.current.y);
    },1100);
    return ()=>window.clearInterval(id);
  },[screen]);

  // Someone nearby says something now and then: dealers whisper, wooks mooch, guards grumble, fans react.
  useEffect(()=>{
    if(screen!=="game"||!venue||modal||tutRef.current!==null) return;
    const near=(o:{x:number;y:number},r:number)=>Math.abs(o.x-playerPos.x)+Math.abs(o.y-playerPos.y)<=r;
    const pick=(a:string[])=>a[Math.floor(Math.random()*a.length)];
    // Walking up to Dusty gets you a tip in the message box (once per visit), so you actually get to read it.
    const byDusty=!!mentorPos&&near(mentorPos,1);
    if(byDusty&&!nearDustyRef.current) addLog(`${MENTOR}: ${pick(MENTOR_TIPS)}`);
    nearDustyRef.current=byDusty;
    if(byDusty||msgUp()) return;
    if(Date.now()-lastChatterRef.current<2600) return;
    const d=dealers.find(o=>near(o,1)), w=wooks.find(o=>near(o,2)), g=guards.find(o=>near(o,2));
    let say: {x:number;y:number;text:string}|null=null;
    if(d&&Math.random()<0.35) say={x:d.x,y:d.y,text:pick(DEALER_CHATTER)};
    else if(w&&Math.random()<0.3) say={x:w.x,y:w.y,text:pick(WOOK_CHATTER)};
    else if(g&&Math.random()<0.2) say={x:g.x,y:g.y,text:pick(GUARD_CHATTER)};
    else if(Math.random()<0.09){
      const fans=visibleFanTiles(venue.map,currentPhase,phaseProgressNow(),stageShows(venue.key,venue.map,steps)).filter(f=>near(f,2)&&!(f.x===playerPos.x&&f.y===playerPos.y));
      if(fans.length){
        const f=fans[Math.floor(Math.random()*fans.length)];
        const live=!!currentPhase&&currentPhase.headyMult>0;
        const pool=stats.hydration<30?FAN_CHATTER.parched:bladder>75?FAN_CHATTER.potty:buzz>=70?FAN_CHATTER.cosmic
          :currentPhase===SHOW_OVER?FAN_CHATTER.over:live?FAN_CHATTER.live
          :currentPhase&&/break|changeover/i.test(currentPhase.name)?FAN_CHATTER.setbreak:FAN_CHATTER.preshow;
        say={x:f.x,y:f.y,text:pick(pool)};
      }
    }
    if(say){ lastChatterRef.current=Date.now(); addBubble(say.x,say.y,say.text); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[playerPos]);

  useEffect(()=>{
    const asleep=tut!==null&&tut<TUT.SECURITY;
    const cs=venue&&!asleep?new Set(guards.flatMap(g=>getConePositions(g,venue.map)).map(c=>`${c.x},${c.y}`)):new Set<string>();
    const targets:{x:number;y:number}[]=[];
    if(venue&&tut!==null){
      const want=tut===TUT.WATER?T.WATER:tut===TUT.BAR?T.VENDOR:-1;
      if(want>=0) venue.map.forEach((row,y)=>row.forEach((t,x)=>{ if(t===want) targets.push({x,y}); }));
      if(tut===TUT.SECURITY) guards.forEach(g=>targets.push({x:g.x,y:g.y}));
      if(tut===TUT.ZONE){
        let sx=0,n=0,maxY=0;
        venue.map.forEach((row,y)=>row.forEach((t,x)=>{ if(t===T.STAGE){ sx+=x; n++; maxY=Math.max(maxY,y); } }));
        if(n) targets.push({x:Math.round(sx/n),y:maxY+2});
      }
    }
    if(tentPin&&isFestAfters(venue?.key)) targets.push(tentPin);
    if(errandOn&&dayTentRef.current) targets.push(dayTentRef.current);
    if(goalOn&&questGoalRef.current) targets.push({x:questGoalRef.current.x,y:questGoalRef.current.y});
    const span=currentPhase?Math.max(1,currentPhase.endStep-currentPhase.startStep):1;
    renderDataRef.current={
      stages:venue?stageShows(venue.key,venue.map,steps):undefined,
      venueKey:venue?.key??null, map:venue?.map??null, playerPos, guards, wooks, dealers,
      avatarId:avatar?.id??"dreads", outfit, coneSet:cs, phase:currentPhase,
      phaseProgress:currentPhase?Math.max(0,Math.min(1,(steps-currentPhase.startStep)/span)):0,
      messages:log, messageSeq:logSeqRef.current, paused:modal?.type==="pause", targets, mentor:mentorPos, bubbles, playerDancing:Date.now()<dancingUntilRef.current,
      spots:spotsFor(venue?.key),
      toasts:toasts.map(t=>t.text),
      zone:zoneGrid?{grid:zoneGrid,inZone:inStageZone}:undefined,
      clock:isAftersKey(venue?.key)?aftersClock(steps):isFestDay(venue?.key)?festClock(steps):undefined,
      dawn:isAftersKey(venue?.key)?Math.max(0,Math.min(1,(steps-80)/45)):undefined,
      nextHint:touchUiRef.current?"TAP A":"SPACE",
      fx:fxNow,
    };
  },[venue,playerPos,guards,wooks,dealers,avatar,currentPhase,steps,log,modal,tut,mentorPos,bubbles,tentPin,fxNow,errandOn,goalOn,toasts,zoneGrid,inStageZone,outfit]);

  useEffect(()=>{
    if(screen!=="game"){ cancelAnimationFrame(rafRef.current); return; }
    const canvas=canvasRef.current; if(!canvas) return;
    const ctx=canvas.getContext("2d"); if(!ctx) return;
    const loop=()=>{
      drawFrame(ctx,renderDataRef.current,animRef.current);
      rafRef.current=requestAnimationFrame(loop);
    };
    rafRef.current=requestAnimationFrame(loop);
    return()=>cancelAnimationFrame(rafRef.current);
  },[screen,layout]);

  useEffect(()=>{
    if(screen==="game") return;
    const allVenues=(Object.entries(VENUES) as [VenueKey,typeof VENUES[VenueKey]][]).filter(([,v])=>v.tier<=4);
    const handleMenuKey=(e:KeyboardEvent)=>{
      const go=(s:string)=>{document.body.style.transition="opacity 0.2s linear";document.body.style.opacity="0";setTimeout(()=>{setScreen(s);document.body.style.opacity="1";},200);};
      const goVenue=(key:VenueKey)=>{document.body.style.transition="opacity 0.2s linear";document.body.style.opacity="0";setTimeout(()=>{initVenue(key);document.body.style.opacity="1";},200);};
      if(e.target instanceof HTMLInputElement) return;
      if(screen==="title"){
        if(e.key==="Enter"||e.key===" "){ e.preventDefault(); go("avatar"); }
        else if((e.key==="c"||e.key==="C")&&cp){ e.preventDefault(); resumeRef.current(); }
        else if((e.key==="l"||e.key==="L")&&cloudEnabled){ e.preventDefault(); go("leaderboard"); }
        else if((e.key==="s"||e.key==="S")&&cloudEnabled){ e.preventDefault(); go("sync"); }
      } else if(screen==="avatar"){
        if(e.key==="ArrowRight"||e.key==="d"){ e.preventDefault(); setCursor(c=>Math.min(AVATARS.length-1,c+1)); }
        else if(e.key==="ArrowLeft"||e.key==="a"){ e.preventDefault(); setCursor(c=>Math.max(0,c-1)); }
        else if(e.key==="Enter"||e.key===" "){ e.preventDefault(); chooseAvatar(AVATARS[cursor]); go("crew"); }
        else if(e.key==="ArrowDown"||e.key==="s"){ e.preventDefault(); setBathroom(b=>BATHROOM_STYLES[(BATHROOM_STYLES.findIndex(x=>x.id===b)+1)%BATHROOM_STYLES.length].id); }
        else if(e.key==="ArrowUp"||e.key==="w"){ e.preventDefault(); setBathroom(b=>BATHROOM_STYLES[(BATHROOM_STYLES.findIndex(x=>x.id===b)+BATHROOM_STYLES.length-1)%BATHROOM_STYLES.length].id); }
        else if(e.key==="Escape"){ go("title"); }
      } else if(screen==="crew"){
        if(e.key==="Escape") go("avatar");
        else if(e.key==="Enter"){ e.preventDefault(); setCrew(crewInput.filter(Boolean)); go("select"); }
      } else if(screen==="select"){
        const n=allVenues.length;
        if(e.key==="ArrowDown"||e.key==="s"){ e.preventDefault(); setCursor(c=>Math.min(n-1,c+1)); }
        else if(e.key==="ArrowUp"||e.key==="w"){ e.preventDefault(); setCursor(c=>Math.max(0,c-1)); }
        else if(e.key==="ArrowRight"||e.key==="d"){ e.preventDefault(); setCursor(c=>{ const t=allVenues[c][1].tier; const nx=allVenues.findIndex((v,i)=>i>c&&v[1].tier===t); return nx>=0?nx:Math.min(n-1,c+1); }); }
        else if(e.key==="ArrowLeft"||e.key==="a"){ e.preventDefault(); setCursor(c=>{ const t=allVenues[c][1].tier; for(let i=c-1;i>=0;i--){ if(allVenues[i][1].tier===t) return i; } return Math.max(0,c-1); }); }
        else if(e.key==="Enter"||e.key===" "){ e.preventDefault(); const[key,v]=allVenues[cursor]; if(rep>=TIER_REQ[v.tier]) startTravelRef.current(key); }
        else if(e.key==="o"||e.key==="O"){ e.preventDefault(); go("outfit"); }
        else if(e.key==="b"||e.key==="B"){ e.preventDefault(); go("badges"); }
        else if(e.key==="Escape") go("crew");
      } else if(screen==="outfit"){
        const slot=SLOTS[slotCursor].id;
        if(e.key==="ArrowDown"||e.key==="s"){ e.preventDefault(); setSlotCursor(c=>Math.min(SLOTS.length-1,c+1)); }
        else if(e.key==="ArrowUp"||e.key==="w"){ e.preventDefault(); setSlotCursor(c=>Math.max(0,c-1)); }
        else if(e.key==="ArrowRight"||e.key==="d"||e.key==="ArrowLeft"||e.key==="a"){
          e.preventDefault();
          const dir=(e.key==="ArrowRight"||e.key==="d")?1:-1;
          const list=itemsFor(slot).filter(i=>owns(wardrobe,i.id));
          const at=Math.max(0,list.findIndex(i=>i.id===outfit[slot]));
          const nx=list[(at+dir+list.length)%list.length];
          sfx("select"); setOutfit(o=>({...o,[slot]:nx.id}));
        }
        else if(e.key==="Enter"||e.key===" "||e.key==="Escape"){ e.preventDefault(); go("select"); }
      } else if(screen==="busted"||screen==="gameover"){
        if(e.key==="ArrowLeft"||e.key==="ArrowRight"){ e.preventDefault(); setCursor(c=>c===0?1:0); }
        else if(e.key==="Enter"||e.key===" "){ e.preventDefault(); if(cursor===0){ if(venue) goVenue((isAftersKey(venue.key)?runOfAfters(venue.key):venue.key) as VenueKey); } else go("select"); }
        else if(e.key==="Escape") go("select");
      } else if(screen==="win"){
        const r=runRef.current;
        if(r&&venue&&r.venue===venue.key&&r.night<RUN_NIGHTS){
          if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].indexOf(e.key)>=0){ e.preventDefault(); setCursor(c=>c===0?1:0); }
          else if(e.key==="Enter"||e.key===" "){ e.preventDefault(); if(cursor===0) hitTheAfters(); else skipTheAfters(); }
        } else if(e.key==="Enter"||e.key===" "||e.key==="Escape"){ e.preventDefault(); go("select"); }
      } else if(screen==="morning"){
        if(e.key==="Enter"||e.key===" "){ e.preventDefault(); startNextNight(); }
      }
    };
    window.addEventListener("keydown",handleMenuKey);
    return ()=>window.removeEventListener("keydown",handleMenuKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[screen,cursor,rep,venue,morning,cp,slotCursor,outfit,avatar,wardrobe]);

  const addLog = (msg: string) => { logSeqRef.current++; setLog(p=>[msg,...p].slice(0,5)); };
  const setTutStep = (n: number | null) => {
    tutRef.current=n; tutMovesRef.current=0; setTut(n);
    if(n===null) setMentorPos(m=>m?{...MENTOR_BAR_SPOT}:m);
  };
  // Runs fn after ms, then keeps waiting while paused or while the message box still has lines to show.
  const later = (fn: ()=>void, ms: number) => {
    window.setTimeout(()=>{ if(modalRef.current||!messagesIdle(animRef.current)) later(fn,400); else fn(); },ms);
  };
  const openSpotNear = (p: {x:number;y:number}, offsets: number[][]) => {
    for(const [dx,dy] of offsets){
      const x=p.x+dx, y=p.y+dy;
      if(venue&&x>0&&y>0&&x<venue.map[0].length-1&&y<venue.map.length-1&&venue.map[y][x]!==T.WALL) return {x,y};
    }
    return {x:p.x,y:p.y};
  };
  const startWookLesson = () => {
    later(()=>{
      if(tutRef.current!==TUT.WOOK) return;
      const s=openSpotNear(posRef.current,[[3,0],[-3,0],[0,3],[0,-3],[2,0],[-2,0],[0,2],[0,-2]]);
      setWooks(ws=>ws.map((w,i)=>i===0?{...w,x:s.x,y:s.y}:w));
      addLog("🧟 Someone with dreads down to their knees is shuffling your way...");
      later(()=>{
        if(tutRef.current!==TUT.WOOK) return;
        const q=posRef.current;
        setWooks(ws=>ws.map((w,i)=>i===0?{...w,x:q.x,y:q.y}:w));
      },2200);
    },1500);
  };
  const startSecurityLesson = () => {
    const flask=ITEMS.find(i=>i.id==="flask");
    if(flask) setInventory(inv=>[...inv,{...flask,uid:Date.now()}]);
    securityCooldownRef.current=Date.now()+60000;
    later(()=>{
      if(tutRef.current!==TUT.SECURITY) return;
      const p=posRef.current;
      const s=openSpotNear(p,[[2,0],[-2,0],[0,2],[0,-2],[1,0],[-1,0]]);
      const dir:Dir=s.x>p.x?"left":s.x<p.x?"right":s.y>p.y?"up":"down";
      setGuards(gs=>gs.map((g,i)=>i===0?{...g,x:s.x,y:s.y,dir}:g));
      addLog(`👮 "Evening. Mind if I check your pockets?"`);
      later(()=>{
        if(tutRef.current!==TUT.SECURITY) return;
        setInventory(inv=>inv.filter(i=>i.id!=="flask"));
        setStats(st=>({...st,cash:Math.max(0,st.cash-15)}));
        sfx("whistle");
        addLog("👮 Security found the flask. Confiscated, plus a $15 fine.");
        setGuards(gs=>gs.map(g=>({...g,pathIdx:0,pathDir:1,x:g.path[0][0],y:g.path[0][1]})));
        securityCooldownRef.current=Date.now()+5000;
        advanceTut(TUT.SECURITY);
      },3000);
    },2500);
  };
  const advanceTut = (from: number) => {
    if(tutRef.current!==from) return;
    const n=from+1;
    if(n<TUTORIAL_STEPS.length){
      setTutStep(n);
      TUTORIAL_STEPS[n].say.map(ctlText).forEach(addLog);
      if(n===TUT.WOOK) startWookLesson();
      if(n===TUT.SECURITY) startSecurityLesson();
    }
    else { setTutStep(null); TUTORIAL_DONE.forEach(addLog); }
  };
  const skipTutorial = () => {
    if(tutRef.current===null) return;
    setTutStep(null);
    securityCooldownRef.current=0;
    addLog(`Tutorial skipped. ${MENTOR} heads to the bar. Doors are open: get a good spot before the band comes on!`);
    gameRef.current?.focus();
  };

  const getMusic = () => {
    if(!musicRef.current) musicRef.current=new Music(muted);
    return musicRef.current;
  };

  const initVenue = (key: VenueKey, carry?: Carry) => {
    getMusic().unlock();
    if(RUNS[key]&&!carry){ const r={venue:key,night:1,nightHeady:[],aftersHeady:[]}; runRef.current=r; setRun(r); }
    else if(!RUNS[key]&&!isAftersKey(key)){ runRef.current=null; setRun(null); }
    // Campground afters: your tent is a random tent each night; you only remember the camp and the color.
    if(isFestAfters(key)){
      const tents:{x:number;y:number}[]=[];
      FEST_AFTERS_MAP.forEach((row,y)=>row.forEach((t,x)=>{ if(t===T.TENT) tents.push({x,y}); }));
      const mine=tents[Math.floor(Math.random()*tents.length)];
      myTentRef.current={...mine,camp:campAt(mine.x,mine.y),color:tentColor(mine.x,mine.y)};
    } else myTentRef.current=null;
    setTentPin(null);
    checkedTentsRef.current=new Set();
    wrongTentLinesRef.current=[];
    ticketRef.current="none";
    breakNoticeRef.current=false;
    storyRef.current=[];
    aftersDoneRef.current=false;
    lastEncounterRef.current=0;
    encountersSeenRef.current=new Set();
    headyBonusNextRef.current=0;
    batteryRef.current=carry?carry.battery:100;
    setBattery(batteryRef.current);
    wonRef.current=false;
    xpAwardedRef.current=false;
    setXpResult(null);
    setBubbles([]);
    showOverRef.current=false;
    const v = VENUES[key];
    setVenue({...v,key});
    setPlayerPos({...v.startPos});
    posRef.current={...v.startPos};
    const perkCash=levelRef.current>=2&&!isAftersKey(key)?20:0;
    // Walking out into the cold night air gives you a second wind, so a full show doesn't end the afters before it starts.
    const initStats=carry?{...carry.stats,cash:carry.stats.cash+perkCash,energy:isAftersKey(key)?Math.min(100,Math.max(40,carry.stats.energy+25)):carry.stats.energy}:{hydration:80,energy:80,vibe:60,cash:120+perkCash};
    if(!isAftersKey(key)&&(key as string)!==TUTORIAL_VENUE){
      const ob=outfitRef.current;
      const dv=themeCount(ob,key)*THEME_VIBE+(wearingMerch(ob,key)?MERCH_VIBE:0);
      if(dv) initStats.vibe=Math.max(0,Math.min(100,initStats.vibe+dv));
    }
    const trip=tripRef.current; tripRef.current=null;
    if(trip&&!carry&&!isAftersKey(key)){
      const cl=(n:number)=>Math.max(0,Math.min(100,n));
      initStats.cash=Math.max(0,initStats.cash+(trip.cash||0));
      initStats.energy=cl(initStats.energy+(trip.energy||0));
      initStats.hydration=cl(initStats.hydration+(trip.hydration||0));
      initStats.vibe=cl(initStats.vibe+(trip.vibe||0));
    }
    setStats(initStats);
    statsRef.current=initStats;
    const water=ITEMS.find(i=>i.id==="water");
    setInventory(carry?carry.inventory:levelRef.current>=3&&water?[{...water,uid:Date.now()}]:[]);
    setStrikes(0);
    // Overslept: the day (or night) has already started without you.
    const late=carry&&carry.lateStart?carry.lateStart:0;
    setSteps(late);
    stepRef.current=late;
    setSetStreak(0); streakRef.current=0;
    setHomieCooldown(0);
    setCrewShield(false);
    setBladder(trip&&!carry?Math.max(0,Math.min(100,trip.bladder||0)):0);
    setBuzz(carry?carry.buzz:0);
    fxRef.current=blankFx(); setFxNow(fxView(fxRef.current)); lastFxLineRef.current=0;
    blackoutRef.current={trip:false,drunk:false};
    planRef.current=[]; setPlan([]); watchedRef.current={}; reportedRef.current=new Set(); setPlanResult(null);
    lastQuestRef.current=0; questsSeenRef.current=new Set();
    errandRef.current=null; setErrandOn(false);
    questGoalRef.current=null; setGoalOn(false);
    const campRun=isFestDay(key)||isFestAfters(key);
    freshRef.current=campRun?(carry&&carry.fresh!==undefined?carry.fresh:100):100; setFresh(freshRef.current); capWarnedRef.current=0;
    if(isFestDay(key)){
      const tents:{x:number;y:number}[]=[];
      VENUES[key].map.forEach((row,y)=>row.forEach((t,x)=>{ if(t===T.TENT) tents.push({x,y}); }));
      dayTentRef.current=tents.length?tents[Math.floor(Math.random()*tents.length)]:null;
      errandAtRef.current=25+Math.floor(Math.random()*Math.max(10,nightEnd(key)-110));
    } else { dayTentRef.current=null; errandAtRef.current=9999; }
    vibeMilestonesRef.current=new Set();
    thirstWarnedRef.current=new Set();
    const startHeady=carry&&!isAftersKey(key)?carry.headyBonus:0;
    setHeadyPoints(startHeady); headyPointsRef.current=startHeady;
    setCurrentPhase(null); currentPhaseRef.current=null;
    setArrivalStep(null); arrivalStepRef.current=null;
    setInStageZone(false); inStageZoneRef.current=false;
    setPositionQuality(0); positionQualityRef.current=0;
    stepsInPreShowZoneRef.current=0;
    lastBoredomStepRef.current=0;
    surpriseFiredRef.current=new Set();
    stageIdxRef.current=0;
    headlinerBonusAppliedRef.current=false;
    setModal(null);
    setShowInventory(false);
    if(key===TUTORIAL_VENUE){
      setTutStep(TUT.MOVE);
      setMentorPos({x:v.startPos.x+1,y:v.startPos.y});
      const say=TUTORIAL_STEPS[TUT.MOVE].say;
      logSeqRef.current+=say.length;
      setLog(say.map(ctlText).reverse());
    } else if(key===AFTERS_KEY){
      setTutStep(null);
      setMentorPos(null);
      const say=[
        "🌙 Midnight. The house lights are up, but the night isn't over.",
        "😤 The cold air hits you and you get a second wind. Energy up!",
        "Get back to YOUR HOTEL (bottom right) before sunrise at 6:15 AM. Walk into doors and signs to go in.",
        "The late-night at THE LOW END starts at 1:30. Watch your phone battery: no battery, no rides.",
      ];
      logSeqRef.current+=say.length;
      setLog(say.slice().reverse());
    } else if(isFestAfters(key)){
      setTutStep(null);
      setMentorPos(null);
      const t=myTentRef.current!;
      const say=[
        "🌙 Midnight. The main stage is dark, but the campground is just getting started.",
        "😤 The cool night air hits you and you get a second wind. Energy up!",
        `⛺ Find YOUR TENT before sunrise at 6:15. All you remember: CAMP ${t.camp}, the ${t.color.toUpperCase()} one.`,
        "Walk into a tent to check if it's yours. Walk into signs and campfires to visit them.",
        "The late-night stage starts at 1:15, and there's a sunrise set if you can last that long.",
      ];
      logSeqRef.current+=say.length;
      setLog(say.slice().reverse());
    } else {
      setTutStep(null);
      setMentorPos(null);
      const r=runRef.current;
      const first=r&&r.venue===key&&carry?`${v.emoji} ${RUNS[key].unit} ${r.night} of ${RUN_NIGHTS} at ${v.name}. Running on ${Math.round(initStats.energy)}% energy and $${initStats.cash}.`:`🎪 Welcome to ${v.name}!`;
      const say=[first,ctlText(`Walk with the arrow keys. Space/Enter to interact, I for inventory, P to pause.`)];
      if(lineupFor(key)) say.push(`🗓️ The clock runs in real time today, 2 PM to close. Catch at least half of a set to count it. Your plan is in the ${getLayout()==="desktop"?"LINEUP panel":"strip under the screen"}.`);
      if(late>0) say.push(isFestDay(key)?`😴 You overslept. It's already ${festClock(late)}.`:"😴 You overslept and showed up late.");
      if(isFestDay(key)&&dayTentRef.current) say.push("⛺ Your tent is in the campground. Your crew might need something from it later.");
      if(!isAftersKey(key)&&(key as string)!==TUTORIAL_VENUE){
        const ob=outfitRef.current, dc=DRESS_CODE[key], th=DRESS_THEME[key];
        if(dc){ const mc=matchCount(ob,key); say.push(mc>0?`${STYLE_EMOJI[dc]} It's a fancy room. ${mc} dressy piece${mc>1?"s":""} on you: +${Math.round(MATCH_BONUS*mc*100)}% Heady.`:`${STYLE_EMOJI[dc]} It's a fancy room. Dressy pieces (button-up, loafers, beret...) add a little Heady in here.`); }
        if(th){ const tc=themeCount(ob,key); if(tc>0) say.push(`${STYLE_EMOJI[th.style]} The crowd's in a "${th.name}" mood and you fit in: +${tc*THEME_VIBE} vibe.`); }
        const wb=wornBand(ob); if(wb) say.push(`🎸 Wearing the ${wb} tee. Real fans are heady: +${Math.round(BAND_BONUS*100)}% Heady${(VENUES[key as VenueKey].bands as string[]).indexOf(wb)>=0?`, and double when ${wb} is on`:""}.`);
        if(wearingMerch(ob,key)) say.push(`🛍️ You're wearing the ${VENUES[key as VenueKey].name} tee to ${VENUES[key as VenueKey].name}. Custy. The regulars clock you. ${MERCH_VIBE} vibe.`);
      }
      if(key==="dicks") say.push(ctlText("🛍️ You're in the lot on Shakedown Alley. Out here, press Space to hustle for cash before you head in."));
      if(carry&&carry.headyBonus>0) say.push(`🎟️ That trade paid off: you start with +${carry.headyBonus} Heady.`);
      logSeqRef.current+=say.length;
      setLog(say.slice().reverse());
      if(isFestDay(key)){
        // Plan the day first: headliners are pre-picked.
        const pre=planRows(key).filter(r=>r.set.headliner&&r.set.end>late).map(r=>r.key);
        planRef.current=pre; setPlan(pre);
        setModalCursor(0);
        setModal({type:"plan"});
      }
    }
    setGuards(v.securityPaths.map((path,i)=>({
      id:i, pathIdx:0, pathDir:1,
      x:path[0][0], y:path[0][1], path:expandPath(path), dir:"right",
    })));
    const ws = Array.from({length:v.wookCount},(_,i)=>{
      let wx,wy;
      do { wx=1+Math.floor(Math.random()*(v.map[0].length-2)); wy=1+Math.floor(Math.random()*(v.map.length-2)); }
      while(v.map[wy][wx]===T.WALL);
      return {id:i,x:wx,y:wy};
    });
    setWooks(ws);
    setDealers(v.dealerPos.map((p,i)=>({...p,id:i})));
    if(runRef.current&&(RUNS[key]||isAftersKey(key))){ saveCheckpoint({run:runRef.current,key,carry:carry||null,avatar:avatarIdRef.current}); setCp(readCheckpoint()); }
    setScreen("game");
  };

  // Guard patrol
  useEffect(()=>{
    if(screen!=="game"||!venue) return;
    const tick = setInterval(()=>{
      if(modalRef.current||guardsAsleep()||msgUp()) return;
      setGuards(prev=>prev.map(g=>{
        const path=g.path;
        let pathDir=g.pathDir;
        let ni=g.pathIdx+pathDir;
        if(ni>=path.length||ni<0){ pathDir=-pathDir; ni=g.pathIdx+pathDir; }
        const [nx,ny]=path[Math.max(0,Math.min(path.length-1,ni))];
        const dx=nx-g.x, dy=ny-g.y;
        const dir:Dir=dx>0?"right":dx<0?"left":dy>0?"down":dy<0?"up":g.dir;
        return {...g,pathIdx:Math.max(0,Math.min(path.length-1,ni)),pathDir,x:nx,y:ny,dir};
      }));
    },600);
    return ()=>clearInterval(tick);
  },[screen,venue]);

  // Wook wander
  useEffect(()=>{
    if(screen!=="game"||!venue) return;
    const tick = setInterval(()=>{
      if(modalRef.current||wooksAsleep()||msgUp()) return;
      setWooks(prev=>prev.map(w=>{
        const dirs=[{dx:0,dy:0},{dx:1,dy:0},{dx:-1,dy:0},{dx:0,dy:1},{dx:0,dy:-1}];
        const d=dirs[Math.floor(Math.random()*dirs.length)];
        const nx=w.x+d.dx, ny=w.y+d.dy;
        if(nx<1||nx>=venue.map[0].length-1||ny<1||ny>=venue.map.length-1) return w;
        if(venue.map[ny][nx]===T.WALL) return w;
        return {...w,x:nx,y:ny};
      }));
    },900);
    return ()=>clearInterval(tick);
  },[screen,venue]);

  // Guard cone check
  useEffect(()=>{
    if(screen!=="game"||!venue||modal||guardsAsleep()) return;
    for(const g of guards){
      const cone=getConePositions(g,venue.map);
      if(cone.some(c=>c.x===playerPos.x&&c.y===playerPos.y)){
        handleSecurityCheck(g);
        return;
      }
    }
  },[guards,playerPos]);

  // Wook collision
  useEffect(()=>{
    if(screen!=="game"||!venue||modal||wookCollisionOff()) return;
    for(const w of wooks){
      if(w.x===playerPos.x&&w.y===playerPos.y){
        if(tutRef.current===TUT.WOOK){
          sfx("wook");
          setStats(p=>({...p,cash:Math.max(0,p.cash-6),vibe:Math.max(0,p.vibe-5)}));
          addLog(`🧟 "Heyyy maaan, can I bum a smoke?" He wanders off with half your pack of cigarettes. -$6, -5 vibe`);
          setWooks(prev=>prev.map(wk=>wk.id===w.id?{...wk,x:17,y:8}:wk));
          advanceTut(TUT.WOOK);
          return;
        }
        if(crewShield){
          setCrewShield(false);
          addLog("🛡️ Your crew blocked the wook! Shield used up.");
          setWooks(prev=>prev.map(wk=>wk.id===w.id?{...wk,...randomOpenTile(venue.map)}:wk));
          return;
        }
        const resist=avatar?.id==="hippie"&&Math.random()<0.2;
        if(!resist){
          const enc=WOOK_ENCOUNTERS[Math.floor(Math.random()*WOOK_ENCOUNTERS.length)];
          sfx("wook");
          setStats(p=>{
            const n={...p};
            if(enc.effect.cash) n.cash=Math.max(0,n.cash+enc.effect.cash);
            if(enc.effect.vibe) n.vibe=Math.max(0,Math.min(100,n.vibe+enc.effect.vibe));
            if(enc.effect.hydration) n.hydration=Math.max(0,Math.min(100,n.hydration+enc.effect.hydration));
            return n;
          });
          if(enc.effect.steps) stepRef.current=Math.max(0,stepRef.current+enc.effect.steps);
          addLog(enc.text);
        }
        setWooks(prev=>prev.map(wk=>wk.id===w.id?{...wk,...randomOpenTile(venue.map)}:wk));
        return;
      }
    }
  },[wooks,playerPos]);

  const handleSecurityCheck = (guard?: Guard) => {
    if(modal||Date.now()<securityCooldownRef.current) return;
    securityCooldownRef.current=Date.now()+6000;
    const redItems=inventory.filter(i=>i.risk===2);
    const yellowItems=inventory.filter(i=>i.risk===1);
    if(redItems.length>0){
      const newStrikes=strikes+1;
      setStrikes(newStrikes);
      sfx("whistle");
      setModal({type:"security",item:redItems[0],newStrikes});
    } else if(yellowItems.length>0){
      const item=yellowItems[0];
      setInventory(p=>p.filter(i=>i.id!==item.id));
      setStats(p=>({...p,cash:Math.max(0,p.cash-30)}));
      sfx("whistle");
      addLog(`👮 Security found your ${item.name}. Confiscated, $30 fine.`);
    } else {
      // Nothing found: just a passing remark, so it doesn't stop the game like a message would.
      if(guard) addBubble(guard.x,guard.y,"👮 You're clean. Move along.");
      else addLog("👮 Security looked you over. You're clean.");
    }
  };

  const callHomies = () => {
    if(homieCooldown>0||stats.vibe<60) return;
    if(runRef.current){
      if(batteryRef.current<=0){ sfx("bump"); addLog("📵 Your phone is dead. No calling the crew."); return; }
      changeBattery(-4);
    }
    const names=crew.filter(Boolean);
    const homie=names.length>0?names[Math.floor(Math.random()*names.length)]:"Your homie";
    const vibe=stats.vibe;
    const options = [];
    options.push(
      {label:"🌯 Veggie burrito",desc:`${homie} appears with a burrito`,effect:{energy:25},log:`🌯 ${homie} came through with a veggie burrito! +25 energy`},
      {label:"💧 Waters",desc:`${homie} hands you cold waters`,effect:{hydration:35},log:`💧 ${homie} handed you ice cold waters! +35 hydration`},
      {label:"🍺 Beer",desc:`${homie} grabs you a cold one`,effect:{vibe:10,hydration:-8},buzz:12,log:`🍺 ${homie} brought beers! +10 vibe`},
    );
    if(vibe>=75) options.push(
      {label:"🥤 Electrolytes",desc:`${homie} drops off the good stuff`,effect:{hydration:40,energy:15},log:`🥤 ${homie} dropped off electrolytes! +40 hydration +15 energy`},
      {label:"🌿 Herbal boost",desc:`${homie} hooks it up`,effect:{},riskAdd:{id:"herbs",name:"Herbal Supplements",emoji:"🌿",risk:1,riskLabel:"🟡",weight:1,effect:{vibe:25,energy:10},price:20,desc:"All natural"},log:`🌿 ${homie} hooked it up.`},
      {label:"🛡️ Crew shield",desc:`${homie} has your back`,effect:{},shield:true,log:`🛡️ ${homie} is watching your back! Next wook blocked.`},
    );
    if(vibe>=90) options.push(
      {label:"🍄 The good stuff",desc:`${homie} whispers "trust me"`,effect:{},riskAdd:{id:"shrooms",name:"Magic Mushrooms",emoji:"🍄",risk:2,riskLabel:"🔴",weight:1,effect:{vibe:50,energy:-10},price:40,desc:"For the journey"},log:`🍄 ${homie} came through with the GOOD stuff.`},
      {label:"✨ Full send",desc:`${homie} + the whole crew show up`,effect:{vibe:25,energy:20,hydration:25},log:`✨ The whole crew rallied! Full stat boost.`},
    );
    sfx("phone");
    setModal({type:"homie",homie,options});
    setHomieCooldown(levelRef.current>=6?10:20);
  };

  const resolveHomie = (option: HomieOption) => {
    if(option.buzz){ const bz=option.buzz; setBuzz(b=>Math.min(100,b+bz)); dose("drunk",bz*1.6); }
    if(option.effect&&Object.keys(option.effect).length>0){
      setStats(p=>{
        const n={...p} as Record<string,number>;
        (Object.entries(option.effect) as [string,number][]).forEach(([k,v])=>{ n[k]=Math.max(0,Math.min(k==="cash"?9999:100,(n[k]||0)+v)); });
        return n as unknown as Stats;
      });
    }
    if(option.riskAdd){
      const riskAdd=option.riskAdd;
      if(inventory.length<8){
        setInventory(p=>[...p,{...riskAdd,uid:Date.now()+Math.random()}]);
      } else {
        toast("🎒 Inventory full — couldn't take it!");
      }
    }
    if(option.shield) setCrewShield(true);
    if(option.log) addLog(option.log);
    setModal(null);
  };

  useEffect(()=>{
    if(homieCooldown>0) setHomieCooldown(p=>Math.max(0,p-1));
  },[steps]);

  const handleKey = useCallback((e:{key:string;preventDefault:()=>void})=>{
    getMusic().unlock();
    if(modal?.type==="porta") return;
    if(e.key==="m"||e.key==="M"){ setMuted(m=>!m); return; }
    if(e.key==="i"||e.key==="I"){ setShowInventory(p=>!p); return; }
    if(e.key==="p"||e.key==="P"){
      if(modal?.type==="pause") setModal(null);
      else if(!modal) setModal({type:"pause"});
      return;
    }
    if(e.key==="Escape"){
      if(modal?.type==="plan"){ confirmPlan(); return; }
      if(modal&&(modal.type==="tile"||modal.type==="dealer"||modal.type==="homie"||modal.type==="pause"||modal.type==="choice")){ setModal(null); return; }
      if(showInventory){ setShowInventory(false); return; }
      return;
    }
    if(!modal&&!showInventory&&!msgUp()&&(e.key==="1"||e.key==="2"||e.key==="3")){ beltUse(Number(e.key)-1); return; }
    if(!modal&&!showInventory&&msgUp()){
      const blocked=["Enter"," ","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","w","a","s","d"];
      if(blocked.indexOf(e.key)>=0){ e.preventDefault(); if(e.key==="Enter"||e.key===" ") nextMsg(); }
      return;
    }
    if(e.key==="Enter"||e.key===" "){
      e.preventDefault();
      if(modal){
        if(modal.type==="choice"){
          const c=modal.choices[modalCursor];
          if(c) pickChoice(c);
        } else if(modal.type==="plan"&&venue){
          const rows=planRows(venue.key);
          if(modalCursor<rows.length) togglePlan(rows[modalCursor].key); else confirmPlan();
        } else if(modal.type==="tile"){
          const actions=getTileActions(modal.tile,venue?.key);
          const action=actions[modalCursor]||"never_mind";
          if(action==="never_mind") setModal(null);
          else handleTileInteract(action);
        } else if(modal.type==="dealer"&&venue){
          const buyItems=VENUE_ITEMS[venue.key as keyof typeof VENUE_ITEMS]||[];
          if(modalCursor<buyItems.length) handleBuyItem(buyItems[modalCursor]);
          else if(modalCursor<buyItems.length+inventory.length) handleSellItem(inventory[modalCursor-buyItems.length]);
          else setModal(null);
        } else if(modal.type==="homie"){
          if(modalCursor>=modal.options.length) setModal(null);
          else resolveHomie(modal.options[modalCursor]);
        } else if(modal.type==="boredom"){
          const ev=BOREDOM_EVENTS[modal.idx];
          if(ev.yesStats||ev.yesMove||ev.noSecurity){
            if(modalCursor===0){
              if(ev.yesStats){setStats(p=>{const n={...p} as Record<string,number>;(Object.entries(ev.yesStats!) as [string,number][]).forEach(([k,v])=>{n[k]=Math.max(0,Math.min(k==="cash"?9999:100,(n[k]||0)+v));});return n as unknown as Stats;});}
              if(ev.yesMove&&venue){setPlayerPos(p=>({...p,y:venue.map[Math.min(venue.map.length-1,p.y+1)][p.x]===T.WALL?p.y:p.y+1}));addLog("🚶 You moved back a bit.");}
            } else {
              if(ev.noStats){setStats(p=>{const n={...p} as Record<string,number>;(Object.entries(ev.noStats!) as [string,number][]).forEach(([k,v])=>{n[k]=Math.max(0,Math.min(k==="cash"?9999:100,(n[k]||0)+v));});return n as unknown as Stats;});}
              if(ev.noSecurity) handleSecurityCheck();
            }
            setModal(null);
          } else { resolveModal(); }
        } else {
          resolveModal();
        }
        return;
      }
      if(showInventory){
        // Enter / Space / A uses the highlighted item (the bag hint says "ENTER USE").
        const item=inventory[inventoryCursor];
        if(item){ takeItem(item); setInventory(p=>p.filter((_,j)=>j!==inventoryCursor)); setInventoryCursor(c=>Math.max(0,c-1)); }
        else setShowInventory(false);
        return;
      }
      if(venue){
        const adj=getAdjacentTile(venue.map,posRef.current.x,posRef.current.y);
        const adjDealer=isAdjacentToDealer(posRef.current.x,posRef.current.y,dealers);
        if(adjDealer){ setModal({type:"dealer",dealer:adjDealer}); return; }
        if(isFestAfters(venue.key)){
          // Check the tent you're facing first, Pokémon style.
          const fd={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[animRef.current.lastDir]||[0,1];
          const fx=posRef.current.x+fd[0], fy=posRef.current.y+fd[1];
          if(venue.map[fy]&&venue.map[fy][fx]===T.TENT){ openTent(fx,fy); return; }
          if(adj&&adj.tile===T.TENT){ openTent(adj.pos.x,adj.pos.y); return; }
        }
        if(adj){ setModal({type:"tile",tile:adj.tile}); return; }
        if(venue.key==="dicks"&&posRef.current.y>=SHAKEDOWN_ROW){ openShakedown(); return; }
      }
      return;
    }
    if(modal){
      if(e.key==="ArrowUp"||e.key==="w"){
        e.preventDefault(); sfx("select"); setModalCursor(c=>Math.max(0,c-1)); return;
      }
      if(e.key==="ArrowDown"||e.key==="s"){
        e.preventDefault();
        let max=0;
        if(modal.type==="tile") max=getTileActions(modal.tile,venue?.key).length-1;
        else if(modal.type==="dealer"&&venue) max=(VENUE_ITEMS[venue.key as keyof typeof VENUE_ITEMS]||[]).length+inventory.length;
        else if(modal.type==="homie") max=modal.options.length;
        else if(modal.type==="choice") max=modal.choices.length-1;
        else if(modal.type==="plan"&&venue) max=planRows(venue.key).length;
        else if(modal.type==="boredom"){const ev=BOREDOM_EVENTS[modal.idx];if(ev.yesStats||ev.yesMove||ev.noSecurity) max=1;}
        sfx("select"); setModalCursor(c=>Math.min(max,c+1)); return;
      }
      return;
    }
    if(showInventory){
      if((e.key==="1"||e.key==="2"||e.key==="3")&&inventory[inventoryCursor]){ e.preventDefault(); beltPin(Number(e.key)-1,inventory[inventoryCursor].id); return; }
      if(e.key==="ArrowUp"||e.key==="w"){ e.preventDefault(); setInventoryCursor(c=>Math.max(0,c-1)); return; }
      if(e.key==="ArrowDown"||e.key==="s"){ e.preventDefault(); setInventoryCursor(c=>Math.min(Math.max(0,inventory.length-1),c+1)); return; }
      if((e.key==="Enter"||e.key===" ")&&inventory.length>0){
        e.preventDefault();
        const item=inventory[inventoryCursor];
        if(item){
          takeItem(item);
          setInventory(p=>p.filter((_,j)=>j!==inventoryCursor));
          setInventoryCursor(c=>Math.max(0,c-1));
        }
        return;
      }
      return;
    }
    const dirs={
      ArrowUp:{dx:0,dy:-1},ArrowDown:{dx:0,dy:1},ArrowLeft:{dx:-1,dy:0},ArrowRight:{dx:1,dy:0},
      w:{dx:0,dy:-1},s:{dx:0,dy:1},a:{dx:-1,dy:0},d:{dx:1,dy:0},
    };
    let dir=dirs[e.key as keyof typeof dirs];
    if(!dir) return;
    e.preventDefault();
    // Drunk: sometimes your feet go somewhere else.
    const drunkNow=fxView(fxRef.current).drunk;
    if(drunkNow>0.4&&Math.random()<0.2*drunkNow){
      const side=Math.random()<0.5?1:-1;
      dir=dir.dx!==0?{dx:0,dy:side}:{dx:side,dy:0};
      fxThought(DRUNK_LINES,"🍺");
    }
    const dn:{[k:string]:Dir}={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",w:"up",s:"down",a:"left",d:"right"};
    if(dn[e.key]) animRef.current.lastDir=dn[e.key];
    // Side effects live outside state updaters so StrictMode's double-invoke can't count a step twice.
    const prev=posRef.current;
    const newX=prev.x+dir.dx, newY=prev.y+dir.dy;
    if(!venue||newX<0||newX>=venue.map[0].length||newY<0||newY>=venue.map.length) return;
    // In the campground afters, walking into a tent checks it (you can't just walk through people's tents).
    if(venue&&isFestAfters(venue.key)&&venue.map[newY][newX]===T.TENT){ sfx("select"); openTent(newX,newY); return; }
    if(!venue||venue.map[newY][newX]===T.WALL){
      const spot=venue?spotsFor(venue.key).find(sp=>sp.x===newX&&sp.y===newY):undefined;
      if(spot){ sfx("select"); openSpot(spot.id); return; }
      if(Date.now()-lastBumpRef.current>400){ lastBumpRef.current=Date.now(); sfx("bump"); }
      return;
    }
    posRef.current={x:newX,y:newY};
    setPlayerPos({x:newX,y:newY});
    lastMoveRef.current=Date.now();
    dancingUntilRef.current=0;
    if(isFestDay(venue.key)) trackZone(newX,newY); else advanceClock(newX,newY,true);
    // Grass cash find — ~2.5% chance per step on grass
    if(venue.map[newY][newX]===T.GRASS&&Math.random()<0.025){
      const found=1+Math.floor(Math.random()*5);
      setStats(p=>({...p,cash:p.cash+found}));
      sfx("coin");
      toast(`💵 Found $${found} crumpled in the grass!`);
    }
    if(tutRef.current!==null){
      setMentorPos({x:prev.x,y:prev.y});
      tutMovesRef.current++;
      if(tutRef.current===TUT.MOVE&&tutMovesRef.current>=4) advanceTut(TUT.MOVE);
    }
  },[modal,showInventory,venue,dealers,avatar,modalCursor,inventory,inventoryCursor]);

  // One tick of the show clock at (x, y): walking calls this, and so does dancing in place in the glow.
  const advanceClock = (newX: number, newY: number, walking=false) => {
    if(!venue) return;
      // Between sets (pre-show, set break) walking moves the show clock only every other step, so there's time to recharge and get back.
      const ph0=currentPhaseRef.current;
      const idleBreak=walking&&!isAftersKey(venue.key)&&tutRef.current===null&&!showOverRef.current&&!!ph0&&ph0.headyMult===0;
      let slowTick=false;
      if(idleBreak){
        breakFlipRef.current=!breakFlipRef.current; slowTick=breakFlipRef.current;
        if(!breakNoticeRef.current){ breakNoticeRef.current=true; toast("⏳ Between sets the clock crawls while you walk: go recharge, but be back before the next one. The timer's up in the corner."); }
      }
      const clockFrozen=(tutRef.current!==null&&tutRef.current<TUT.ZONE)||slowTick;
      const ns=clockFrozen?stepRef.current:stepRef.current+1;
      if(!clockFrozen){ stepRef.current=ns; setSteps(ns); }
      // Stage zone tracking
      const isInZone=zoneAt(venue.map,venue.key,newX,newY);
      setInStageZone(isInZone);
      inStageZoneRef.current=isInZone;
      if(isInZone&&arrivalStepRef.current===null&&!clockFrozen){
        setArrivalStep(ns);
        arrivalStepRef.current=ns;
      }
      const atStage=venue.map[newY][newX]===T.STAGE||venue.map[newY][newX]===T.CROWD;
      const next=atStage?streakRef.current+1:0;
      streakRef.current=next;
      setSetStreak(next);
      const mult=Math.min(5,1+Math.floor(next/4));
      const baseDrain=venue.heat>85?0.4:0.25;
      const crowdMult=atStage?1+Math.min(0.8,next/40):1;
      const showOver=showOverRef.current;
      const fv=fxView(fxRef.current);
      const hd=showOver?0:baseDrain*crowdMult*(1+0.5*fv.drunk+1.0*fv.roll);
      const ed=showOver?0:(avatar?.id==="raver"?0.15:0.2)*crowdMult*(1-0.5*fv.chill)-0.3*fv.roll;
      const vibeGain=atStage?0.1*mult*(1+0.5*fv.drunk):-0.05;
      if(!clockFrozen) tickFx();
      if(isFestDay(venue.key)&&!clockFrozen){
        // Count how long you've been in the glow of the set you're watching.
        const ph=currentPhaseRef.current;
        if(isInZone&&ph&&ph.headyMult>0&&ph.id!==undefined) watchedRef.current[ph.id]=(watchedRef.current[ph.id]||0)+1;
        if(!errandRef.current&&ns>=errandAtRef.current) startErrand(ns);
        errandDeadline(ns);
        goalDeadline(ns);
        if(ns-lastQuestRef.current>=18&&ns>=8&&!modalRef.current&&Math.random()<0.16){ lastQuestRef.current=ns; window.setTimeout(()=>{ if(!modalRef.current&&!showOverRef.current) dayQuestRef.current(); },300); }
      }
      if((isFestDay(venue.key)||isFestAfters(venue.key))&&!clockFrozen&&!showOver){
        const nf=Math.max(0,freshRef.current-(isFestDay(venue.key)?0.35:0.3));
        freshRef.current=nf; setFresh(nf);
      }
      setBuzz(b=>Math.max(0,b-0.25));
      if(runRef.current&&!clockFrozen){
        const filming=isInZone&&!!currentPhaseRef.current&&currentPhaseRef.current.headyMult>0;
        changeBattery(-(isAftersKey(venue.key)?0.25:0.14+(filming?0.12:0)));
      }
      if(isAftersKey(venue.key)&&!isInZone&&!(venue.key===AFTERS_KEY&&inClub(newX,newY))&&!modalRef.current&&ns-lastEncounterRef.current>=16&&Math.random()<0.2){
        lastEncounterRef.current=ns;
        window.setTimeout(()=>{ if(!modalRef.current&&!aftersDoneRef.current) randomEncounterRef.current(); },300);
      }
      setStats(p=>({
        ...p,
        hydration:Math.max(0,p.hydration-hd),
        energy:Math.max(0,Math.min(100,p.energy-ed)),
        vibe:Math.max(0,Math.min(100,p.vibe+vibeGain)),
      }));
      if(!clockFrozen&&venue.map[newY][newX]===T.STAGE&&ns%25<2){
        const sm=STAGE_MOMENTS[Math.floor(Math.random()*STAGE_MOMENTS.length)];
        toast(`${sm} +15 vibe`);
        setStats(p=>({...p,vibe:Math.min(100,p.vibe+15)}));
      }
  };
  // Walking on a festival day doesn't move the clock, but it still moves you in and out of the glow.
  const trackZone = (newX: number, newY: number) => {
    if(!venue) return;
    const isInZone=zoneAt(venue.map,venue.key,newX,newY);
    setInStageZone(isInZone); inStageZoneRef.current=isInZone;
    if(isInZone&&arrivalStepRef.current===null){ setArrivalStep(stepRef.current); arrivalStepRef.current=stepRef.current; }
    checkErrand(newX,newY);
    checkGoal(newX,newY);
  };
  const randomWalkable = (): {x:number;y:number}|null => {
    if(!venue) return null;
    const open:{x:number;y:number}[]=[];
    venue.map.forEach((row,y)=>row.forEach((t,x)=>{ if(WALKABLE.indexOf(t)>=0) open.push({x,y}); }));
    return open.length?open[Math.floor(Math.random()*open.length)]:null;
  };
  // Your crew needs something from your tent before a set.
  const startErrand = (ns: number) => {
    if(!venue||!dayTentRef.current) return;
    const next=planRows(venue.key).map(r=>r.set).filter(x=>x.start>=ns+12).sort((a,b)=>a.start-b.start)[0];
    if(!next) return;
    const idx=Math.floor(Math.random()*TENT_ERRANDS.length);
    errandRef.current={idx,deadline:next.start,band:next.band,done:false}; setErrandOn(true);
    sfx("phone");
    addLog(`📱 Your crew texts: "Grab the ${TENT_ERRANDS[idx].item} from the tent before ${next.band} at ${festClock(next.start)}!" Follow the yellow arrow.`);
  };
  const checkErrand = (x: number, y: number) => {
    const e=errandRef.current, t=dayTentRef.current;
    if(!e||e.done||!t||Math.abs(x-t.x)+Math.abs(y-t.y)>1) return;
    e.done=true; setErrandOn(false);
    const er=TENT_ERRANDS[e.idx];
    sfx("confirm");
    applyFx({...er.okFx,log:`⛺ Got the ${er.item}! ${er.ok}`});
  };
  const errandDeadline = (ns: number) => {
    const e=errandRef.current;
    if(!e||e.done||ns<e.deadline) return;
    e.done=true; setErrandOn(false);
    const er=TENT_ERRANDS[e.idx];
    sfx("sad");
    applyFx({...er.failFx,log:`⏰ ${e.band} is starting and you never grabbed the ${er.item}. ${er.fail}`});
  };
  // Far-away walkable spot (grass or path) for a quest goal or a "someone drags you off" quest.
  const farSpot = (minDist: number): {x:number;y:number}|null => {
    if(!venue) return null;
    const px=posRef.current.x, py=posRef.current.y;
    const open:{x:number;y:number}[]=[];
    venue.map.forEach((row,y)=>row.forEach((t,x)=>{ if(WALKABLE.indexOf(t)>=0&&Math.abs(x-px)+Math.abs(y-py)>=minDist) open.push({x,y}); }));
    if(!open.length) return randomWalkable();
    return open[Math.floor(Math.random()*open.length)];
  };
  const startGoal = (g: {label:string; minDist:number; slack:number; win:Fx; lose:Fx}) => {
    const spot=farSpot(g.minDist);
    if(!spot||!venue) return;
    const dist=Math.abs(spot.x-posRef.current.x)+Math.abs(spot.y-posRef.current.y);
    const deadline=stepRef.current+dist+g.slack;
    questGoalRef.current={label:g.label,x:spot.x,y:spot.y,deadline,win:g.win,lose:g.lose,done:false}; setGoalOn(true);
    sfx("phone");
    toast(`🎯 Get to ${g.label} by ${festClock(deadline)}. Follow the yellow arrow.`);
  };
  const checkGoal = (x: number, y: number) => {
    const g=questGoalRef.current;
    if(!g||g.done||Math.abs(x-g.x)+Math.abs(y-g.y)>1) return;
    g.done=true; setGoalOn(false);
    sfx("fanfare");
    applyFx(g.win);
  };
  const goalDeadline = (ns: number) => {
    const g=questGoalRef.current;
    if(!g||g.done||ns<g.deadline) return;
    g.done=true; setGoalOn(false);
    sfx("sad");
    applyFx(g.lose);
  };
  // Hard trips and blackouts: you lose time and wake up somewhere else.
  const loseTime = (kind: "trip"|"drunk") => {
    const t=10+Math.floor(Math.random()*8), spot=randomWalkable();
    const cashLost=kind==="drunk"?Math.min(statsRef.current.cash,8+Math.floor(Math.random()*20)):0;
    const mins=t*(isFestDay(venue?.key)?FEST_STEP_MIN:1);
    applyFx({time:t,vibe:-15,energy:-10,cash:-cashLost,to:spot||undefined,sfx:"sad",
      log:kind==="trip"
        ?`🌀 Hard trip. You spent ${mins} minutes having a deep conversation with a tree. You come back somewhere else. -15 vibe`
        :`🕳️ Blackout. ${mins} minutes are just... gone. You wake up somewhere else${cashLost?` and $${cashLost} lighter`:""}. -15 vibe`,
      story:kind==="trip"?"Had a hard trip and lost an hour to a tree.":"Blacked out and lost a chunk of the night."});
  };
  // A bunk pill: not what the dealer said it was.
  const bunkOutcome = (item: Item) => {
    const r=Math.random();
    if(r<0.4){ applyFx({vibe:-8,sfx:"bump",log:`🤢 Bunk. That ${item.name.toLowerCase()} was ${item.id==="shrooms"?"grocery store mushrooms":item.id==="herbs"?"oregano":item.id==="flask"?"mostly water":"baking soda"}. -8 vibe`}); return; }
    if(r<0.75){
      const other=FX_KINDS.filter(k=>!ITEM_FX[item.id]||ITEM_FX[item.id][0]!==k);
      const k=other[Math.floor(Math.random()*other.length)];
      addLog(`😵 That was NOT what he said it was. You're ${FX_INFO[k].name.toLowerCase()} now.`);
      dose(k,55); if(k==="trip") fxRef.current.trip.onset=0;
      return;
    }
    setBladder(b=>Math.min(100,b+20));
    applyFx({energy:-20,vibe:-15,hydration:-10,sfx:"sad",log:"🤮 Bad batch. Your stomach strongly disagrees. -20 energy, -15 vibe"});
  };
  // Festival day side quests: someone pulls you away, for a big reward or a lot of lost time.
  const dayQuest = (force?: string) => {
    if(!venue||modalRef.current) return;
    const quests: {id:string; run:()=>void}[] = [
      {id:"banana",run:()=>ask("🍌","LOST CREW","A girl in a banana suit grabs your arm. She lost her whole crew and her phone is dead. \"They're by a flag shaped like a lobster. Help?\"","#ffd84a",[
        {label:"🏃 Race to the lobster flag",hint:"Beat the clock for a big reward",act:()=>startGoal({label:"the lobster flag",minDist:12,slack:12,
          win:{heady:10,vibe:15,energy:-8,cash:15,sfx:"fanfare",log:"🦞 You found the lobster flag with time to spare! Her crew adopts you, tips you $15 and pulls you up to the rail. +10 Heady, +15 vibe, +$15",story:"Reunited a banana with her crew."},
          lose:{vibe:-6,energy:-6,log:"🍌 You ran out of time. She spots her crew across the field and waves goodbye. -6 vibe, -6 energy"}})},
        {label:"🔎 Walk her around",hint:"Takes a while",act:()=>{ if(Math.random()<0.65) applyFx({time:7,heady:6,vibe:12,energy:-8,sfx:"fanfare",log:"🦞 Found the lobster flag eventually. Her crew is delighted. +6 Heady, +12 vibe"}); else applyFx({time:9,energy:-12,vibe:5,log:"🍌 You searched forever. She hugs you and wanders off to look alone. -12 energy"}); }},
        nevermind]) },
      {id:"secret",run:()=>ask("🤫","SECRET SET","A guy with a lanyard leans in: \"Surprise set in the woods behind the campground. Ten minutes. Don't tell anyone. Come with me.\"","#b070ff",[
        {label:"🌲 Follow him (blindfold optional)",hint:"He takes you there. Getting back is on you",act:()=>{
          const to=farSpot(14)||undefined;
          applyFx({to,time:3,sfx:"select",log:"🌲 You follow a lanyard through the dark trees, then through more trees. Somewhere a bass line is warming up."});
          setTimeout(()=>ask("🌲","THE WOODS","Forty people, string lights, a band that isn't on any lineup. Everybody is whispering. A staffer holds a finger to his lips.","#b070ff",[
            {label:"🤫 Stay silent and soak it in",hint:"Risky: any noise gets you shushed",act:()=>{ if(Math.random()<0.65) applyFx({time:9,heady:20,vibe:20,energy:-8,sfx:"fanfare",log:"🌲 It's REAL. A band at the peak of their powers, played to forty people. You walk out changed. +20 Heady, +20 vibe",story:"Found the secret set in the woods."}); else applyFx({time:7,heady:8,vibe:-6,sfx:"bump",log:"📳 Your phone goes off at the quietest moment. Forty heads turn. You get through two songs before they walk you out. +8 Heady, -6 vibe"}); }},
            {label:"📹 Film it for the crew",hint:"-8% battery, safer, smaller",battery:8,act:()=>applyFx({time:6,heady:10,vibe:10,battery:-8,sfx:"confirm",log:"📹 You get ninety seconds of shaky video your crew will ask about all weekend. +10 Heady, +10 vibe"})},
            {label:"🏃 Slip back to the campground",act:()=>applyFx({log:"🚶 You slip off through the trees. It is a long walk back."})}]),600); }},
        nevermind]) },
      {id:"artcar",run:()=>ask("🚐","ART CAR","A giant disco-ball art car is stuck in the mud. The crew begs for people to push.","#60f0ff",[
        {label:"💪 Push",hint:"-energy, but they owe you a ride",act:()=>{
          const st=lineupFor(venue.key), regs=st?lineupRegions(venue.map,st):[];
          const live=st?st.map((x,i)=>({i,ph:stagePhase(x,i,stepRef.current)})).filter(o=>o.ph.headyMult>0)[0]:undefined;
          const r=regs[live?live.i:0];
          const to=r?{x:Math.round((r.x0+r.x1)/2),y:Math.min(venue.map.length-2,r.y1+2)}:undefined;
          applyFx({energy:-18,vibe:20,time:3,to,sfx:"fanfare",log:"🪩 It's free! They give you a ride and drop you right at the front of a stage. +20 vibe, -18 energy",story:"Pushed a disco-ball art car out of the mud and rode it to the front."}); }},
        nevermind]) },
      {id:"phone",run:()=>ask("📱","FOUND A PHONE","There's a phone ringing in the grass. The screen says \"MOM (47 missed calls)\".","#80e0a0",[
        {label:"☎️ Answer it and bring it back",hint:"Beat the clock",act:()=>startGoal({label:"the phone's owner",minDist:10,slack:12,
          win:{cash:40,vibe:12,sfx:"coin",log:"☎️ Its owner is so grateful he gives you $40 and a hug. +$40, +12 vibe",story:"Returned a stranger's phone. His mom says hi."},
          lose:{vibe:-3,log:"📵 The phone dies in your hand. You hand it to lost and found. +0 karma, -3 vibe"}})},
        {label:"💰 Pawn it at the nearest booth",hint:"$45 now, bad karma",act:()=>applyFx({cash:45,vibe:-10,sfx:"coin",log:"💰 A guy at a booth gives you $45 without looking up. The phone buzzes in his hand: MOM. +$45, -10 vibe"})},
        nevermind]) },
      {id:"busker",run:()=>ask("🎸","BUSKER'S CORNER","A guy with a guitar and an empty case puts it in your hands: \"Play something. I need a bathroom break.\"","#ffb050",[
        {label:"🎸 Play a song",hint:"Tips if you land it. Costs 6 min",act:()=>{ if(Math.random()<0.6) applyFx({time:6,cash:28,vibe:10,energy:-4,sfx:"coin",log:"🎸 Two chords in, a crowd forms. People throw bills in the case and sing the part you got wrong. +$28, +10 vibe",story:"Busked for a stranger's guitar case."}); else applyFx({time:6,cash:5,vibe:-4,energy:-4,sfx:"bump",log:"🎸 You forget the second verse and the third and the first. A kid gives you $5 out of pity. +$5, -4 vibe"}); }},
        {label:"🧢 Pass the hat for him",hint:"Safer. Costs 4 min",act:()=>applyFx({time:4,cash:12,vibe:4,sfx:"coin",log:"🧢 You work the crowd with the guitar case. He comes back to $12 and a friend. +$12, +4 vibe"})},
        nevermind]) },
      {id:"cups",run:()=>ask("♻️","CUP DEPOSIT","A volunteer waves a stack of plastic cups: \"Bring a full bag to the recycling bin and I'll give you the deposit!\"","#80d080",[
        {label:"♻️ Take the bag and run",hint:"Race to the bin for $22",act:()=>startGoal({label:"the recycling bin",minDist:10,slack:10,
          win:{cash:22,vibe:6,energy:-5,sfx:"coin",log:"♻️ You make it to the bin and get the deposit. +$22, +6 vibe, -5 energy",story:"Hauled a bag of cups to the recycling."},
          lose:{energy:-6,vibe:-3,log:"♻️ The bag splits halfway. Cups everywhere. The volunteer sighs. -6 energy, -3 vibe"}})},
        nevermind]) },
      {id:"drum",run:()=>ask("🥁","DRUM CIRCLE","A drum circle swallows you whole. Someone hands you a shaker. Leaving now would be rude.","#ff8a30",[
        {label:"🥁 Commit to the bit",act:()=>applyFx({time:8,vibe:14,energy:-6,log:"🥁 You found the groove. Time is a flat circle. +14 vibe"})},
        {label:"🏃 Slip away",act:()=>applyFx({vibe:-4,log:"🏃 The drummers watch you go, disappointed. -4 vibe"})}]) },
      {id:"discount",run:()=>ask("🧥","DISCOUNT DEALER","A man in a trench coat in 90 degree heat: \"Mushrooms. Half price. Totally legit. Trust me.\"","#ff70f0",[
        {label:"🍄 Buy them ($20)",hint:"Too good to be true?",cash:20,act:()=>{ const m=ITEMS.find(i=>i.id==="shrooms"); if(!m) return; if(inventoryRef.current.length>=8){ addLog("🎒 Your bag is full."); return; } setInventory(inv=>[...inv,{...m,uid:Date.now()+Math.random(),bunk:Math.random()<0.6}]); applyFx({cash:-20,sfx:"coin",log:"🍄 He hands you a baggie and vanishes into the crowd. They're in your bag."}); }},
        nevermind]) },
      {id:"hammock",run:()=>ask("🏝️","HAMMOCK VILLAGE","Someone strung twenty hammocks between the trees and there's an empty one. It's calling your name.","#7ad070",[
        {label:"😴 Just five minutes",hint:"+energy, it's never five minutes",act:()=>{ const t=Math.random()<0.5?6:16; applyFx({time:t,energy:t>10?35:20,sfx:t>10?"sad":"confirm",log:t>10?`😴 You woke up ${t*FEST_STEP_MIN} minutes later with a leaf on your face. +35 energy`:"😌 A perfect power nap. +20 energy"}); }},
        nevermind]) },
    ];
    const open=force?quests.filter(q=>q.id===force):quests.filter(q=>!questsSeenRef.current.has(q.id));
    if(!open.length) return;
    const q=open[Math.floor(Math.random()*open.length)];
    questsSeenRef.current.add(q.id);
    sfx("select");
    q.run();
  };
  const togglePlan = (k: number) => {
    const n=planRef.current.indexOf(k)>=0?planRef.current.filter(x=>x!==k):planRef.current.concat([k]);
    planRef.current=n; setPlan(n); sfx("select");
  };
  const confirmPlan = () => {
    if(planRef.current.length<2){ sfx("bump"); toast("🗓️ Pick at least 2 sets for your plan."); return; }
    sfx("confirm");
    setModal(null);
    setTimeout(()=>gameRef.current?.focus(),0);
    addLog(`🗓️ Plan locked: ${planRef.current.length} sets. Catch at least half of each one. 75% of your plan earns a rep bonus.`);
  };
  if(process.env.NODE_ENV!=="production") (window as unknown as Record<string,unknown>).__fsQuest = (id: string) => dayQuest(id);
  if(process.env.NODE_ENV!=="production") (window as unknown as Record<string,unknown>).__fsGoal = () => questGoalRef.current;
  const dayQuestRef = useRef(dayQuest);
  dayQuestRef.current = dayQuest;
  const breakFlipRef = useRef(false);
  const breakNoticeRef = useRef(false);
  const advanceClockRef = useRef(advanceClock);
  advanceClockRef.current = advanceClock;

  // Touch controls: the D-pad repeats while held, and you can slide your thumb between directions.
  const handleKeyRef = useRef(handleKey);
  handleKeyRef.current = handleKey;
  const repeatRef = useRef<number | null>(null);
  const pressKey = (key: string) => handleKeyRef.current({key,preventDefault:()=>{}});
  const stopHold = () => { if(repeatRef.current!==null){ window.clearInterval(repeatRef.current); repeatRef.current=null; } };
  const startHold = (key: string) => { stopHold(); pressKey(key); repeatRef.current=window.setInterval(()=>pressKey(key),170); };
  useEffect(()=>stopHold,[]);
  // A held D-pad shouldn't keep firing into a window that just opened (it would move the cursor).
  useEffect(()=>{ if(modal) stopHold(); },[modal]);
  const holdProps = (key: string) => ({
    onPointerDown:(e: React.PointerEvent<HTMLElement>)=>{ e.preventDefault(); try { e.currentTarget.releasePointerCapture(e.pointerId); } catch(err) { /* not captured */ } startHold(key); },
    onPointerEnter:(e: React.PointerEvent<HTMLElement>)=>{ if(e.pointerType!=="mouse"&&repeatRef.current!==null) startHold(key); },
    onPointerUp:stopHold, onPointerLeave:stopHold, onPointerCancel:stopHold,
    onContextMenu:(e: React.MouseEvent)=>e.preventDefault(),
  });
  const tapProps = (fn: ()=>void) => ({
    onPointerDown:(e: React.PointerEvent<HTMLElement>)=>{ e.preventDefault(); fn(); },
    onContextMenu:(e: React.MouseEvent)=>e.preventDefault(),
  });
  const pressB = () => pressKey(modal||showInventory?"Escape":"i");

  const resolveModal = () => {
    if(!modal) return;
    if(modal.type==="security"){
      setInventory(p=>p.filter(i=>i.risk<2));
      addLog(`👮 Strike ${modal.newStrikes}/3. Red items confiscated.`);
      if(modal.newStrikes>=3){ setModal(null); sfx("sad"); setScreen("busted"); return; }
    }
    if(modal.type==="boredom"){
      const ev=BOREDOM_EVENTS[modal.idx];
      if(ev.autoStats){
        setStats(p=>{const n={...p} as Record<string,number>;(Object.entries(ev.autoStats!) as [string,number][]).forEach(([k,v])=>{n[k]=Math.max(0,Math.min(k==="cash"?9999:100,(n[k]||0)+v));});return n as unknown as Stats;});
      }
      if(ev.autoHeady!==undefined) setHeadyPoints(p=>Math.min(100,p+ev.autoHeady!));
    }
    setModal(null);
    setTimeout(()=>{
      if(isAftersKey(venue?.key)) return;
      if(statsRef.current.hydration<=0||statsRef.current.energy<=0){ sfx("sad"); setScreen("gameover"); }
      if(venue&&stepRef.current>=nightEnd(venue.key)) endTheNight();
    },100);
  };

  const handleTileInteract = (action: string) => {
    if(!modal||modal.type!=="tile") return;
    const tile=modal.tile;
    if(tile===T.WATER&&action==="drink"){
      setStats(p=>({...p,hydration:Math.min(100,p.hydration+40)}));
      setBladder(b=>Math.min(100,b+20));
      sfx("gulp");
      toast("💧 Refilled at the water station! +40 hydration");
      advanceTut(TUT.WATER);
    }
    if(tile===T.WATER&&action==="shower"){
      if(statsRef.current.cash<SHOWER_COST){ sfx("bump"); toast("😬 Showers cost $"+SHOWER_COST+"."); }
      else { freshRef.current=100; setFresh(100); applyFx({cash:-SHOWER_COST,vibe:5,time:3,sfx:"gulp",log:`🚿 Paid $${SHOWER_COST} for a lukewarm four-minute shower. You feel brand new. Vibe cap lifted.`}); }
    }
    if(tile===T.VENDOR&&action==="burrito"){
      const cost=avatar?.id==="cowboy"?6:8;
      if(statsRef.current.cash>=cost){ setStats(p=>({...p,energy:Math.min(100,p.energy+20),cash:p.cash-cost})); sfx("coin"); toast(`🌮 Burrito! +20 energy, -$${cost}`); }
      else { sfx("bump"); toast("😬 Not enough cash."); }
    }
    if(tile===T.VENDOR&&action==="beer"){
      if(statsRef.current.cash>=14){ setStats(p=>({...p,vibe:Math.min(100,p.vibe+10),hydration:Math.max(0,p.hydration-10),cash:p.cash-14})); setBladder(b=>Math.min(100,b+25)); setBuzz(b=>Math.min(100,b+BEER_BUZZ)); dose("drunk",BEER_FX); sfx("beer"); toast("🍺 Beer! +10 vibe, -$14 🚽↑"); }
      else { sfx("bump"); toast("😬 Not enough cash."); }
    }
    if(tile===T.VENDOR&&action==="merch"){ openMerch(); return; }
    if(tile===T.VENDOR&&action==="jobs"){ openOddJobs(); return; }
    if(tile===T.VENDOR&&(action==="burrito"||action==="beer")){ advanceTut(TUT.BAR); freebie(); }
    if(tile===T.TENT&&action==="rest"){
      setStats(p=>({...p,energy:Math.min(100,p.energy+25)}));
      setBladder(b=>Math.max(0,b-30));
      toast("⛺ Rested at camp. +25 energy.");
    }
    if(tile===T.PORTA&&action==="use"){
      setModal({type:"porta"});
      return;
    }
    if(tile===T.CROWD&&action==="push"){
      setStats(p=>({...p,vibe:Math.min(100,p.vibe+20),energy:Math.max(0,p.energy-10)}));
      toast("🤘 Pushed to the rail! +20 vibe, -10 energy.");
    }
    if(tile===T.STAGE&&action==="watch"){
      setStats(p=>({...p,vibe:Math.min(100,p.vibe+10)}));
      toast("🎸 Soaked in the set. +10 vibe.");
    }
    setModal(null);
  };

  const handlePortaDone = (r: PortaResult) => {
    if(r.relieved>0.5) sfx("flush");
    setBladder(b=>Math.max(0,Math.round(b*(1-r.relieved))));
    setStats(p=>({...p,vibe:Math.max(0,Math.min(100,p.vibe+r.vibeDelta)),energy:Math.min(100,p.energy+(r.relieved>0.5?5:0))}));
    const clockFrozen=tutRef.current!==null&&tutRef.current<TUT.ZONE;
    if(!clockFrozen){ stepRef.current+=r.minutes; setSteps(s=>s+r.minutes); }
    addLog(`🚽 ${r.summary} (${r.minutes} min, ${r.vibeDelta>=0?"+":""}${r.vibeDelta} vibe)`);
    setModal(null);
    setTimeout(()=>gameRef.current?.focus(),0);
  };

  const handleBuyItem = (itemId: string) => {
    const item=ITEMS.find(i=>i.id===itemId);
    if(!item) return;
    const disc=(avatar?.id==="dreads"&&item.risk>0)||(avatar?.id==="cowboy"&&item.risk===0)?0.9:1;
    const price=Math.round(item.price*disc);
    if(statsRef.current.cash<price){ sfx("bump"); toast("💸 Not enough cash."); return; }
    if(inventory.length>=8){ toast("🎒 Inventory full!"); return; }
    // Some of what dealers sell isn't what they say it is. You find out when you take it.
    const bunk=item.risk>0&&Math.random()<(item.risk>=2?0.2:0.12);
    setInventory(p=>[...p,{...item,uid:Date.now()+Math.random(),bunk}]);
    setStats(p=>({...p,cash:p.cash-price}));
    sfx("coin");
    toast(`${item.emoji} Bought ${item.name} for $${price}. It's in your bag.`);
  };

  const handleSellItem = (item: Item) => {
    const mult=avatar?.id==="dreads"?0.6:0.5;
    const earned=Math.max(1,Math.round(item.price*mult));
    setInventory(p=>p.filter(i=>i.uid!==item.uid));
    setStats(p=>({...p,cash:p.cash+earned}));
    sfx("coin");
    toast(`${item.emoji} Sold ${item.name} to dealer — +$${earned}`);
  };


  // ─── The afters ───────────────────────────────────────────
  const changeBattery = (d: number) => {
    const prev=batteryRef.current;
    const nv=Math.max(0,Math.min(100,prev+d));
    batteryRef.current=nv;
    setBattery(nv);
    if(prev>0&&nv<=0) addLog("📵 Your phone died. No rides, no maps, no crew.");
    else if(prev>=20&&nv<20) toast("🔋 Phone at 20%. Choose wisely.");
  };
  const story = (line: string) => { if(storyRef.current.indexOf(line)<0) storyRef.current.push(line); };
  const applyFx = (fx: Fx) => {
    const cl=(n:number)=>Math.max(0,Math.min(100,n));
    if(fx.hydration||fx.energy||fx.vibe||fx.cash){
      setStats(p=>({hydration:cl(p.hydration+(fx.hydration||0)),energy:cl(p.energy+(fx.energy||0)),vibe:cl(p.vibe+(fx.vibe||0)),cash:Math.max(0,p.cash+(fx.cash||0))}));
    }
    if(fx.heady){ const nv=cl(headyPointsRef.current+fx.heady); headyPointsRef.current=nv; setHeadyPoints(nv); }
    if(fx.buzz){ const bz=fx.buzz; setBuzz(b=>cl(b+bz)); }
    if(fx.battery) changeBattery(fx.battery);
    if(fx.time){ stepRef.current+=fx.time; setSteps(stepRef.current); }
    if(fx.to){
      const to={...fx.to};
      posRef.current=to; setPlayerPos(to);
      if(venue){ const z=zoneAt(venue.map,venue.key,to.x,to.y); setInStageZone(z); inStageZoneRef.current=z; }
    }
    if(fx.sfx) sfx(fx.sfx);
    if(fx.log) addLog(fx.log);
    if(fx.story) story(fx.story);
  };
  const ask = (emoji: string, title: string, text: string, color: string, choices: Choice[]) => setModal({type:"choice",emoji,title,text,color,choices});
  const pickChoice = (c: Choice) => {
    if(c.cash&&statsRef.current.cash<c.cash){ sfx("bump"); toast(`💸 You need $${c.cash} for that.`); return; }
    if(c.battery&&batteryRef.current<c.battery){ sfx("bump"); toast(batteryRef.current<=0?"📵 Your phone is dead.":`🔋 Not enough battery for that.`); return; }
    sfx("confirm");
    setModal(null);
    c.act();
  };
  const nevermind: Choice = {label:"🚶 Never mind",act:()=>{}};

  const finishAfters = (kind: AftersEnding) => {
    if(aftersDoneRef.current) return;
    aftersDoneRef.current=true;
    const h=Math.round(headyPointsRef.current);
    const carry=morningCarry(kind,statsRef.current,buzzRef.current,batteryRef.current,stepRef.current,inventoryRef.current,headyBonusNextRef.current);
    carry.fresh=freshRef.current;
    // Too wrecked to wake up on time: you sleep through the start of tomorrow.
    carry.lateStart=kind==="passout"?30:statsRef.current.energy<15?18:0;
    setRun(r=>r?{...r,aftersHeady:[...r.aftersHeady,h]}:r);
    awardXp(h+10);
    setMorning({city:!isFestAfters(venue?.key),ending:kind,story:storyRef.current.slice(),heady:h,clock:aftersClock(stepRef.current),carry,hangover:buzzRef.current>=40});
    sfx(kind==="bed"||kind==="crash"?"fanfare":"sad");
    setModal(null);
    goTo("morning");
  };

  const keyCardStuck = () => ask("💳","KEY CARD","You swipe. Red light. You swipe again. Red light. You try it upside down. Red light.","#ff5050",[
    {label:"🛎️ Wait at the front desk",hint:"Costs 15 minutes",act:()=>{ applyFx({time:5,story:"Key card died. Waited at the front desk behind a guy in a bathrobe."}); finishAfters("bed"); }},
    {label:"📱 Call your crew to let you in",battery:3,act:()=>{
      changeBattery(-3);
      if(Math.random()<0.6){ story("Key card died. The crew let me in."); finishAfters("bed"); }
      else { addLog("📵 Straight to voicemail. They're asleep. Phones on silent. Traitors."); keyCardStuck(); }
    }},
    {label:"🪑 Sleep in the lobby armchair",act:()=>finishAfters("lobby")},
  ]);

  // ─── Shakedown Alley: the lot at Rick's, where everyone is selling something ───
  const openShakedown = () => {
    const hot=stepRef.current<(VENUE_SCHEDULES.dicks[0].endStep);
    ask("🛍️","SHAKEDOWN ALLEY","Rows of blankets, coolers and hand-painted signs. Everyone out here is selling something, and everyone's buying.","#ff6b35",[
      {label:"🧀 Sell grilled cheese ($6 supplies)",hint:"Good money, takes a while",cash:6,act:()=>{
        if(Math.random()<0.2) applyFx({cash:-6,vibe:-5,time:6,sfx:"whistle",log:"👮 Lot security shut your stove down. No vending permit. Supplies confiscated. -$6, -5 vibe"});
        else applyFx({cash:19,energy:-10,time:10,sfx:"coin",log:"🧀 Sold five grilled cheese at $5 a pop. You smell like butter. +$19"});
      }},
      {label:"🎨 Sell stickers",hint:"Hit or miss",act:()=>{
        if(Math.random()<0.12) applyFx({vibe:8,energy:-6,time:8,log:"💎 A guy pays for a sticker with a single, very nice crystal. No cash, but it's a great crystal. +8 vibe"});
        else { const n=4+Math.floor(Math.random()*19); applyFx({cash:n,energy:-6,time:8,sfx:"coin",log:`🎨 Sold a stack of stickers with a fish in sunglasses on them. +$${n}`}); }
      }},
      {label:"🥤 Sell cold waters ($4 a pack)",hint:hot?"Everyone's thirsty before the show":"Slower once the show starts",cash:4,act:()=>{
        const n=hot?16:7;
        applyFx({cash:n-4,energy:-4,time:6,sfx:"coin",log:`🥤 "Cold water, one dollar!" Sold out. +$${n-4}`});
      }},
      {label:"👕 Buy a lot shirt ($25)",hint:"+15 vibe",cash:25,act:()=>applyFx({cash:-25,vibe:15,sfx:"coin",log:"👕 You now own a shirt with a fish wearing sunglasses on it. It's perfect. +15 vibe"})},
      nevermind,
    ]);
  };

  // ─── The campground afters ───
  const WRONG_TENTS: (()=>void)[] = [
    ()=>applyFx({vibe:-5,time:2,log:"⛺ Four people in sleeping bags stare at you. One of them says \"Dude.\" You zip it back up. -5 vibe"}),
    ()=>applyFx({vibe:8,time:6,log:"⛺ Someone inside is playing a didgeridoo. You sit in the doorway and listen for a while. +8 vibe",story:"Opened the wrong tent and got a private didgeridoo concert."}),
    ()=>applyFx({vibe:-8,time:2,log:"⛺ A couple. You zip it back up very, VERY fast. -8 vibe",story:"Opened the wrong tent. Zipped it back up very fast."}),
    ()=>applyFx({vibe:-3,time:2,log:"🦝 A raccoon is eating someone's trail mix. It looks at you like YOU'RE the intruder. -3 vibe",story:"Got stared down by a raccoon in someone else's tent."}),
    ()=>applyFx({hydration:25,time:2,sfx:"gulp",log:"🧊 Nobody's home, but there's a cooler of ice water by the door. You borrow one. +25 hydration"}),
    ()=>applyFx({vibe:3,time:2,log:"✨ A guy in a full-body unitard hands you a glow stick and zips the tent back up. +3 vibe"}),
    ()=>applyFx({vibe:3,time:4,log:"📱 Four people are watching tonight's set on a phone. In the tent. Two hundred yards from where it happened. +3 vibe"}),
    ()=>applyFx({vibe:-4,time:2,log:"🤢 It smells like five days of festival in there. You recoil. -4 vibe"}),
    ()=>ask("⛺","AN EMPTY TENT","Nobody's home, and the air mattress looks incredible. It's not yours. You're pretty sure it's not yours.","#f8e070",[
      {label:"💤 Crash here anyway",hint:"Ends the night",act:()=>finishAfters("crash")},
      {label:"🚶 Keep looking",act:()=>{}}]),
  ];
  const openTent = (x: number, y: number) => {
    const mine=myTentRef.current;
    if(!mine) return;
    if(mine.x===x&&mine.y===y){
      ask("⛺","THIS IS IT!",`Camp ${mine.camp}, the ${mine.color} one, your crew's flag tied to the pole. Home sweet home.`,"#80ff90",[
        {label:"💤 Crawl in and sleep",hint:"Ends the night. Earlier = more energy tomorrow",act:()=>finishAfters("bed")},
        {label:"🌙 Not yet. The night is young.",act:()=>{ setTentPin({x,y}); addLog("📍 You'll remember where it is this time. Probably."); }},
      ]);
      return;
    }
    const k=x+","+y;
    if(checkedTentsRef.current.has(k)){ sfx("bump"); toast("⛺ You already checked that one. Definitely not yours."); return; }
    checkedTentsRef.current.add(k);
    const color=tentColor(x,y), camp=campAt(x,y);
    if(color!==mine.color||camp!==mine.camp){
      // Wrong color or wrong camp: something funny happens, and you get a nudge.
      const hint=camp!==mine.camp?`This is Camp ${camp}. Yours is Camp ${mine.camp}.`:`This one's ${color}. Yours is ${mine.color}.`;
      addLog(`🤔 ${hint}`);
    }
    if(wrongTentLinesRef.current.length===0) wrongTentLinesRef.current=WRONG_TENTS.map((_,i)=>i).sort(()=>Math.random()-0.5);
    const i=wrongTentLinesRef.current.pop() as number;
    WRONG_TENTS[i]();
  };
  const openFestSpot = (id: SpotId) => {
    const step=stepRef.current;
    const mine=myTentRef.current;
    if(id==="campA"||id==="campB"||id==="campC"||id==="campD"){
      const c=id.slice(4);
      const yours=!!mine&&mine.camp===c;
      ask("🪧",`CAMP ${c}`,yours?`Rows of tents. They all look the same in the dark. Yours is in here somewhere: the ${mine!.color} one... right?`:`Rows of tents. They all look the same in the dark. This isn't your camp. You're in Camp ${mine?mine.camp:"?"}.`,"#f8e070",[
        {label:"📍 Open the pin you dropped earlier",hint:"Uses 5% battery. Shows your tent",battery:5,act:()=>{ if(mine) setTentPin({x:mine.x,y:mine.y}); applyFx({battery:-5,log:"📍 There it is. Follow the yellow arrow."}); }},
        nevermind]);
    } else if(id==="disco"){
      if(step>=95){ ask("🎧","SILENT DISCO","The silent disco packed up. One guy is still dancing, alone, to nothing. He's having the best night of anyone here.","#60f0ff",[
        {label:"🕺 Join him",act:()=>applyFx({vibe:10,energy:-5,time:6,log:"🕺 Two people dancing to silence at 5 AM. A movement is born. +10 vibe",story:"Danced to absolutely nothing with a stranger after the silent disco closed."})},
        nevermind]); return; }
      ask("🎧","SILENT DISCO","Three hundred people in glowing headphones, dancing in total silence and singing three different songs at once.","#60f0ff",[
        {label:"🎧 Rent headphones ($10)",hint:"+Heady, costs energy",cash:10,act:()=>{
          if(Math.random()<0.5) applyFx({cash:-10,heady:6,vibe:15,energy:-10,time:18,log:"🎧 You found the good channel. Everyone on blue is your best friend now. +6 Heady",story:"Owned the blue channel at the silent disco."});
          else applyFx({cash:-10,heady:3,vibe:8,energy:-10,time:18,log:"🎧 You were on the wrong channel the entire time. Still fun. +3 Heady",story:"Spent the silent disco on the wrong channel. Still fun."});
        }},
        {label:"🤫 Dance without headphones",hint:"Free",act:()=>applyFx({vibe:8,energy:-5,time:8,log:"🤫 You danced at the silent disco with no headphones. Nobody noticed. +8 vibe",story:"Danced at the silent disco without headphones. Nobody noticed."})},
        nevermind]);
    } else if(id==="showers"){
      ask("🚿","SHOWERS","The shower line is 40 minutes long at 3 AM. Somehow.","#80b0ff",[
        {label:"🚿 Hot shower ($8)",hint:"+20 energy, +15 vibe, takes a while",cash:8,act:()=>{ freshRef.current=100; setFresh(100); applyFx({cash:-8,energy:20,vibe:15,time:14,log:"🚿 Hot water. You are reborn. +20 energy, +15 vibe",story:"Hot shower at 3 AM. Reborn."}); }},
        {label:"🥶 Free cold shower",hint:"Fast. Loud.",act:()=>{ freshRef.current=Math.max(freshRef.current,80); setFresh(freshRef.current); applyFx({energy:12,vibe:4,time:5,sfx:"gasp",log:"🥶 You screamed. The whole row screamed with you. +12 energy",story:"Took a free cold shower at 3 AM. Screamed."}); }},
        nevermind]);
    } else if(id==="medic"){
      ask("⛑️","FIRST AID","The volunteers have seen absolutely everything tonight. They offer you water and a cot, no questions asked.","#ff5050",[
        {label:"💧 Water and a sit-down",hint:"+30 water, +10 energy",act:()=>applyFx({hydration:30,energy:10,time:10,sfx:"gulp",log:"⛑️ Two waters and an electrolyte packet. A volunteer named Sunshine gives you a thumbs up. +30 water"})},
        {label:"🛏️ Sleep on the cot",hint:"Ends the night here",act:()=>finishAfters("medic")},
        nevermind]);
    } else if(id==="fireB"){
      ask("🥁","DRUM CIRCLE","Forty people, one rhythm, zero drummers who know each other. Somebody hands you a bucket.","#ff8a30",[
        {label:"🥁 Drum",hint:"+Heady, costs energy",act:()=>applyFx({heady:8,vibe:15,energy:-12,time:20,log:"🥁 You locked in with forty strangers. For one minute, it was perfect. +8 Heady",story:"Played a bucket in a 3 AM drum circle."})},
        {label:"🔥 Warm up by the fire",act:()=>applyFx({energy:8,vibe:6,time:8,log:"🔥 You warm your hands and nod along. +8 energy"})},
        nevermind]);
    } else {
      ask("🔥","CAMPFIRE","Someone's got an acoustic guitar and only knows the first half of every song. Nobody minds.","#ff8a30",[
        {label:"🔥 Sit by the fire",hint:"+energy, +vibe",act:()=>applyFx({energy:8,vibe:8,time:10,log:"🔥 Warm hands, good people, half-songs. +8 energy, +8 vibe"})},
        {label:"🎸 Lead a singalong",hint:"+Heady",act:()=>applyFx({heady:5,vibe:12,energy:-5,time:15,log:"🎸 You led a singalong. You knew half the words. So did everyone. +5 Heady",story:"Led a campfire singalong. Knew half the words. So did everyone."})},
        nevermind]);
    }
  };

  // What's next on the schedule, for the veteran at the smoking area.
  const nextSetLine = (): string => {
    if(!venue) return "";
    const step=stepRef.current;
    const lineup=lineupFor(venue.key);
    if(lineup){
      let best:{band:string;start:number;stage:string}|null=null;
      lineup.forEach(st=>st.sets.forEach(s=>{ if(s.start>step&&(!best||s.start<best.start)) best={band:s.band,start:s.start,stage:st.name}; }));
      const b=best as {band:string;start:number;stage:string}|null;
      return b?`${b.band} are up next on the ${b.stage} at ${festClock(b.start)}.`:"That's about it for the day.";
    }
    const sch=VENUE_SCHEDULES[venue.key]||[];
    const n=sch.filter(p=>p.headyMult>0&&p.startStep>step)[0];
    const cur=currentPhaseRef.current;
    if(cur&&cur.headyMult>0) return `${cur.name} is on. It ends in ${Math.max(0,cur.endStep-step)} minutes.`;
    return n?`${n.name} starts in ${n.startStep-step} minutes.`:"That's about it for the night.";
  };
  // ── Gear: vendors sell it, trade it, and sometimes just hand it over ──
  const giveGear = (it: OutfitItem, wear: boolean) => {
    setWardrobe(w=>w.indexOf(it.id)>=0?w:w.concat(it.id));
    if(wear) setOutfit(o=>({...o,[it.slot]:it.id}));
  };
  const unownedGear = (maxPrice: number) => OUTFIT_ITEMS.filter(it=>it.price>0&&it.price<=maxPrice&&!it.merch&&!owns(wardrobeRef.current,it.id));
  // A vendor sometimes tosses in a trinket with your order.
  const freebie = () => {
    if(venue?.key===TUTORIAL_VENUE||isAftersKey(venue?.key)||Math.random()>0.14) return;
    const pool=unownedGear(8).filter(it=>it.slot==="trinket");
    if(!pool.length) return;
    const it=pool[Math.floor(Math.random()*pool.length)];
    giveGear(it,false);
    setTimeout(()=>toast(`🎁 The vendor tosses in a free ${it.name}! (Your Look screen)`),400);
  };
  // ── Odd jobs: vendors always need a hand. Pays cash, costs show time and energy. ──
  const openOddJobs = () => {
    const live=!!currentPhaseRef.current&&currentPhaseRef.current.headyMult>0;
    ask("💼","ODD JOBS",live?"The vendor eyes the stage. \"Everyone's watching the band, so nobody's doing the work. I'll pay for it. You'll miss some of the show though.\"":"\"Between sets I'm slammed. Got a few jobs, cash on the spot. Nobody has to know how little it pays.\"","#80e080",[
      {label:"🧊 Haul ice",hint:"5 min · -10 energy · $14",act:()=>applyFx({time:5,cash:14,energy:-10,sfx:"coin",log:"🧊 Forty pounds of ice, two trips. Your forearms are numb and your pocket is warmer. +$14, -10 energy"})},
      {label:"🍺 Sling beers",hint:"8 min · -8 energy · $24, tips",act:()=>{ const tip=Math.random()<0.4; applyFx({time:8,cash:tip?34:24,energy:-8,vibe:tip?4:0,sfx:"coin",log:tip?"🍺 A guy in a flag cape tips $10 for a perfect pour. +$34, -8 energy, +4 vibe":"🍺 You pour, you count change, you smile. +$24, -8 energy"}); }},
      {label:"🥤 Cup patrol",hint:"6 min · -6 energy · $12, maybe a bonus",act:()=>{
        applyFx({time:6,cash:12,energy:-6,sfx:"coin",log:"🥤 You collect a bag of cups, a shoe and a retainer. +$12, -6 energy"});
        const pool=unownedGear(8).filter(it=>it.slot==="trinket");
        if(Math.random()<0.25&&pool.length){ const it=pool[Math.floor(Math.random()*pool.length)]; giveGear(it,false); setTimeout(()=>toast(`🎁 You find a ${it.name} in the grass.`),500); }
      }},
      nevermind]);
  };
  if(process.env.NODE_ENV!=="production") (window as unknown as Record<string,unknown>).__fsJobs = () => openOddJobs();
  // ── Poster stall: buy a band's print here, sell it where that band is on tonight ──
  const openPosters = () => {
    const key=venue?.key;
    if(!key) return;
    const bands=VENUES[key as VenueKey].bands as string[];
    const mine=posterBands(bands);
    const step=stepRef.current;
    const choices:Choice[]=[];
    const full=postersRef.current.length>=MAX_POSTERS;
    const buy=(p:Poster,price:number)=>{
      setStats(st=>({...st,cash:st.cash-price}));
      setPosters(l=>l.length>=MAX_POSTERS?l:l.concat(posterId(p)));
      sfx("coin");
      toast(`🖼️ Bought the ${posterName(p)} (-$${price}). Sell it where they're playing.`);
      setTimeout(()=>openPosters(),50);
    };
    if(!full){
      mine.forEach(b=>choices.push({label:`🖼️ ${b} poster`,hint:`$${POSTER_PRICE} · tube included`,cash:POSTER_PRICE,act:()=>buy({band:b,from:key,signed:false},POSTER_PRICE)}));
      if(mine.length){ const sb=mine[mine.length-1]; choices.push({label:`✍️ ${sb} signed print`,hint:`$${SIGNED_PRICE} · limited, allegedly`,cash:SIGNED_PRICE,act:()=>buy({band:sb,from:key,signed:true},SIGNED_PRICE)}); }
    }
    postersRef.current.forEach((id,ix)=>{
      const p=parsePoster(id); if(!p) return;
      const o=sellOffer(p,key,bands,step);
      choices.push({label:`💵 Sell ${posterName(p)}`,hint:`$${o.price} · ${o.note}`,act:()=>{
        setPosters(l=>l.filter((_,i)=>i!==ix));
        setStats(st=>({...st,cash:st.cash+o.price}));
        sfx("coin");
        toast(`💵 Sold the ${posterName(p)} for $${o.price}.`);
        setTimeout(()=>openPosters(),50);
      }});
    });
    choices.push({label:"← Back to the booth",act:()=>openMerch()});
    choices.push(nevermind);
    ask("🖼️","POSTER STALL",full?"Your tube is full. Sell one to make room.":mine.length?"Rolled prints of tonight's bands. A band's poster sells best at a venue where they're playing and you didn't buy it. The one from your own venue is worth less.":"Nothing printed for tonight, but you can still sell what you carry.","#ff9a40",choices);
  };
  if(process.env.NODE_ENV!=="production") (window as unknown as Record<string,unknown>).__fsPosters = () => openPosters();
  const openMerch = () => {
    const key=venue?.key;
    if(!key) return;
    // Stock: this venue's tee plus a few pieces that change by venue.
    const tee=OUTFIT_ITEMS.filter(it=>it.merch===key)[0];
    const pool=OUTFIT_ITEMS.filter(it=>it.price>0&&!it.merch&&!it.band);
    let h=0; for(let k=0;k<key.length;k++) h=(h*31+key.charCodeAt(k))%9973;
    const picks:OutfitItem[]=[];
    for(let k=0;k<pool.length&&picks.length<4;k++){ const it=pool[(h+k*7)%pool.length]; if(picks.indexOf(it)<0) picks.push(it); }
    const bandTees=OUTFIT_ITEMS.filter(it=>it.band&&(VENUES[key as VenueKey].bands as string[]).indexOf(it.band)>=0);
    const stock=(tee?[tee]:[]).concat(bandTees).concat(picks).filter(it=>!owns(wardrobeRef.current,it.id));
    const choices:Choice[]=[{label:"🖼️ Posters",hint:`Buy & sell. You have ${postersRef.current.length}/${MAX_POSTERS}`,act:()=>openPosters()}].concat(stock.map(it=>({label:`${it.emoji} ${it.name}`,hint:`$${it.price}${it.merch?" · venue merch (custy here)":it.band?" · band merch (heady)":it.style?` · ${STYLE_NAMES[it.style].toLowerCase()}`:""}`,cash:it.price,act:()=>{
      setStats(p=>({...p,cash:p.cash-it.price}));
      giveGear(it,true); sfx("coin");
      toast(`🛍️ Bought the ${it.name} (-$${it.price}). You're wearing it.`);
    }})));
    // Trade a snack or a trinket from your bag for a piece
    const bagTrade=inventory.filter(i=>i.risk===0)[0];
    const tradePool=unownedGear(18);
    if(bagTrade&&tradePool.length){
      const it=tradePool[stepRef.current%tradePool.length];
      choices.push({label:`🔄 Trade your ${bagTrade.name}`,hint:`for the ${it.name}`,act:()=>{
        setInventory(p=>{ const ix=p.findIndex(x=>x===bagTrade); return ix<0?p:p.slice(0,ix).concat(p.slice(ix+1)); });
        giveGear(it,true); sfx("confirm");
        toast(`🔄 Traded your ${bagTrade.name} for a ${it.name}. Wearing it.`);
      }});
    }
    if(!stock.length&&!choices.length) toast("🛍️ You already own everything this booth has.");
    choices.push(nevermind);
    ask("🛍️","MERCH & TRINKETS",stock.length?"Tees, hats, bracelets and a guy who says everything is handmade. The venue's own tee is custy to wear here. Band tees are another story.":"You own all of it. The vendor looks proud and a little hurt.","#ff40d0",choices);
  };
  if(process.env.NODE_ENV!=="production") (window as unknown as Record<string,unknown>).__fsMerch = () => openMerch();
  const openSmoke = () => {
    const live=!!currentPhaseRef.current&&currentPhaseRef.current.headyMult>0;
    ask("🚬","SMOKING AREA",live?"A handful of people lean on the wall with their backs to the music. You can hear it fine from here. You're also missing it.":"A handful of people lean on the wall, ember tips glowing. Nobody is in a hurry. The set clock, however, is.","#ff7a40",[
      {label:"🚬 Bum a smoke",hint:"Free. Costs 4 min",act:()=>{
        const lines=["🚬 A stranger lights you up. Ten feet away somebody is explaining the whole rest of the lineup. +8 vibe","🚬 Quiet minute. Your ears ring in a nice way. +8 vibe","🚬 You trade a lighter for a story you won't remember. +8 vibe"];
        applyFx({time:4,vibe:8,energy:-3,hydration:-5,buzz:4,sfx:"select",log:lines[Math.floor(Math.random()*lines.length)]});
      }},
      {label:"🗣️ Talk to the lifer",hint:"Free. Costs 3 min",act:()=>{
        applyFx({time:3,vibe:4,sfx:"select",log:`🗣️ A guy in a faded tour shirt, six hundred shows deep: "${nextSetLine()}" He tells you where the good water is, too. +4 vibe`});
      }},
      {label:"🔥 Offer a light",hint:"Make a friend. Costs 2 min",act:()=>{
        if(Math.random()<0.5) applyFx({time:2,vibe:6,cash:5,sfx:"coin",log:"🔥 You spark someone's lighter. They slip you $5 for the favor and a story. +6 vibe, +$5"});
        else applyFx({time:2,vibe:6,sfx:"select",log:"🔥 You light a whole row of strangers. You're a legend for roughly ninety seconds. +6 vibe"});
      }},
      nevermind,
    ]);
  };
  const openSpot = (id: SpotId) => {
    if(id==="smoke"){ openSmoke(); return; }
    if(isFestAfters(venue?.key)){ openFestSpot(id); return; }
    const step=stepRef.current;
    if(id==="rideshare"){
      ask("🚗","RIDESHARE PICKUP","Surge pricing is 4.8x. Three hundred people are refreshing the same app and yelling 'IS THAT US?' at every car.","#ff5ad0",[
        {label:"💸 Pay the surge ($60)",hint:"Straight to your hotel",cash:60,battery:5,act:()=>applyFx({cash:-60,battery:-5,time:8,to:HOTEL_OUT,sfx:"coin",log:"🚗 $60 for a nine-minute ride. The driver played smooth jazz the whole way. Worth it.",story:"Paid $60 in surge pricing for a nine-minute ride."})},
        {label:"🤝 Split one with strangers ($20)",hint:"What could go wrong?",cash:20,act:()=>{
          const r=Math.random();
          if(r<0.45) applyFx({cash:-20,energy:15,time:22,to:HOTEL_OUT,log:"🌮 Your ride-mates demanded a drive-thru stop. Best tacos of your life. Dropped at your hotel. +15 energy",story:"Split a ride with strangers. Detoured for tacos. No regrets."});
          else if(r<0.75) applyFx({cash:-20,vibe:-5,time:28,to:PARTY_OUT,log:"🚗 Turns out they're staying at THE PINES, not your hotel. Wrong end of the strip. -5 vibe",story:"Split a ride with strangers and got dropped at the wrong hotel."});
          else applyFx({cash:-20,vibe:15,heady:8,time:30,to:HOTEL_OUT,log:"🎤 The whole car sang the second set a cappella. Every. Single. Song. +8 Heady",story:"Sang the entire second set a cappella with four strangers in a hatchback."});
        }},
        {label:"🔄 Keep refreshing",hint:"10 minutes of battery drain",battery:5,act:()=>{
          if(Math.random()<0.3&&statsRef.current.cash>=18) applyFx({cash:-18,battery:-12,time:10,to:HOTEL_OUT,sfx:"coin",log:"🚗 A car at NORMAL price! You sprint. You make it. $18.",story:"Scored a normal-price ride after ten minutes of refreshing. A miracle."});
          else applyFx({battery:-12,vibe:-5,time:10,sfx:"sad",log:"📱 Your driver canceled. Then the next one did too. -5 vibe"});
        }},
        nevermind]);
    } else if(id==="shuttle"){
      if(step>=90){
        ask("🚌","SHUTTLE STOP","The last shuttle left at 4:30. A guy is asleep on the bench, hugging the sign.","#5ad0ff",[
          {label:"👋 Wake him up",act:()=>applyFx({vibe:3,log:"👋 He says 'thanks man' and goes right back to sleep. +3 vibe"})},
          nevermind]);
        return;
      }
      ask("🚌","SHUTTLE LINE","The shuttle line wraps around the lot twice. Somebody is playing a whole bootleg off a Bluetooth speaker.","#5ad0ff",[
        {label:"🧍 Wait in line ($10)",hint:"Slow but safe. Drops you at the hotels",cash:10,act:()=>applyFx({cash:-10,time:30,energy:-6,vibe:6,to:SHUTTLE_DROP,log:"🚌 45 minutes in line, 15 on the bus. The back row sang the whole way. You're on the hotel strip.",story:"Rode the shuttle. The back row sang the whole way."})},
        {label:"🏃 Cut the line ($10)",hint:"Coin flip",cash:10,act:()=>{
          if(Math.random()<0.5) applyFx({cash:-10,time:10,vibe:-3,to:SHUTTLE_DROP,log:"🏃 Nobody noticed. You feel a little bad. A little.",story:"Cut the shuttle line. Got away with it."});
          else applyFx({time:12,vibe:-12,sfx:"whistle",log:"👮 Lot security walked you to the very back of the line. Everyone clapped. -12 vibe",story:"Got caught cutting the shuttle line. Everyone clapped."});
        }},
        nevermind]);
    } else if(id==="club"){
      const p=posRef.current;
      if(inClub(p.x,p.y)){
        ask("🎛️","THE LOW END","Leave the late-night? The bouncer was very clear: no re-entry.","#b070ff",[
          {label:"🚪 Leave",act:()=>{ ticketRef.current="left"; applyFx({to:CLUB.outside,log:"🚪 You step out into the cold. Your ears are ringing in a good way."}); }},
          {label:"🕺 Stay",act:()=>{}}]);
        return;
      }
      if(ticketRef.current==="left"){
        ask("🎛️","THE LOW END","\"No re-entry.\" The bouncer remembers your face. And your shirt.","#b070ff",[{label:"😔 Fair enough",act:()=>{}}]);
        return;
      }
      if(step>=80){
        ask("🎛️","THE LOW END","The late-night just let out. Everyone looks like they've seen the face of God.","#b070ff",[
          {label:"🗣️ Ask what they played",act:()=>applyFx({vibe:4,time:3,log:"🗣️ \"Dude. DUDE.\" That's all anyone can tell you. +4 vibe"})},
          nevermind]);
        return;
      }
      ask("🎛️","THE LOW END · LATE NIGHT",step<30?"The late-night starts at 1:30 and the line's already forming. $30, cash only, no re-entry.":"The late-night set is ON. You can feel the bass through the wall. $30, cash only, no re-entry.","#b070ff",[
        {label:"🎟️ Pay $30 and go in",hint:"Dance in the glow for Heady",cash:30,act:()=>{ ticketRef.current="in"; applyFx({cash:-30,to:CLUB.inside,sfx:"coin",log:"🎛️ You're in. Stand in the glow and dance: late-night Heady counts too.",story:"Caught the late-night at The Low End."}); }},
        {label:"📋 Say you're on the list",hint:"You are not on the list",act:()=>{
          if(Math.random()<0.25){ ticketRef.current="in"; applyFx({to:CLUB.inside,vibe:10,log:"📋 He squints... and waves you in. You were not on the list. +10 vibe",story:"Talked my way into the late-night. Was not on the list."}); }
          else applyFx({vibe:-8,log:"📋 \"What's the name?\" You said your own name. He laughed for a long time. -8 vibe"});
        }},
        nevermind]);
    } else if(id==="diner"){
      ask("🥞","GOLDIE'S 24-HOUR DINER","Half of tonight's crowd is in here explaining jams to the waitstaff. The coffee could strip paint.","#ff6060",[
        {label:"🥞 Pancakes and coffee ($14)",hint:"+25 energy, sobers you up",cash:14,act:()=>applyFx({cash:-14,energy:25,hydration:10,buzz:-20,time:12,sfx:"coin",log:"🥞 Pancakes. Coffee. You feel like a person again. +25 energy",story:"4 AM pancakes at Goldie's."})},
        {label:"🔌 Charge your phone at the booth ($4)",hint:"+45% battery, takes a while",cash:4,act:()=>applyFx({cash:-4,battery:45,hydration:5,time:15,log:"🔌 Your phone charges while you nurse a coffee. +45% battery"})},
        {label:"🗣️ Explain the second set to a trucker",hint:"Free. Takes forever",act:()=>applyFx({vibe:12,time:18,log:"🗣️ You explained a 25-minute jam to a trucker named Gil. He gets it now. +12 vibe",story:"Explained a 25-minute jam to a trucker named Gil. He gets it now."})},
        nevermind]);
    } else if(id==="gas"){
      ask("⛽","GAS N GO","Fluorescent lights. A hot dog that's been rotating since Tuesday. The clerk has seen things.","#60ff90",[
        {label:"💧 Big water ($3)",hint:"+40 hydration",cash:3,act:()=>applyFx({cash:-3,hydration:40,sfx:"gulp",log:"💧 A gallon of water. You drink half of it standing at the register. +40 hydration"})},
        {label:"🌭 Roller dog + sports drink ($7)",hint:"Brave",cash:7,act:()=>{
          if(Math.random()<0.75) applyFx({cash:-7,energy:15,hydration:20,sfx:"gulp",log:"🌭 Honestly? Incredible. +15 energy, +20 hydration"});
          else applyFx({cash:-7,energy:5,hydration:20,vibe:-10,log:"🌭 The hot dog fought back. -10 vibe",story:"Lost a fight with a gas station hot dog."});
        }},
        {label:"🔋 Phone charger ($15)",hint:"+60% battery",cash:15,act:()=>applyFx({cash:-15,battery:60,sfx:"coin",log:"🔋 A charger with a cable exactly long enough to reach nothing. You hold it to the wall. +60% battery"})},
        {label:"🎰 Scratch-off ticket ($2)",cash:2,act:()=>{
          if(Math.random()<0.06) applyFx({cash:98,vibe:15,sfx:"fanfare",log:"🎰 WINNER! $100! The clerk does not care. +15 vibe",story:"Won $100 on a gas station scratch-off at 4 AM."});
          else applyFx({cash:-2,log:"🎰 Nothing. Not even a free ticket."});
        }},
        nevermind]);
    } else if(id==="party"){
      if(step>=95){
        ask("🏨","THE PINES","The party in 418 got shut down. A guy in a towel waves goodbye from the balcony.","#ffb040",[
          {label:"👋 Wave back",act:()=>applyFx({vibe:3,log:"👋 He salutes you. A true gentleman. +3 vibe"})},
          nevermind]);
        return;
      }
      ask("🏨","THE PINES","Somebody's cousin says there's a party in Room 418. You can hear a didgeridoo from the parking lot.","#ffb040",[
        {label:"🛗 Go up to 418",act:()=>ask("🎉","ROOM 418","Thirty people, one bathroom, a guy who knows every song on acoustic guitar. Someone is selling grilled cheese out of the bathtub.","#ffb040",[
          {label:"🎸 Join the jam circle",hint:"+Heady, costs energy and time",act:()=>applyFx({heady:10,vibe:15,energy:-15,time:22,log:"🎸 The acoustic guy knew EVERY song. You harmonized. Kind of. +10 Heady",story:"Sang along in a hotel-room jam circle in Room 418."})},
          {label:"🧀 Bathtub grilled cheese ($5)",cash:5,act:()=>{
            if(Math.random()<0.7) applyFx({cash:-5,energy:18,time:5,log:"🧀 Somehow the best grilled cheese of the tour. +18 energy"});
            else applyFx({cash:-5,energy:5,vibe:-12,time:5,log:"🧀 That was not cheese. -12 vibe",story:"Ate a bathtub grilled cheese. It was not cheese."});
          }},
          {label:"💤 Crash on the floor",hint:"Ends the night here",act:()=>finishAfters("crash")},
          {label:"🚪 Head back out",act:()=>addLog("🚪 You slip out as someone starts a drum circle on the ice machine.")},
        ])},
        nevermind]);
    } else if(id==="hotel"){
      ask("🏨","YOUR HOTEL","The lobby smells like chlorine and patchouli. The night clerk does not look up.","#f8f0a0",[
        {label:"🛏️ Go up to bed",hint:"Ends the night. Earlier = more energy tomorrow",act:()=>{
          if(Math.random()<(buzzRef.current>=40?0.55:0.3)) keyCardStuck();
          else finishAfters("bed");
        }},
        {label:"♨️ Sneak into the hot tub",hint:"It closed at 11",act:()=>{
          if(Math.random()<0.55) applyFx({vibe:18,energy:5,time:15,log:"♨️ Hot tub at 3 AM with strangers from the show. Legendary. +18 vibe",story:"Snuck into the hotel hot tub after hours."});
          else applyFx({vibe:-10,time:8,sfx:"whistle",log:"🔦 Hotel security flashlight. \"Out. Now.\" -10 vibe",story:"Got kicked out of the hotel hot tub."});
        }},
        {label:"🌙 Not yet. The night is young.",act:()=>{}},
      ]);
    }
  };

  // Things that happen to you on the street. Each one at most once a night.
  const randomEncounter = () => {
    const step=stepRef.current;
    const fest=isFestAfters(venue?.key);
    const pool: {id:string;ok:boolean;run:()=>void}[] = [
      {id:"van",ok:!fest&&step<90,run:()=>ask("🚐","THE CLIPBOARD KID","A kid with a clipboard swears there's an afterparty 'at a house in Aurora, the band might show up.' His van is running. The sliding door is held on with a bungee cord.","#ffd84a",[
        {label:"🚐 Get in the van",act:()=>{
          if(Math.random()<0.35) applyFx({heady:15,vibe:20,energy:-15,time:30,to:{x:20,y:21},log:"🚐 It was REAL. A guy from the light crew DJ'd. You high-fived the drummer's cousin. +15 Heady",story:"Got in a stranger's van to an afterparty in Aurora. It was real."});
          else applyFx({energy:15,vibe:-8,time:35,to:PARTY_OUT,log:"🚐 It was his mom's house. She made everyone nachos and asked if you're eating enough. +15 energy",story:"Got in a stranger's van. It was his mom's house. Great nachos."});
        }},
        {label:"✋ Hard pass",act:()=>applyFx({vibe:2,log:"✋ Good instincts. +2 vibe"})}])},
      {id:"wizard",ok:true,run:()=>ask("🧙","A WIZARD, PROBABLY","A stranger in a full wizard robe offers you a 'nightcap.' It's in a Pringles can.","#a070ff",[
        {label:"🥤 Sure, why not",act:()=>{
          dose("trip",55);
          applyFx({buzz:30,vibe:15,hydration:-10,story:"Drank something a wizard handed me out of a Pringles can."});
          if(Math.random()<0.35) applyFx({energy:-20,log:"🧙 It was VERY strong. The street is breathing now. -20 energy"});
          else addLog("🧙 Tastes like cinnamon and bad decisions. +15 vibe");
        }},
        {label:"🙅 Absolutely not",act:()=>applyFx({vibe:2,log:"🧙 The wizard respects your decision. +2 vibe"})}])},
      {id:"scooter",ok:!fest,run:()=>ask("🛴","SCOOTER GUY","A guy offers you a ride on his rental scooter. There are already two people on it.","#60d0ff",[
        {label:"🛴 Hop on",act:()=>{
          if(Math.random()<0.5) applyFx({time:4,vibe:8,to:HOTEL_OUT,log:"🛴 Three people, one scooter, zero helmets. At your hotel in four minutes. +8 vibe",story:"Rode a rental scooter three-deep to the hotel."});
          else applyFx({energy:-12,vibe:-4,time:6,sfx:"bump",log:"🛴 You all ate it at the first curb. Everyone's fine. Mostly. -12 energy",story:"Crashed a three-person scooter at the first curb."});
        }},
        {label:"🚶 I'll walk",act:()=>{}}])},
      {id:"chat",ok:batteryRef.current>0,run:()=>ask("📱","GROUP CHAT","Your phone buzzes. It's the group chat. 'WHERE ARE YOU' times fourteen.","#00ff88",[
        {label:"📍 Drop a pin",battery:3,act:()=>{ applyFx({battery:-3,vibe:15,log:"📍 Your crew finds you. Group hug in the middle of the street. They've got your back now. +15 vibe",story:"Dropped a pin and found the crew again."}); setCrewShield(true); }},
        {label:"🔕 Leave them on read",act:()=>applyFx({vibe:-6,log:"🔕 The FOMO is real. -6 vibe"})}])},
      {id:"bus",ok:step>=70,run:()=>ask("🚌","THE BUS ROOF","A wook leans out of a hand-painted school bus. 'Brother. BROTHER. Want to watch the sunrise from the roof?'","#ff9a50",[
        {label:"🪜 Climb up",act:()=>applyFx({vibe:20,energy:-10,heady:step>=95?8:3,time:20,log:"🌄 You sat on a school bus roof and talked about the universe. He was right about everything. +20 vibe",story:"Watched the sky from a wook's bus roof. He was right about everything."})},
        {label:"🙏 Keep walking",act:()=>{}}])},
      {id:"trade",ok:inventoryRef.current.length>0&&!!runRef.current&&runRef.current.night<RUN_NIGHTS,run:()=>ask("🎟️","A TRADE","Someone offers to hook up your spot for tomorrow night. 'Rail access, my friend. For whatever's in your pockets.'","#ffd84a",[
        {label:"🤝 Empty your pockets",act:()=>{ setInventory([]); headyBonusNextRef.current+=10; applyFx({log:"🤝 Pockets emptied. Tomorrow night you start with +10 Heady. Hopefully.",story:"Traded everything in my pockets for a better spot tomorrow."}); }},
        {label:"🙅 Keep your stuff",act:()=>{}}])},
      {id:"crier",ok:true,run:()=>ask("😭","EMOTIONAL SUPPORT","A grown man is sobbing on the curb. 'That jam, man. It was so BEAUTIFUL.'","#60a0ff",[
        {label:"🫂 Hug it out",act:()=>applyFx({vibe:10,time:3,log:"🫂 He's going to be okay. So are you. +10 vibe",story:"Hugged a crying stranger about a jam. Would do it again."})},
        {label:"🚶 Give him space",act:()=>{}}])},
      {id:"burrito",ok:true,run:()=>ask("🌯","NO-NAME FOOD TRUCK","A food truck with no name and one working light is selling burritos 'until we run out or the cops come.'","#ff6b35",[
        {label:"🌯 One burrito ($9)",cash:9,act:()=>applyFx({cash:-9,energy:20,hydration:5,sfx:"coin",log:"🌯 Wrapped in foil, heavy as a brick, perfect. +20 energy"})},
        {label:"🚶 Pass",act:()=>{}}])},
    ];
    if(fest) pool.push(
      {id:"banana",ok:true,run:()=>ask("🍌","BANANA EMERGENCY","A man in a banana costume grabs your arm. 'Have you seen my friend? He's also a banana.'","#f8e070",[
        {label:"🍌 Help him look",act:()=>applyFx({vibe:12,time:10,log:"🍌 You found the other banana asleep in a hammock. A reunion for the ages. +12 vibe",story:"Helped a banana find another banana at 2 AM."})},
        {label:"🙅 Not my circus",act:()=>{}}])},
      {id:"stove",ok:true,run:()=>ask("🧀","CAMP STOVE","A campsite of strangers is making grilled cheese on a camp stove and handing them to anyone who walks by.","#ffb040",[
        {label:"🧀 Take one",act:()=>applyFx({energy:15,vibe:4,log:"🧀 Perfectly burnt. +15 energy"})},
        {label:"🚶 Pass",act:()=>{}}])},
      {id:"kandi",ok:true,run:()=>ask("🌈","KANDI TRADE","A raver in light-up shoes holds out a beaded bracelet. 'Trade?'","#ff70f0",[
        {label:"🌈 Trade",act:()=>applyFx({vibe:10,log:"🌈 Peace, love, unity, respect, and a bracelet that says CHAOS. +10 vibe",story:"Traded kandi with a stranger. PLUR."})},
        {label:"🙅 Pass",act:()=>{}}])},
      {id:"generator",ok:step<100,run:()=>ask("🪩","GENERATOR PARTY","One campsite has a full sound system, a fog machine and a disco ball hanging from a canopy.","#c080ff",[
        {label:"🪩 Dance",hint:"+Heady, costs energy",act:()=>applyFx({heady:6,vibe:12,energy:-12,time:15,log:"🪩 You danced under a canopy disco ball until the generator ran out of gas. +6 Heady",story:"Danced at a generator party until it ran out of gas."})},
        {label:"🚶 Pass",act:()=>{}}])},
      {id:"pancakes",ok:step>=75,run:()=>ask("🥞","SUNRISE PANCAKES","Your neighbors are making pancakes for anyone who's still awake. That's you.","#ffb040",[
        {label:"🥞 Pull up a chair",act:()=>applyFx({energy:20,hydration:5,time:10,log:"🥞 Pancakes on a camp griddle as the sky goes pink. +20 energy",story:"Ate sunrise pancakes with the neighbors."})},
        {label:"🚶 Keep moving",act:()=>{}}])},
      {id:"stake",ok:true,run:()=>ask("🪢","TENT STAKE","You trip over a tent stake. Then another one. Then the first one again.","#aaaaaa",[
        {label:"😬 Apologize to the tent",act:()=>applyFx({vibe:2,energy:-3,log:"😬 The tent forgives you. -3 energy"})},
        {label:"😤 Get up",act:()=>applyFx({energy:-3})}])},
    );
    const open=pool.filter(e=>e.ok&&!encountersSeenRef.current.has(e.id));
    if(!open.length) return;
    const e=open[Math.floor(Math.random()*open.length)];
    encountersSeenRef.current.add(e.id);
    e.run();
  };
  const randomEncounterRef = useRef(randomEncounter);
  randomEncounterRef.current = randomEncounter;

  // From the win screen after a night at Rick's.
  const hitTheAfters = () => {
    const r=runRef.current;
    goToVenue((r?RUNS[r.venue].afters:AFTERS_KEY) as VenueKey,{stats:{...statsRef.current},inventory:inventoryRef.current,buzz:buzzRef.current,battery:batteryRef.current,headyBonus:0,fresh:freshRef.current});
  };
  const skipTheAfters = () => {
    const carry=morningCarry("straight",statsRef.current,buzzRef.current,batteryRef.current,0,inventoryRef.current,0);
    carry.fresh=freshRef.current;
    setRun(r=>r?{...r,aftersHeady:[...r.aftersHeady,0]}:r);
    setMorning({city:!!runRef.current&&RUNS[runRef.current.venue].city,ending:"straight",story:[],heady:0,clock:null,carry,hangover:buzzRef.current>=40});
    goTo("morning");
  };
  const startNextNight = () => {
    const r=runRef.current;
    if(!morning||!r) { goTo("select"); return; }
    const next={...r,night:r.night+1};
    runRef.current=next; setRun(next);
    goToVenue(r.venue as VenueKey,morning.carry);
  };

  // The last set ended: give the player a beat to see the house lights before the win screen.
  const showOverRef = useRef(false);
  const handleWinRef = useRef<()=>void>(()=>{});
  const endTheNight = () => {
    if(showOverRef.current) return;
    showOverRef.current=true;
    addLog("🎆 House lights up. That's the show!");
    later(()=>handleWinRef.current(),1200);
  };

  const badgeCtx = (c: Career) => ({ career: c, gear: wardrobeRef.current.filter(id=>id.indexOf("-none")<0).length, posters: postersRef.current.length });
  const handleWin = () => {
    if(wonRef.current||screen!=="game") return;
    wonRef.current=true;
    let planBonus=0;
    if(venue&&isFestDay(venue.key)){
      const rows=planRows(venue.key);
      const pctOf=(r:PlanRow)=>Math.min(1,(watchedRef.current[r.key]||0)/(r.set.end-r.set.start));
      const mine=rows.filter(r=>planRef.current.indexOf(r.key)>=0);
      const res=mine.map(r=>({band:r.set.band,pct:Math.round(100*pctOf(r)),caught:pctOf(r)>=CAUGHT}));
      const caught=res.filter(x=>x.caught).length;
      const bonus=rows.filter(r=>planRef.current.indexOf(r.key)<0&&pctOf(r)>=CAUGHT).length;
      const ratio=mine.length?caught/mine.length:0;
      planBonus=ratio>=1?30:ratio>=0.75?20:ratio>=0.5?10:0;
      setPlanResult({rows:res,caught,total:mine.length,bonus});
    }
    if(venue&&!isAftersKey(venue.key)){
      const before=careerRef.current;
      const next:Career={...before,venues:{...before.venues},bands:{...before.bands}};
      next.nights+=1;
      next.venues[venue.key]=(next.venues[venue.key]||0)+1;
      next.peakCash=Math.max(next.peakCash,Math.round(statsRef.current.cash));
      if(strikes===0) next.cleanNights+=1;
      if(runRef.current&&runRef.current.venue===venue.key&&runRef.current.night>=RUN_NIGHTS) next.runs+=1;
      if(isFestDay(venue.key)){
        planRows(venue.key).forEach(r=>{ if(Math.min(1,(watchedRef.current[r.key]||0)/(r.set.end-r.set.start))>=CAUGHT) next.bands[r.set.band]=(next.bands[r.set.band]||0)+1; });
      } else if((venue.key as string)==="dicks") next.bands["Fysh"]=(next.bands["Fysh"]||0)+1;
      careerRef.current=next; setCareer(next);
      setNewBadges(newTiers(badgeCtx(before),badgeCtx(next)).map(x=>({emoji:x.badge.emoji,name:x.badge.name,tier:x.tier})));
    } else setNewBadges([]);
    if(venue){
      const h=Math.round(headyPoints);
      setFinalHeady(h);
      setFinalSteps(stepRef.current);
      if(runRef.current&&runRef.current.venue===venue.key&&runRef.current.night>=RUN_NIGHTS){ clearCheckpoint(); setCp(null); }
      if(runRef.current&&runRef.current.venue===venue.key) setRun(r=>r?{...r,nightHeady:[...r.nightHeady,h]}:r);
      awardXp(h+20+(strikes===0?10:0)+Math.round(planBonus*0.7));
      const prevBest=bestHeady[venue.key];
      setNewBest(prevBest===undefined||h>prevBest);
      if(prevBest===undefined||h>prevBest) setBestHeady(b=>({...b,[venue.key]:h}));
    }
    sfx("fanfare");
    const earned=(venue?.repReward??0)+(strikes===0?15:0)+(stats.vibe>70?10:0)+(stats.cash>60?5:0)+planBonus;
    setRep(p=>p+earned);
    document.body.style.transition="opacity 0.2s linear";
    document.body.style.opacity="0";
    setTimeout(()=>{ setScreen("win"); document.body.style.opacity="1"; },200);
  };
  handleWinRef.current = handleWin;

  const goTo = (s: string) => {
    document.body.style.transition="opacity 0.2s linear";
    document.body.style.opacity="0";
    setTimeout(()=>{ setScreen(s); document.body.style.opacity="1"; },200);
  };

  // Far venues start with a trip. Local ones (and runs, retries and the afters) go straight in.
  startTravelRef.current=(key:VenueKey)=>{
    if(TRAVEL[key]&&(key as string)!==TUTORIAL_VENUE){ setTravelKey(key); goTo("travel"); }
    else goToVenue(key);
  };
  const goToVenue = (key: VenueKey, carry?: Carry) => {
    document.body.style.transition="opacity 0.2s linear";
    document.body.style.opacity="0";
    setTimeout(()=>{ initVenue(key,carry); document.body.style.opacity="1"; },200);
  };

  useEffect(()=>{
    if(screen!=="game"||!venue) return;
    const heatBonus=venue.heat>85?0.12:0;
    const boozeFill=0.35*fxView(fxRef.current).drunk;
    setBladder(b=>Math.min(100,b+(0.35+heatBonus+boozeFill)*(levelRef.current>=5?0.85:1)));
  },[steps]);

  // Festival day: when a set you planned ends, tell the player whether they caught it.
  useEffect(()=>{
    if(screen!=="game"||!venue||!isFestDay(venue.key)) return;
    planRows(venue.key).forEach(r=>{
      if(r.set.end>steps||reportedRef.current.has(r.key)) return;
      reportedRef.current.add(r.key);
      if(planRef.current.indexOf(r.key)<0) return;
      const pct=Math.round(100*Math.min(1,(watchedRef.current[r.key]||0)/(r.set.end-r.set.start)));
      if(pct>=CAUGHT*100){ sfx("coin"); addLog(`✅ Caught ${r.set.band} (${pct}% of the set). That's on your plan!`); }
      else addLog(`❌ Missed ${r.set.band}: you only saw ${pct}% of it.`);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[steps]);

  // Not showering caps your vibe.
  useEffect(()=>{
    if(screen!=="game"||!venue||!(isFestDay(venue.key)||isFestAfters(venue.key))) return;
    const cap=vibeCap(fresh);
    if(stats.vibe>cap){
      setStats(p=>({...p,vibe:Math.min(p.vibe,cap)}));
      if(cap<=85&&capWarnedRef.current!==Math.floor(cap/10)){ capWarnedRef.current=Math.floor(cap/10); addLog(`🦨 You're getting ripe. Your vibe can't go over ${cap} until you shower.`); }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[stats.vibe,fresh]);

  // Update position quality when player or guards change
  useEffect(()=>{
    if(screen!=="game"||!venue) return;
    const pq=calcPositionQuality(venue.map,playerPos.x,playerPos.y,guards);
    setPositionQuality(pq);
    positionQualityRef.current=pq;
  },[playerPos,guards,venue,screen]);

  // Update current phase based on steps
  useEffect(()=>{
    if(!venue) return;
    const schedule=VENUE_SCHEDULES[venue.key];
    if(!schedule) return;
    const end=nightEnd(venue.key);
    const lineup=lineupFor(venue.key);
    let phase: SetPhase|null;
    if(steps>=end) phase=isAftersKey(venue.key)?schedule[schedule.length-1]:SHOW_OVER;
    else if(lineup){
      stageIdxRef.current=pickStage(venue.map,lineup,stageIdxRef.current,playerPos.x,playerPos.y);
      phase=stagePhase(lineup[stageIdxRef.current],stageIdxRef.current,steps);
    } else phase=schedule.find(p=>steps>=p.startStep&&steps<p.endStep)||null;
    // Pre-show and set breaks get a countdown in the corner.
    if(phase&&!lineup&&phase!==SHOW_OVER&&!isAftersKey(venue.key)&&venue.key!==TUTORIAL_VENUE&&phase.headyMult===0){
      const nx=schedule.find(p=>p.startStep>=phase!.endStep&&p.headyMult>0);
      phase={...phase,label:`${phase.name.toUpperCase()} · ${nx?nx.name.toUpperCase():"END"} IN ${Math.max(0,phase.endStep-steps)} MIN`};
    }
    if(samePhase(currentPhaseRef.current,phase)) return;
    setCurrentPhase(phase);
    currentPhaseRef.current=phase;
  },[steps,venue,playerPos]);

  // Heady accrual, arrival bonus, boredom, surprise events
  useEffect(()=>{
    if(screen!=="game"||!venue) return;
    const phase=currentPhaseRef.current;
    const inZone=inStageZoneRef.current;
    const pq=positionQualityRef.current;
    const schedule=VENUE_SCHEDULES[venue.key];
    if(!schedule) return;

    // Heady accrual
    if(inZone&&phase&&phase.headyMult>0){
      const fv=fxView(fxRef.current);
      const gain=(pq/100)*phase.headyMult*(crewShieldRef.current?1.3:1.0)*0.5*(levelRef.current>=7?1.2:levelRef.current>=4?1.1:1)*(1+0.15*fv.chill+0.5*fv.trip+0.3*fv.roll)*outfitMult(outfitRef.current,venue?.key,phase.name);
      setHeadyPoints(p=>{
        const nv=Math.min(100,p+gain);
        headyPointsRef.current=nv;
        return nv;
      });
    }

    // Arrival timing bonus when headliner phase first starts
    if(!headlinerBonusAppliedRef.current&&phase?.isHeadliner){
      headlinerBonusAppliedRef.current=true;
      const headlinerStart=phase.startStep;
      const arrival=arrivalStepRef.current;
      let bonus=0;
      if(arrival===null) bonus=-20;
      else {
        const diff=headlinerStart-arrival;
        if(diff>100) bonus=-10;
        else if(diff>=40) bonus=10;
        else if(diff>=10) bonus=25;
        else if(diff>=0) bonus=5;
        else if(diff>=-30) bonus=-5;
        else if(diff>=-80) bonus=-15;
        else bonus=-30;
      }
      setHeadyPoints(p=>Math.max(0,Math.min(100,p+bonus)));
    }

    // Pre-show boredom tracking
    if(inZone&&phase&&phase.headyMult===0){
      stepsInPreShowZoneRef.current=stepsInPreShowZoneRef.current+1;
      const psz=stepsInPreShowZoneRef.current;
      if(psz>=50&&(psz-50)%20===0&&!modalRef.current){
        const idx=Math.floor(Math.random()*BOREDOM_EVENTS.length);
        const ev=BOREDOM_EVENTS[idx];
        if(ev.yesStats||ev.yesMove||ev.noSecurity) setModal({type:"boredom",idx});
        else {
          if(ev.autoStats){
            const auto=ev.autoStats;
            setStats(p=>({
              ...p,
              vibe:Math.max(0,Math.min(100,p.vibe+(auto.vibe||0))),
              energy:Math.max(0,Math.min(100,p.energy+(auto.energy||0))),
              hydration:Math.max(0,Math.min(100,p.hydration+(auto.hydration||0))),
              cash:Math.max(0,p.cash+(auto.cash||0)),
            }));
          }
          if(ev.autoHeady) setHeadyPoints(p=>Math.min(100,p+(ev.autoHeady||0)));
          addLog(`😴 ${ev.text}`);
        }
      }
    }

    // Surprise events — once per phase, based on surpriseChance
    const surpriseKey=phase?(phase.id??phase.startStep):0;
    if(phase&&phase.surpriseChance&&!surpriseFiredRef.current.has(surpriseKey)&&(!(isAftersKey(venue.key)||phase.stage)||inZone)){
      if(Math.random()<phase.surpriseChance){
        surpriseFiredRef.current.add(surpriseKey);
        const isOpener=!phase.isHeadliner&&phase.headyMult>0;
        const pool=isOpener?OPENER_SURPRISES:HEADLINER_SURPRISES;
        const ev=pool[Math.floor(Math.random()*pool.length)];
        setHeadyPoints(p=>Math.min(100,p+ev.headyDelta));
        if(ev.vibeDelta>0) setStats(p=>({...p,vibe:Math.min(100,p.vibe+ev.vibeDelta)}));
        addLog(`⚡ ${ev.text}${ev.headyDelta?` +${ev.headyDelta} heady`:""}`);
      }
    }
  },[steps]);

  useEffect(()=>{
    if(screen==="game"&&venue){
      if(isAftersKey(venue.key)){
        if(stats.hydration<=0||stats.energy<=0) finishAfters("passout");
        else if(steps>=nightEnd(venue.key)) finishAfters(isFestAfters(venue.key)&&inStageZoneRef.current?"sunriseset":"sunrise");
      } else {
        if(isFestDay(venue.key)&&stats.energy<=0&&stats.hydration>0){
          // Out of energy at a festival: you nap it off instead of going home (waits for any open window).
          if(!modal&&!showOverRef.current){
          const t=20;
          applyFx({time:t,sfx:"sad",story:"Crashed out in the shade for an hour and a half.",log:`😴 You're out of gas. You crash in the shade and wake up at ${festClock(stepRef.current+t)}. -10 vibe`});
          setStats(p=>({...p,energy:35,vibe:Math.max(0,p.vibe-10)}));
          }
        } else if((stats.hydration<=0||stats.energy<=0)&&!showOverRef.current){ sfx("sad"); setScreen("gameover"); }
        if(steps>=nightEnd(venue.key)) endTheNight();
      }
      if(bladder>=100&&!modal){
        setBladder(0);
        setStats(p=>({...p,vibe:Math.max(0,p.vibe-40),cash:Math.max(0,p.cash-15)}));
        addLog("💦 Nature called and you didn't make it. -40 vibe, -$15 for emergency shorts.");
      }
      // Thirst warnings, once each per night, so new players learn water matters before it's too late.
      if(stats.hydration<30&&!thirstWarnedRef.current.has(30)){
        thirstWarnedRef.current.add(30);
        toast("💧 You're getting thirsty. Find a water station soon!");
      } else if(stats.hydration<15&&!thirstWarnedRef.current.has(15)){
        thirstWarnedRef.current.add(15);
        sfx("bump");
        addLog("🥵 You're seriously dehydrated. Drink NOW or you're done for the night!");
      }
      // Vibe milestones — one-time cash rewards per run
      if(!modal){
        const milestones=[{t:50,b:8},{t:75,b:15},{t:90,b:25},{t:100,b:40}];
        for(const {t,b} of milestones){
          if(Math.min(stats.vibe,(isFestDay(venue.key)||isFestAfters(venue.key))?vibeCap(freshRef.current):100)>=t&&!vibeMilestonesRef.current.has(t)){
            vibeMilestonesRef.current.add(t);
            setStats(p=>({...p,cash:p.cash+b}));
            sfx("coin");
            toast(`🎵 ${t}% vibe! Vibes pay the bills: +$${b}`);
            break;
          }
        }
      }
    }
  },[stats,steps,bladder]);

  useEffect(()=>{ if(screen==="game") gameRef.current?.focus(); },[screen]);
  // Clicking a window's button moves keyboard focus off the game; take it back when the window closes.
  useEffect(()=>{
    if(screen==="game"&&!modal&&!showInventory) gameRef.current?.focus();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[modal,showInventory]);

  const beltView = (compact: boolean) => (
    <div data-belt style={{display:"flex",gap:compact?6:8,alignItems:"stretch"}}>
      {belt.map((id,i)=>{
        const it=ITEMS.filter(x=>x.id===id)[0];
        const n=it?inventory.filter(x=>x.id===id).length:0;
        return <button key={i} data-belt-slot={i} {...tapProps(()=>beltUse(i))} title={it?`${it.name} (key ${i+1})`:`Empty (key ${i+1})`}
          style={{flex:1,minWidth:compact?44:0,background:n>0?"#14201a":"#0e0e0e",border:`1px solid ${n>0?"#2a6a4a":"#262626"}`,color:n>0?"#ddd":"#444",padding:compact?"6px 2px":"6px 4px",fontSize:compact?12:13,cursor:"pointer",fontFamily:"'Press Start 2P',monospace",position:"relative",touchAction:"none",userSelect:"none"}}>
          <span style={{position:"absolute",left:3,top:1,fontSize:6,color:"#666"}}>{i+1}</span>
          {it?<span>{it.emoji}<span style={{fontSize:7,marginLeft:2,color:n>0?"#8fd8b0":"#553"}}>{n}</span></span>:<span style={{fontSize:8}}>·</span>}
        </button>;
      })}
    </div>
  );
  const StatBar = ({label,value,color,thick}:{label:string;value:number;color:string;thick?:boolean}) => (
    <div style={{marginBottom:6}}>
      <div style={{display:"flex",justifyContent:"space-between",fontSize:9,color:"#aaa",fontFamily:"'Press Start 2P',monospace",marginBottom:2}}>
        <span>{label}</span><span>{Math.round(value)}%</span>
      </div>
      <div style={{height:thick?18:8,background:"#111",border:"1px solid #333",borderRadius:2,overflow:"hidden",position:"relative"}}>
        <div style={{height:"100%",width:`${value}%`,background:color,transition:"width 0.3s",borderRadius:2}}/>
        {thick&&<div style={{position:"absolute",inset:0,background:"repeating-linear-gradient(90deg,transparent,transparent 8px,rgba(255,255,255,0.05) 8px,rgba(255,255,255,0.05) 9px)",pointerEvents:"none"}}/>}
      </div>
    </div>
  );

  const tierColor: Record<number,string>={1:"#888",2:"#00aaff",3:"#ff6b35",4:"#9933ff"};

  // ---- SCREENS ----

  if(screen==="title") return (
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",animation:"fadeIn 0.3s ease",position:"relative",overflow:"hidden"}}>
      <TitleScene map={VENUES.dicks.map} venueKey="dicks" avatarId={avatar?.id??"deadhead"}/>
      <div style={{position:"absolute",inset:0,background:"radial-gradient(ellipse at center, rgba(10,10,10,0.35) 0%, rgba(10,10,10,0.92) 75%)",pointerEvents:"none"}}/>
      <style>{`${pf} @keyframes flicker{0%,100%{opacity:1}92%{opacity:1}93%{opacity:.4}95%{opacity:1}97%{opacity:.7}} @keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{textAlign:"center",padding:40,position:"relative",zIndex:1}}>
        <div style={{fontSize:56,marginBottom:16,animation:"pulse 2s infinite"}}>🎪</div>
        <h1 style={{color:"#00ff88",fontSize:20,letterSpacing:2,animation:"flicker 4s infinite",marginBottom:8,textShadow:"0 0 20px #00ff88"}}>FESTIVAL</h1>
        <h1 style={{color:"#ff6b35",fontSize:14,letterSpacing:4,marginBottom:40,textShadow:"0 0 20px #ff6b35"}}>SURVIVOR</h1>
        <p style={{color:"#666",fontSize:8,marginBottom:40,lineHeight:2}}>NAVIGATE THE GROUNDS<br/>AVOID WOOKS & SECURITY<br/>SURVIVE THE WEEKEND</p>
        <button onClick={()=>goTo("avatar")} style={{background:"transparent",border:"2px solid #00ff88",color:"#00ff88",padding:"12px 32px",fontSize:10,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",letterSpacing:2,textShadow:"0 0 10px #00ff88",boxShadow:"0 0 20px #00ff8844"}}>▶ PRESS START</button>
        {cp&&<div style={{marginTop:16}}><button data-btn="continue" onClick={resumeRun} style={{background:"transparent",border:"2px solid #ffb040",color:"#ffb040",padding:"10px 20px",fontSize:8,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",letterSpacing:1,lineHeight:1.6}}>⏵ CONTINUE RUN<br/><span style={{fontSize:6,color:"#c89050"}}>{checkpointLabel(cp).toUpperCase()}</span></button></div>}
        {cloudEnabled&&<div style={{marginTop:16,display:"flex",gap:10,justifyContent:"center"}}>
          <button data-btn="leaderboard" onClick={()=>goTo("leaderboard")} style={{background:"transparent",border:"2px solid #ffd84a",color:"#ffd84a",padding:"8px 14px",fontSize:7,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>🏆 LEADERBOARD</button>
          <button data-btn="sync" onClick={()=>goTo("sync")} style={{background:"transparent",border:"2px solid #60f0ff",color:"#60f0ff",padding:"8px 14px",fontSize:7,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>☁ SYNC</button>
          <button data-btn="feedback" onClick={openFeedback} style={{background:"transparent",border:"2px solid #3ee08a",color:"#3ee08a",padding:"8px 14px",fontSize:7,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>💬 FEEDBACK</button>
        </div>}
        <p style={{color:"#555",fontSize:7,marginTop:40,lineHeight:2}}>{IS_TOUCH?"D-pad to move • A to interact • B for your bag":"WASD/arrows • Space/Enter to interact • I = inventory"}</p>
      </div>
    </div>
  );

  if(screen==="travel"&&travelKey){ const tv=VENUES[travelKey]; return <Travel venueKey={travelKey} venueName={tv.name} venueEmoji={tv.emoji} cash={120+(levelRef.current>=2?20:0)} onDone={(fx,mode)=>{ tripRef.current=fx; const c0=careerRef.current; const c1={...c0,trips:c0.trips+1,flights:c0.flights+(mode.indexOf("fly")>=0?1:0)}; careerRef.current=c1; setCareer(c1); goToVenue(travelKey); }} onBack={()=>goTo("select")}/>; }
  if(screen==="badges") return <BadgesScreen views={badgeViews(badgeCtx(career))} title={(()=>{ const t=topBadge(badgeCtx(career)); return t?`${t.badge.name} (${BADGE_TIERS[t.tier]})`:""; })()} onBack={()=>goTo("select")}/>;
  if(screen==="leaderboard") return <LeaderboardScreen venues={(Object.entries(VENUES) as [VenueKey,typeof VENUES[VenueKey]][]).filter(([,v])=>v.tier<=4).map(([key,v])=>({key,name:v.name,emoji:v.emoji}))} startKey={boardKey} onBack={()=>{setBoardKey(undefined);goTo("title");}}/>;
  if(screen==="sync") return <SyncScreen on={syncEnabled} busy={syncBusy} message={syncMsg} onTurnOn={turnOnSync} onAdopt={adoptCode} onBack={()=>{setSyncMsg("");goTo("title");}}/>;

  if(screen==="avatar") return (
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",padding:20,animation:"fadeIn 0.3s ease"}}>
      <style>{`${pf} .av:hover{border-color:#00ff88!important;transform:scale(1.04);} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <h2 style={{color:"#00ff88",fontSize:14,marginBottom:8,textShadow:"0 0 10px #00ff88"}}>PICK YOUR CHARACTER</h2>
      <p style={{color:"#444",fontSize:8,marginBottom:32}}>EACH HAS A UNIQUE PERK</p>
      <div style={{display:"flex",gap:12,flexWrap:"wrap",justifyContent:"center"}}>
        {AVATARS.map((av,i)=>(
          <div key={av.id} className="av" onClick={()=>{setCursor(i);chooseAvatar(av);goTo("crew");}} style={{background:cursor===i?"#0d1f0d":"#111",border:`2px solid ${cursor===i?"#00ff88":avatar?.id===av.id?"#3a5e3a":"#333"}`,padding:20,width:160,cursor:"pointer",transition:"all 0.2s",textAlign:"center"}}>
            <div style={{fontSize:40,marginBottom:12}}>{av.emoji}</div>
            <div style={{color:cursor===i?"#00ff88":"#fff",fontSize:9,marginBottom:8}}>{cursor===i?"▶ ":""}{av.name}</div>
            <div style={{color:"#888",fontSize:7,marginBottom:12,lineHeight:1.8}}>{av.desc}</div>
            <div style={{color:"#00ff88",fontSize:6,lineHeight:1.8,borderTop:"1px solid #222",paddingTop:8}}>✦ {av.perk}</div>
          </div>
        ))}
      </div>
      <div data-section="bathroom" style={{marginTop:28,textAlign:"center",maxWidth:560}}>
        <div style={{color:"#60a0ff",fontSize:8,letterSpacing:2,marginBottom:6}}>🚽 BATHROOM STYLE <span style={{color:"#555"}}>(OPTIONAL)</span></div>
        <div style={{color:"#555",fontSize:6,lineHeight:1.8,marginBottom:10}}>HOW YOU HANDLE A PORTA-JOHN. NO RIGHT ANSWER, AND IT ONLY CHANGES THE MINIGAME. {IS_TOUCH?"TAP":"UP/DOWN OR TAP"} TO CHANGE.</div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",justifyContent:"center"}}>
          {BATHROOM_STYLES.map(b=>(
            <button key={b.id} data-bathroom={b.id} onClick={()=>setBathroom(b.id)} style={{background:bathroom===b.id?"#0d1a2a":"#111",border:`2px solid ${bathroom===b.id?"#60a0ff":"#333"}`,color:bathroom===b.id?"#60a0ff":"#888",padding:"10px 12px",width:170,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",textAlign:"center"}}>
              <div style={{fontSize:9,marginBottom:6}}>{bathroom===b.id?"▶ ":""}{b.emoji} {b.name}</div>
              <div style={{fontSize:6,lineHeight:1.7,color:"#777"}}>{b.desc}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  if(screen==="crew") return (
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",padding:20,animation:"fadeIn 0.3s ease"}}>
      <style>{`${pf} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{fontSize:40,marginBottom:16}}>👥</div>
      <h2 style={{color:"#00ff88",fontSize:12,marginBottom:8,textShadow:"0 0 10px #00ff88"}}>BUILD YOUR CREW</h2>
      <p style={{color:"#444",fontSize:7,marginBottom:32,textAlign:"center",lineHeight:2}}>WHO'S ON TOUR WITH YOU?<br/>THEY'LL HAVE YOUR BACK OUT THERE.</p>
      <div style={{display:"flex",flexDirection:"column",gap:12,width:"100%",maxWidth:320}}>
        {crewInput.map((name,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{color:"#555",fontSize:10}}>#{i+1}</span>
            <input value={name} onChange={e=>setCrewInput(p=>{const n=[...p];n[i]=e.target.value;return n;})}
              placeholder={["Zach","Sarah","Dave","Kira"][i]} maxLength={12}
              style={{flex:1,background:"#111",border:"1px solid #333",color:"#fff",padding:"10px 12px",fontFamily:"'Press Start 2P',monospace",fontSize:8,outline:"none"}}/>
          </div>
        ))}
      </div>
      <button onClick={()=>{setCrew(crewInput.filter(Boolean));goTo("select");}}
        style={{marginTop:32,background:"transparent",border:"2px solid #00ff88",color:"#00ff88",padding:"12px 32px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",textShadow:"0 0 10px #00ff88"}}>
        LET'S GO 🤘
      </button>
      <button onClick={()=>{setCrew([]);goTo("select");}}
        style={{marginTop:12,background:"transparent",border:"none",color:"#333",padding:"8px",fontSize:7,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>
        skip (solo run)
      </button>
    </div>
  );

  if(screen==="outfit") return (
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",padding:20,animation:"fadeIn 0.3s ease"}}>
      <style>{`${pf} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <h2 style={{color:"#ff40d0",fontSize:13,marginBottom:6,textShadow:"0 0 10px #ff40d0"}}>YOUR LOOK</h2>
      <p style={{color:"#555",fontSize:7,marginBottom:18,lineHeight:1.9,textAlign:"center",maxWidth:520}}>DRESS HOWEVER YOU LIKE. VENDORS AT EVERY VENUE SELL, TRADE AND SOMETIMES GIVE AWAY CLOTHES AND TRINKETS. YOU OWN {wardrobe.length} PIECE{wardrobe.length===1?"":"S"}.</p>
      <div style={{display:"flex",gap:24,flexWrap:"wrap",justifyContent:"center",alignItems:"flex-start",maxWidth:820}}>
        <div style={{textAlign:"center"}}>
          <OutfitPreview avatarId={avatar?.id??"dreads"} outfit={outfit}/>
          <div style={{color:"#888",fontSize:7,marginTop:8}}>{avatar?.name}</div>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:10,minWidth:260,flex:"1 1 280px",maxWidth:380}}>
          {SLOTS.map((sl,si)=>{
            const sel=slotCursor===si;
            const items=itemsFor(sl.id).filter(it=>owns(wardrobe,it.id));
            const cur=itemById(outfit[sl.id]);
            return (
              <div key={sl.id} data-slot={sl.id} onClick={()=>setSlotCursor(si)} style={{background:sel?"#1a0d1a":"#111",border:`2px solid ${sel?"#ff40d0":"#333"}`,padding:10}}>
                <div style={{color:sel?"#ff40d0":"#888",fontSize:8,marginBottom:8}}>{sel?"▶ ":""}{sl.emoji} {sl.label}: {cur?.name}{cur?.merch?" · MERCH":cur?.style?` · ${STYLE_NAMES[cur.style]}`:""}</div>
                <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                  {items.map(it=>{
                    const on=outfit[sl.id]===it.id;
                    return <button key={it.id} data-item={it.id} title={it.desc}
                      onClick={()=>{ setSlotCursor(si); sfx("select"); setOutfit(o=>({...o,[sl.id]:it.id})); }}
                      style={{background:on?"#2a102a":"#0a0a0a",border:`2px solid ${on?"#ff40d0":"#2a2a2a"}`,color:on?"#ff40d0":"#aaa",padding:"6px 7px",fontSize:12,cursor:"pointer",fontFamily:"'Press Start 2P',monospace",minWidth:40}}>
                      {it.emoji}</button>;
                  })}
                </div>
                {cur&&<div style={{color:"#666",fontSize:6,marginTop:8,lineHeight:1.7}}>{cur.desc}</div>}
              </div>
            );
          })}
        </div>
        <div style={{minWidth:200,flex:"0 1 230px",fontSize:6,lineHeight:2}}>
          <div style={{color:"#ffd84a",fontSize:8,marginBottom:8}}>WHAT IT DOES</div>
          {Object.keys(DRESS_CODE).map(k=>{ const m=matchCount(outfit,k); return <div key={k} data-fancy={k} style={{color:m>0?"#ff40d0":"#888",marginBottom:6}}>{STYLE_EMOJI[DRESS_CODE[k]]} {VENUES[k as VenueKey].name} IS FANCY: {STYLE_NAMES[DRESS_CODE[k]]} PIECES ADD +{Math.round(MATCH_BONUS*100)}% HEADY EACH.{m>0?` YOU HAVE ${m}.`:""}</div>; })}
          {Object.keys(DRESS_THEME).map(k=>{ const t=DRESS_THEME[k]; const m=themeCount(outfit,k); return <div key={k} data-theme={k} style={{color:m>0?"#ff40d0":"#777"}}>{STYLE_EMOJI[t.style]} {VENUES[k as VenueKey].name}: "{t.name}" ({STYLE_NAMES[t.style]}){m>0?` · ${m} FIT +${m*THEME_VIBE} VIBE`:""}</div>; })}
          <div style={{color:"#666",marginTop:8}}>NO RULES AT FESTIVALS, JUST A MOOD. A THEME IS VIBE, NEVER HEADY.</div>
          <div data-posters style={{color:"#ff9a40",marginTop:6}}>🖼️ POSTERS: {posters.length}/{MAX_POSTERS}{posters.length?" · "+posters.map(id=>{const q=parsePoster(id); return q?posterName(q):"";}).join(", "):""}</div>
          <div style={{color:"#ff40d0",marginTop:6}}>🎸 BAND MERCH IS HEADY: +{Math.round(BAND_BONUS*100)}% HEADY ANYWHERE, DOUBLE WHEN THAT BAND IS PLAYING.</div>
          <div style={{color:"#666",marginTop:6}}>🛍️ A VENUE'S OWN TEE WORN AT THAT VENUE IS CUSTY (THE LOCALS SPOT A CUSTOMER) ({MERCH_VIBE} VIBE).</div>
        </div>
      </div>
      <button onClick={()=>goTo("select")} style={{marginTop:24,background:"transparent",border:"2px solid #00ff88",color:"#00ff88",padding:"10px 28px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>DONE{IS_TOUCH?"":" (ENTER)"}</button>
      {!IS_TOUCH&&<div style={{color:"#444",fontSize:6,marginTop:10}}>UP/DOWN: PIECE · LEFT/RIGHT: CHANGE</div>}
    </div>
  );

  if(screen==="select") return (
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",padding:20,animation:"fadeIn 0.3s ease"}}>
      <style>{`${pf} .vc:hover{border-color:#00ff88!important;transform:scale(1.02);} .vc.locked{opacity:0.35;cursor:not-allowed;pointer-events:none;} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:24}}>
        <div style={{fontSize:28}}>{avatar?.emoji}</div>
        <div>
          <h2 style={{color:"#00ff88",fontSize:12,textShadow:"0 0 10px #00ff88",marginBottom:4}}>SELECT VENUE</h2>
          <div style={{color:"#ff6b35",fontSize:8}}>REP: {rep} pts</div>
          <div style={{color:"#aa44ff",fontSize:8,marginTop:6}}>LEVEL {level}{level<LEVELS.length?` · ${xp}/${LEVELS[level].xp} XP`:" · MAX"}</div>
          <div style={{width:160,height:5,background:"#222",marginTop:4}}><div style={{height:"100%",background:"#aa44ff",width:`${level<LEVELS.length?Math.round(100*(xp-LEVELS[level-1].xp)/(LEVELS[level].xp-LEVELS[level-1].xp)):100}%`}}/></div>
        </div>
      </div>
      {level>1&&<div style={{width:"100%",maxWidth:800,marginBottom:20,color:"#777",fontSize:6,lineHeight:2}}>
        PERKS: {LEVELS.slice(1,level).map(l=>l.perk.split(":")[0]).join(" · ")}
      </div>}
      {(()=>{ const allVenueKeys=Object.keys(VENUES) as VenueKey[]; return [1,2,3,4].map(tier=>{
        const locked=rep<TIER_REQ[tier];
        const tierVenues=Object.entries(VENUES).filter(([,v])=>v.tier===tier);
        return (
          <div key={tier} style={{width:"100%",maxWidth:800,marginBottom:24}}>
            <div style={{color:locked?"#333":tierColor[tier],fontSize:9,marginBottom:10,letterSpacing:2}}>{TIER_NAMES[tier]}{locked?` — UNLOCK AT ${TIER_REQ[tier]} REP`:""}</div>
            <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
              {tierVenues.map(([key,v])=>{
                const flatIdx=allVenueKeys.indexOf(key as VenueKey);
                const isSelected=cursor===flatIdx;
                return (
                <div key={key} className={`vc${locked?" locked":""}`} onClick={()=>{ if(!locked){ setCursor(flatIdx); startTravelRef.current(key as VenueKey); } }}
                  style={{background:isSelected?"#0d1a0d":"#111",border:`2px solid ${isSelected?"#00ff88":"#333"}`,padding:16,flex:"1 1 150px",maxWidth:220,boxSizing:"border-box",cursor:"pointer",transition:"all 0.2s"}}>
                  <div style={{fontSize:28,marginBottom:8}}>{v.emoji}</div>
                  <div style={{color:isSelected?"#00ff88":"#fff",fontSize:9,marginBottom:4}}>{isSelected?"▶ ":""}{v.name}{key===TUTORIAL_VENUE&&<span style={{color:"#ffd84a",fontSize:6,marginLeft:6}}>TUTORIAL</span>}</div>
                  <div style={{color:"#888",fontSize:7,marginBottom:8}}>{v.location}</div>
                  <div style={{color:"#aaa",fontSize:6,lineHeight:1.8,marginBottom:8}}>{v.desc}</div>
                  <div style={{display:"flex",gap:2,marginBottom:8}}>
                    {Array.from({length:4}).map((_,i)=><span key={i} style={{color:i<v.difficulty?"#ff6b35":"#222",fontSize:10}}>⚡</span>)}
                  </div>
                  <div style={{color:"#00ff88",fontSize:6}}>+{v.repReward} rep on win</div>
                  {DRESS_CODE[key]&&<div data-dress={key} style={{color:"#ff40d0",fontSize:6,marginTop:6}}>{STYLE_EMOJI[DRESS_CODE[key]]} FANCY: DRESS UP{matchCount(outfit,key)>0?` · +${Math.round(MATCH_BONUS*matchCount(outfit,key)*100)}%`:""}</div>}
                  {DRESS_THEME[key]&&<div data-theme-card={key} style={{color:themeCount(outfit,key)>0?"#ff40d0":"#666",fontSize:6,marginTop:6}}>{STYLE_EMOJI[DRESS_THEME[key].style]} THEME: {DRESS_THEME[key].name.toUpperCase()}</div>}
                  {bestHeady[key]!==undefined&&<div style={{color:"#aa44ff",fontSize:6,marginTop:6}}>BEST: {bestHeady[key]} HEADY</div>}
                </div>
                );
              })}
            </div>
          </div>
        );
      }); })()}
      <button data-action="outfit" onClick={()=>goTo("outfit")} style={{marginTop:8,marginBottom:8,background:"#1a0d1a",border:"2px solid #ff40d0",color:"#ff40d0",padding:"10px 22px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>👕 YOUR LOOK{IS_TOUCH?"":" (O)"}</button>
      <button data-action="badges" onClick={()=>goTo("badges")} style={{marginBottom:8,background:"#1a1608",border:"2px solid #ffd84a",color:"#ffd84a",padding:"10px 22px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>🏅 BADGES{IS_TOUCH?"":" (B)"}</button>
      {cloudEnabled&&<button data-action="feedback" onClick={openFeedback} style={{marginBottom:8,background:"#0a1a10",border:"2px solid #3ee08a",color:"#3ee08a",padding:"10px 22px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>💬 FEEDBACK</button>}
      <button onClick={()=>goTo("crew")} style={{marginTop:8,background:"transparent",border:"1px solid #333",color:"#555",padding:"8px 20px",fontSize:8,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>← BACK</button>
      {(rep>0||xp>0)&&<button onClick={()=>{
        if(!window.confirm("Reset all progress? Rep, levels, perks and best scores will be erased.")) return;
        setRep(0); setXp(0); setBestHeady({}); setCursor(0);
      }} style={{marginTop:16,background:"transparent",border:"none",color:"#3a3a3a",padding:"6px",fontSize:6,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>reset progress</button>}
    </div>
  );

  if(screen==="busted") return (
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",animation:"fadeIn 0.3s ease"}}>
      <style>{`${pf} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{fontSize:64,marginBottom:24}}>🚔</div>
      <h1 style={{color:"#ff4444",fontSize:16,marginBottom:16,textShadow:"0 0 20px #ff4444"}}>BUSTED</h1>
      <p style={{color:"#666",fontSize:9,marginBottom:8}}>3 strikes. Security escorted you out.</p>
      <p style={{color:"#444",fontSize:8,marginBottom:24}}>You lasted {steps} steps.</p>
      {xpResult&&<div style={{textAlign:"center",marginBottom:24}}>
        <div style={{color:"#aa44ff",fontSize:9}}>+{xpResult.earned} XP</div>
        {xpResult.levelUp&&<div style={{color:"#ffd84a",fontSize:9,marginTop:10,lineHeight:2,maxWidth:360}}>⬆ LEVEL {xpResult.levelUp}!<br/><span style={{color:"#ccc",fontSize:7}}>{LEVELS[xpResult.levelUp-1].perk}</span></div>}
      </div>}
      
      <div style={{display:"flex",gap:16}}>
        <button onClick={()=>{setCursor(0);if(venue) goToVenue((isAftersKey(venue.key)?runOfAfters(venue.key):venue.key) as VenueKey);}} style={{background:"transparent",border:`2px solid ${cursor===0?"#ff4444":"#333"}`,color:cursor===0?"#ff4444":"#555",padding:"10px 24px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>{cursor===0?"▶ ":""}↺ TRY AGAIN</button>
        <button onClick={()=>{setCursor(1);goTo("select");}} style={{background:"transparent",border:`2px solid ${cursor===1?"#aaa":"#333"}`,color:cursor===1?"#aaa":"#555",padding:"10px 24px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>{cursor===1?"▶ ":""}⇐ SELECT</button>
      </div>
    </div>
  );

  if(screen==="gameover") return (
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",animation:"fadeIn 0.3s ease"}}>
      <style>{`${pf} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{fontSize:64,marginBottom:24}}>💀</div>
      <h1 style={{color:"#ff4444",fontSize:18,marginBottom:16,textShadow:"0 0 20px #ff4444"}}>YOU DIDN'T SURVIVE</h1>
      <p style={{color:"#666",fontSize:9,marginBottom:8}}>{stats.hydration<=0?"Dehydration got you.":"Exhaustion took you down."}</p>
      <p style={{color:"#444",fontSize:8,marginBottom:24}}>Steps: {steps}</p>
      {xpResult&&<div style={{textAlign:"center",marginBottom:24}}>
        <div style={{color:"#aa44ff",fontSize:9}}>+{xpResult.earned} XP</div>
        {xpResult.levelUp&&<div style={{color:"#ffd84a",fontSize:9,marginTop:10,lineHeight:2,maxWidth:360}}>⬆ LEVEL {xpResult.levelUp}!<br/><span style={{color:"#ccc",fontSize:7}}>{LEVELS[xpResult.levelUp-1].perk}</span></div>}
      </div>}
      
      <div style={{display:"flex",gap:16}}>
        <button onClick={()=>{setCursor(0);if(venue) goToVenue((isAftersKey(venue.key)?runOfAfters(venue.key):venue.key) as VenueKey);}} style={{background:"transparent",border:`2px solid ${cursor===0?"#ff4444":"#333"}`,color:cursor===0?"#ff4444":"#555",padding:"10px 24px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>{cursor===0?"▶ ":""}↺ TRY AGAIN</button>
        <button onClick={()=>{setCursor(1);goTo("select");}} style={{background:"transparent",border:`2px solid ${cursor===1?"#aaa":"#333"}`,color:cursor===1?"#aaa":"#555",padding:"10px 24px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>{cursor===1?"▶ ":""}⇐ SELECT</button>
      </div>
    </div>
  );

  const inRun=!!run&&!!venue&&venue.key===run.venue;
  const runUnit=run?RUNS[run.venue].unit:"Night";
  const runCity=run?RUNS[run.venue].city:true;

  if(screen==="morning"&&morning){
    const end=endingFor(morning.ending,morning.city);
    const unit=run?RUNS[run.venue].unit:"Night";
    const homeName=run?VENUES[run.venue as VenueKey].name:"";
    const c=morning.carry;
    const nextNight=(run?.night??1)+1;
    const bar=(icon:string,label:string,v:number,color:string)=>(
      <div style={{display:"grid",gridTemplateColumns:"88px 1fr 34px",alignItems:"center",gap:8,fontSize:7,color:"#ddd"}}>
        <span>{icon} {label}</span>
        <div style={{height:7,background:"rgba(0,0,0,0.45)",border:"1px solid rgba(255,255,255,0.15)"}}><div style={{height:"100%",width:`${v}%`,background:color}}/></div>
        <span style={{textAlign:"right"}}>{Math.round(v)}</span>
      </div>
    );
    return (
      <div style={{width:"100%",minHeight:"100vh",background:"linear-gradient(180deg,#120c26 0%,#3a1c4a 38%,#a2465a 72%,#f0904a 92%,#f8c860 100%)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",padding:20,animation:"fadeIn 0.4s ease"}}>
        <style>{`${pf} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}} @keyframes rise{from{transform:translateY(10px)}to{transform:translateY(0)}}`}</style>
        <div style={{width:"100%",maxWidth:460,display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center",gap:14}}>
          <div style={{color:"#f8d8a0",fontSize:7,letterSpacing:3}}>THE MORNING AFTER {unit.toUpperCase()} {nextNight-1}{morning.clock?` · ${morning.clock}`:""}</div>
          <div style={{fontSize:56,animation:"rise 1.2s ease"}}>{end.emoji}</div>
          <h1 style={{color:"#fff4d8",fontSize:14,lineHeight:1.6,textShadow:"0 2px 0 #3a1c4a"}}>{end.title}</h1>
          <p style={{color:"#f0e0d0",fontSize:8,lineHeight:2}}>{end.text}</p>
          {morning.story.length>0&&<div style={{width:"100%",background:"rgba(10,6,20,0.55)",border:"2px solid #f8c860",padding:"12px 14px",textAlign:"left"}}>
            <div style={{color:"#f8c860",fontSize:7,letterSpacing:2,marginBottom:10}}>📖 HOW THE NIGHT WENT</div>
            {morning.story.map((l,i)=><div key={i} style={{color:"#eee",fontSize:7,lineHeight:2,marginBottom:2}}>• {l}</div>)}
          </div>}
          {morning.ending!=="straight"&&<div style={{color:"#e0c0ff",fontSize:8}}>✨ AFTERS HEADY: {morning.heady}{xpResult?` · +${xpResult.earned} XP`:""}</div>}
          {morning.ending!=="straight"&&xpResult?.levelUp&&<div style={{color:"#ffd84a",fontSize:8,lineHeight:2}}>⬆ LEVEL {xpResult.levelUp}! <span style={{color:"#eee",fontSize:7}}>{LEVELS[xpResult.levelUp-1].perk}</span></div>}
          <div style={{width:"100%",background:"rgba(10,6,20,0.6)",border:"2px solid #6878a0",padding:"12px 14px",display:"flex",flexDirection:"column",gap:7}}>
            <div style={{color:"#aab8e0",fontSize:7,letterSpacing:2,marginBottom:4,textAlign:"left"}}>YOU BRING TO {unit.toUpperCase()} {nextNight}</div>
            {bar("⚡","ENERGY",c.stats.energy,c.stats.energy<35?"#ff5050":"#ffcc00")}
            {bar("💧","WATER",c.stats.hydration,"#00aaff")}
            {bar("🎵","VIBE",c.stats.vibe,"#00ff88")}
            {bar("🔋","PHONE",c.battery,c.battery<20?"#ff5050":"#80e0a0")}
            <div style={{display:"flex",justifyContent:"space-between",fontSize:7,color:"#ddd",marginTop:2}}><span>💰 ${c.stats.cash}</span><span>🎒 {c.inventory.length} item{c.inventory.length===1?"":"s"}</span></div>
            {morning.hangover&&<div style={{color:"#ff9090",fontSize:7,textAlign:"left"}}>🤕 Hangover: -15 energy</div>}
            {c.headyBonus>0&&<div style={{color:"#e0c0ff",fontSize:7,textAlign:"left"}}>🎟️ Better spot: start with +{c.headyBonus} Heady</div>}
            {!!c.lateStart&&<div style={{color:"#ffb070",fontSize:7,textAlign:"left",lineHeight:1.8}}>😴 You overslept{morning.city?" and you'll show up late":`: you wake up at ${festClock(c.lateStart)}`}</div>}
            {c.fresh!==undefined&&!morning.city&&<div style={{color:c.fresh<40?"#c0a070":"#80c0ff",fontSize:7,textAlign:"left",lineHeight:1.8}}>🧼 Fresh: {Math.round(c.fresh)}%{vibeCap(c.fresh)<100?` (vibe max ${vibeCap(c.fresh)} until you shower)`:""}</div>}
          </div>
          <button onClick={startNextNight} style={{background:"rgba(10,6,20,0.5)",border:"2px solid #fff4d8",color:"#fff4d8",padding:"12px 28px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",marginTop:4}}>▶ {unit.toUpperCase()} {nextNight} · {homeName.toUpperCase()}</button>
        </div>
      </div>
    );
  }

  if(screen==="win") return (
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",animation:"fadeIn 0.3s ease",position:"relative",overflow:"hidden",padding:20}}>
      {venue&&<TitleScene map={venue.map} venueKey={venue.key} avatarId={avatar?.id??"deadhead"}/>}
      <div style={{position:"absolute",inset:0,background:"radial-gradient(ellipse at center, rgba(10,10,10,0.6) 0%, rgba(10,10,10,0.78) 45%, rgba(10,10,10,0.9) 85%)",pointerEvents:"none"}}/>
      <div style={{position:"relative",zIndex:1,display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center"}}>
      <style>{`${pf} @keyframes rainbow{0%{color:#ff6b35}33%{color:#00ff88}66%{color:#00aaff}100%{color:#ff6b35}} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{fontSize:64,marginBottom:24}}>🎉</div>
      <h1 style={{fontSize:16,marginBottom:16,animation:"rainbow 2s infinite"}}>{inRun?`${runUnit.toUpperCase()} ${run!.night} SURVIVED!`:"YOU SURVIVED!"}</h1>
      <p style={{color:"#00ff88",fontSize:9,marginBottom:8}}>{venue?.name} — {inRun?`${runUnit.toUpperCase()} ${run!.night} OF ${RUN_NIGHTS}`:"COMPLETE"}</p>
      <p style={{color:"#666",fontSize:8,marginBottom:4}}>Vibe: {Math.round(stats.vibe)}% | Cash: ${stats.cash} | Strikes: {strikes}</p>
      <p style={{color:"#ff6b35",fontSize:9,marginBottom:16}}>REP: {rep} pts</p>
      {newBadges.length>0&&<div data-newbadges style={{marginBottom:16,padding:"10px 18px",border:"2px solid #ffd84a",background:"#1a1608"}}>
        <div style={{color:"#ffd84a",fontSize:7,marginBottom:8,letterSpacing:2}}>🏅 NEW BADGE{newBadges.length>1?"S":""}!</div>
        {newBadges.map(b=><div key={b.name} style={{color:BADGE_COLORS[b.tier],fontSize:8,marginBottom:4}}>{b.emoji} {b.name} · {BADGE_TIERS[b.tier]}</div>)}
      </div>}
      {finalHeady>0&&(()=>{
        const rating=finalHeady>=90?"All-time show 🌟":finalHeady>=70?"Rail life 🤘":finalHeady>=50?"Front 20 🎵":finalHeady>=30?"Mid-crowd vibes 😐":"Were you really there? 🤷";
        const col=finalHeady>=90?"#aa44ff":finalHeady>=70?"#9933ff":finalHeady>=50?"#7722cc":finalHeady>=30?"#555":"#333";
        return <div style={{textAlign:"center",marginBottom:28,padding:"12px 24px",border:`2px solid ${col}`,boxShadow:`0 0 20px ${col}44`}}>
          <div style={{color:"#aa44ff",fontSize:7,marginBottom:8,letterSpacing:2}}>✨ HEADY SCORE{newBest?" — NEW BEST!":""}</div>
          <div style={{color:col,fontSize:11,marginBottom:4}}>{finalHeady} pts</div>
          <div style={{color:"#aaa",fontSize:8}}>{rating}</div>
        </div>;
      })()}
{cloudEnabled&&venue&&finalHeady>0&&!isAfters&&<ScorePanel key={venue.key+(run?.night??0)} venueKey={venue.key} heady={finalHeady} steps={finalSteps} onView={()=>{setBoardKey(venue.key);goTo("leaderboard");}}/>}
{planResult&&planResult.total>0&&<div style={{textAlign:"left",marginBottom:20,padding:"10px 18px",border:"2px solid #ffd84a",minWidth:260,maxWidth:380}}>
        <div style={{color:"#ffd84a",fontSize:7,letterSpacing:2,marginBottom:8,textAlign:"center"}}>🗓️ YOUR PLAN: {planResult.caught}/{planResult.total} ({Math.round(100*planResult.caught/planResult.total)}%)</div>
        {planResult.rows.map(r=><div key={r.band} style={{display:"flex",justifyContent:"space-between",gap:10,fontSize:6,lineHeight:2,color:r.caught?"#ccc":"#776"}}><span>{r.caught?"✅":"❌"} {r.band}</span><span>{r.pct}%</span></div>)}
        {planResult.bonus>0&&<div style={{color:"#8a8",fontSize:6,marginTop:6}}>+ {planResult.bonus} unplanned set{planResult.bonus===1?"":"s"} caught</div>}
      </div>}
{xpResult&&<div style={{textAlign:"center",marginBottom:24}}>
        <div style={{color:"#aa44ff",fontSize:9}}>+{xpResult.earned} XP</div>
        {xpResult.levelUp&&<div style={{color:"#ffd84a",fontSize:9,marginTop:10,lineHeight:2,maxWidth:360}}>⬆ LEVEL {xpResult.levelUp}!<br/><span style={{color:"#ccc",fontSize:7}}>{LEVELS[xpResult.levelUp-1].perk}</span></div>}
      </div>}
      {inRun&&run!.night<RUN_NIGHTS?(
        <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:12,maxWidth:420}}>
          <p style={{color:"#ccc",fontSize:8,lineHeight:2}}>The house lights are up. The night isn't over.<br/><span style={{color:"#888",fontSize:7}}>Whatever shape you're in tonight, you bring to {runUnit} {run!.night+1}.</span></p>
          <button onClick={()=>{setCursor(0);hitTheAfters();}} style={{...btnStyle(cursor===0?"#b070ff":"#444",cursor===0?"#d0a0ff":"#777"),fontSize:9,padding:"12px 20px",textShadow:cursor===0?"0 0 10px #b070ff":"none"}}>{cursor===0?"▶ ":""}🌙 HIT THE AFTERS</button>
          <div style={{color:"#666",fontSize:6,lineHeight:1.8,marginTop:-6}}>{runCity?<>Late-night show, a party in Room 418, terrible decisions.<br/>Get to your hotel before sunrise.</>:<>Late-night stage, a sunrise set, the wrong tent.<br/>Find your tent before sunrise.</>}</div>
          <button onClick={()=>{setCursor(1);skipTheAfters();}} style={{...btnStyle(cursor===1?"#f8f0a0":"#333",cursor===1?"#f8f0a0":"#666"),fontSize:8}}>{cursor===1?"▶ ":""}{runCity?"🛏️ STRAIGHT TO THE HOTEL":"⛺ STRAIGHT TO YOUR TENT"}</button>
          <div style={{color:"#555",fontSize:6,marginTop:-6}}>Full night's sleep. Massive FOMO.</div>
        </div>
      ):inRun?(
        <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:14}}>
          <div style={{border:"2px solid #b070ff",padding:"14px 22px",boxShadow:"0 0 20px #b070ff44",minWidth:260}}>
            <div style={{color:"#d0a0ff",fontSize:9,marginBottom:12,letterSpacing:2}}>{venue?.emoji} 3-{runUnit.toUpperCase()} RUN COMPLETE</div>
            {[0,1,2].map(i=>(
              <div key={i} style={{fontSize:7,lineHeight:2.2}}>
                <div style={{display:"flex",justifyContent:"space-between",color:"#ccc"}}><span>{runUnit} {i+1}</span><span>{run!.nightHeady[i]??0} Heady</span></div>
                {i<2&&<div style={{display:"flex",justifyContent:"space-between",color:"#887aa8"}}><span>&nbsp;&nbsp;Afters {i+1}</span><span>{run!.aftersHeady[i]??0} Heady</span></div>}
              </div>
            ))}
            <div style={{display:"flex",justifyContent:"space-between",color:"#ffd84a",fontSize:9,marginTop:10,borderTop:"1px solid #333",paddingTop:10}}><span>TOTAL</span><span>{run!.nightHeady.concat(run!.aftersHeady).reduce((a,b)=>a+b,0)}</span></div>
          </div>
          <button onClick={()=>goTo("select")} style={{background:"transparent",border:"2px solid #00ff88",color:"#00ff88",padding:"12px 28px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",textShadow:"0 0 10px #00ff88"}}>▶ PLAY AGAIN</button>
        </div>
      ):(
      <button onClick={()=>goTo("select")} style={{background:"transparent",border:"2px solid #00ff88",color:"#00ff88",padding:"12px 28px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",textShadow:"0 0 10px #00ff88"}}>▶ PLAY AGAIN</button>
      )}
      </div>
    </div>
  );

  if(screen==="game"&&venue){
    const streakMult=Math.min(5,1+Math.floor(setStreak/4));
    const landscape=layout==="landscape";

    const padBtn:React.CSSProperties={background:"#23232b",border:"2px solid #3a3a46",color:"#d8d8e0",fontSize:16,display:"flex",alignItems:"center",justifyContent:"center",touchAction:"none",userSelect:"none",WebkitUserSelect:"none",borderRadius:6,padding:0,fontFamily:"'Press Start 2P',monospace"};
    const dpadSize=landscape?132:146;
    const dpad=(
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gridTemplateRows:"1fr 1fr 1fr",width:dpadSize,height:dpadSize,gap:2,touchAction:"none"}}>
        <div/>
        <button aria-label="Up" {...holdProps("ArrowUp")} style={padBtn}>▲</button>
        <div/>
        <button aria-label="Left" {...holdProps("ArrowLeft")} style={padBtn}>◀</button>
        <div style={{background:"#23232b",borderRadius:4}}/>
        <button aria-label="Right" {...holdProps("ArrowRight")} style={padBtn}>▶</button>
        <div/>
        <button aria-label="Down" {...holdProps("ArrowDown")} style={padBtn}>▼</button>
        <div/>
      </div>
    );
    const roundBtn=(bg:string):React.CSSProperties=>({width:landscape?60:66,height:landscape?60:66,borderRadius:"50%",background:bg,border:"3px solid #1a1018",color:"#fff",fontSize:16,fontFamily:"'Press Start 2P',monospace",touchAction:"none",userSelect:"none",WebkitUserSelect:"none",boxShadow:"0 4px 0 #0a060a",padding:0});
    const abButtons=(
      <div style={{position:"relative",width:150,height:dpadSize,touchAction:"none"}}>
        <div style={{position:"absolute",left:0,bottom:8,display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
          <button aria-label="B: bag" {...tapProps(pressB)} style={roundBtn("#7a2a6a")}>B</button>
          <span style={{color:"#777",fontSize:6}}>{modal||showInventory?"BACK":"BAG"}</span>
        </div>
        <div style={{position:"absolute",right:0,top:4,display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
          <button aria-label="A: interact" {...tapProps(()=>pressKey(" "))} style={roundBtn("#a02a3a")}>A</button>
          <span style={{color:"#777",fontSize:6}}>{modal?"OK":"USE"}</span>
        </div>
      </div>
    );
    const smallBtn:React.CSSProperties={background:"#18181e",border:"1px solid #3a3a46",color:"#aaa",fontSize:6,padding:"6px 8px",borderRadius:10,fontFamily:"'Press Start 2P',monospace",touchAction:"none",userSelect:"none",WebkitUserSelect:"none",letterSpacing:1};
    const centerButtons=(
      <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:6}}>
        <button {...tapProps(()=>pressKey("p"))} style={smallBtn}>{modal?.type==="pause"?"RESUME":"PAUSE"}</button>
        <button {...tapProps(()=>pressKey("m"))} style={{...smallBtn,color:muted?"#555":"#aaa"}}>{muted?"SOUND OFF":"SOUND ON"}</button>
        {stats.vibe>=60&&homieCooldown<=0
          ? <button {...tapProps(callHomies)} style={{...smallBtn,borderColor:"#00ff88",color:"#00ff88"}}>📱 CREW</button>
          : <span style={{color:"#444",fontSize:6,textAlign:"center",lineHeight:1.6}}>{homieCooldown>0?`CREW IN ${homieCooldown}`:`CREW AT 60 VIBE`}</span>}
      </div>
    );
    const miniStat=(icon:string,v:number,color:string)=>(
      <div style={{display:"flex",flexDirection:"column",gap:3,minWidth:0}}>
        <div style={{color:"#ccc",fontSize:7,whiteSpace:"nowrap"}}>{icon} {Math.round(v)}</div>
        <div style={{height:5,background:"#222",borderRadius:2,overflow:"hidden"}}><div style={{width:`${Math.max(0,Math.min(100,v))}%`,height:"100%",background:color}}/></div>
      </div>
    );
    const statStrip=(
      <div style={{display:"flex",flexDirection:"column",gap:4,width:"100%"}}>
        <div style={{display:"grid",gridTemplateColumns:`repeat(${run?6:5},1fr)`,gap:6}}>
          {miniStat("💧",stats.hydration,stats.hydration<25?"#ff4444":stats.hydration<50?"#ffaa00":"#00aaff")}
          {miniStat("⚡",stats.energy,stats.energy<25?"#ff4444":"#ffcc00")}
          {miniStat("🎵",stats.vibe,"#00ff88")}
          {miniStat("🚽",bladder,bladder>=90?"#ff4444":bladder>=70?"#ffaa00":"#4499ff")}
          {miniStat("✨",headyPoints,"#aa44ff")}
          {run&&miniStat("🔋",battery,battery<20?"#ff4444":"#80e0a0")}
        </div>
        {beltView(true)}
        <div style={{display:"flex",gap:10,flexWrap:"wrap",fontSize:6,color:"#888",lineHeight:1.6}}>
          {inStageZone&&<span>{positionQuality>=90?"📍 SWEET SPOT":positionQuality>=55?"📍 RAIL":positionQuality>=40?"📍 GOOD SPOT":"📍 TOO FAR BACK"}</span>}
          {buzz>=15&&<span style={{color:buzz<40?"#f0e080":buzz<70?"#ffa050":"#ff70f0"}}>🍺 {buzzLabel(buzz).toUpperCase()}</span>}
          {FX_KINDS.filter(k=>fxRef.current[k].level>0).map(k=><span key={k} style={{color:FX_INFO[k].color}}>{FX_INFO[k].emoji} {fxRef.current[k].onset>0?"COMING UP":FX_INFO[k].name.toUpperCase()}</span>)}
          {setStreak>0&&<span style={{color:"#00ff88"}}>🎸 x{streakMult}</span>}
          {crewShield&&<span style={{color:"#9933ff"}}>🛡️ SHIELD</span>}
          <span>{isAfters?`🕐 ${aftersClock(steps)}`:isFestDay(venue.key)?`🕐 ${festClock(steps)}`:`${steps}/${nightEnd(venue.key)}`}</span>
          {isFestDay(venue.key)&&<span style={{color:"#ffd84a"}}>🗓️ {planRows(venue.key).filter(r=>plan.indexOf(r.key)>=0&&(watchedRef.current[r.key]||0)/(r.set.end-r.set.start)>=CAUGHT).length}/{plan.length}</span>}
          {(isFestDay(venue.key)||isFestAfters(venue.key))&&fresh<60&&<span style={{color:"#a08050"}}>🦨 MAX {vibeCap(fresh)}</span>}
          {errandOn&&errandRef.current&&<span style={{color:"#ffd84a"}}>⛺ {TENT_ERRANDS[errandRef.current.idx].item.toUpperCase()} BY {festClock(errandRef.current.deadline)}</span>}
          {goalOn&&questGoalRef.current&&<span style={{color:"#ffd84a"}}>🎯 {questGoalRef.current.label.toUpperCase()} BY {festClock(questGoalRef.current.deadline)}</span>}
          {isAfters&&myTentRef.current&&<span style={{color:"#f8e070"}}>⛺ {myTentRef.current.camp} · {myTentRef.current.color.toUpperCase()}</span>}
          {lineupFor(venue.key)&&steps<nightEnd(venue.key)&&lineupFor(venue.key)!.map((st,i)=>{
            const ph=stagePhase(st,i,steps), live=ph.headyMult>0;
            const next=st.sets.filter(x=>x.start>steps)[0];
            return <span key={st.name} style={{color:live?"#00ff88":"#8090c0"}}>{st.short}: {live?"♪ "+ph.name:next?`${next.band} ${festClock(next.start)}`:"done"}</span>;
          })}
        </div>
      </div>
    );
    const topBar=(
      <div style={{width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
        <div style={{color:"#00ff88",fontSize:8,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{venue.emoji} {venue.name}{run&&!isAfters?` ${RUNS[run.venue].unit.toUpperCase()} ${run.night}/${RUN_NIGHTS}`:""}</div>
        <div style={{display:"flex",gap:8,alignItems:"center",flexShrink:0}}>
          {bladder>=75&&<span style={{color:bladder>=90?"#ff4444":"#ffaa00",fontSize:8,animation:bladder>=90?"blink 0.6s infinite":"none"}}>🚽!</span>}
          <span style={{color:"#ff4444",fontSize:8}}>{"⚠️".repeat(strikes)}{"·".repeat(Math.max(0,3-strikes))}</span>
          <span style={{color:"#ff6b35",fontSize:8}}>${stats.cash}</span>
        </div>
      </div>
    );
    const tutBanner=tut!==null&&(
      <div style={{width:"100%",background:"#1a1600",border:"2px solid #ffd84a",padding:"6px 8px",display:"flex",alignItems:"center",gap:8,boxSizing:"border-box"}}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{color:"#ffd84a",fontSize:6,letterSpacing:1,marginBottom:4}}>TUTORIAL {tut+1}/{TUTORIAL_STEPS.length}</div>
          <div style={{color:"#fff",fontSize:7,lineHeight:1.6}}>▶ {ctlText(TUTORIAL_STEPS[tut].objective)}</div>
        </div>
        <button {...tapProps(skipTutorial)} style={{...smallBtn,fontSize:5,padding:"5px 6px",flexShrink:0}}>SKIP</button>
      </div>
    );
    const mobileCanvas=(
      <canvas ref={canvasRef} width={MOBILE_CANVAS_W} height={MOBILE_CANVAS_H} onPointerDown={()=>{ if(!modal&&msgUp()) nextMsg(); }}
        style={landscape
          ? {display:"block",height:"calc(100dvh - 56px)",maxHeight:"calc(100vh - 56px)",width:"auto",maxWidth:"100%",border:"3px solid #283040",borderRadius:4,imageRendering:"pixelated"}
          : {display:"block",width:"100%",maxWidth:"calc(52dvh * 1.111)",height:"auto",margin:"0 auto",border:"3px solid #283040",borderRadius:4,imageRendering:"pixelated"}}/>
    );
    const mobileGame=landscape?(
      <div style={{width:"100%",display:"flex",flexDirection:"column",gap:4,alignItems:"center"}}>
        {topBar}
        <div style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:10}}>{dpad}{centerButtons}</div>
          <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
            {mobileCanvas}
          </div>
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8,width:170}}>
            {tutBanner}
            {abButtons}
            {statStrip}
          </div>
        </div>
      </div>
    ):(
      <div style={{width:"100%",maxWidth:520,display:"flex",flexDirection:"column",gap:6}}>
        {topBar}
        {tutBanner}
        {mobileCanvas}
        {statStrip}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:2,touchAction:"none"}}>
          {dpad}
          {centerButtons}
          {abButtons}
        </div>
      </div>
    );

    return (
      <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",padding:layout==="desktop"?10:"6px 8px",boxSizing:"border-box",fontFamily:"'Press Start 2P',monospace",outline:"none"}}
        tabIndex={0} ref={gameRef} onKeyDown={handleKey}>
        <style>{`${pf} @keyframes blink{0%,100%{opacity:1}50%{opacity:.3}} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>

        {layout==="desktop"&&(<>
        {/* Header */}
        <div style={{width:"100%",maxWidth:900,display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
          <div style={{color:"#00ff88",fontSize:9}}>{venue.emoji} {venue.name}{run&&<span style={{color:"#d0a0ff",fontSize:7,marginLeft:10}}>{isAfters?`AFTER ${RUNS[run.venue].unit.toUpperCase()} ${run.night}`:`${RUNS[run.venue].unit.toUpperCase()} ${run.night}/${RUN_NIGHTS}`}</span>}</div>
          <div style={{display:"flex",gap:12,alignItems:"center"}}>
            {setStreak>0&&(
              <div style={{color:setStreak>=12?"#ff4444":setStreak>=8?"#ffaa00":"#00ff88",fontSize:8,
                textShadow:setStreak>=8?"0 0 8px currentColor":"none",
                animation:setStreak>=12?"blink 0.8s infinite":"none"}}>
                🎸 x{streakMult}{setStreak>=12?" ⚠️":setStreak>=8?" 🔥":""}
              </div>
            )}
            {bladder>=75&&<div style={{color:bladder>=90?"#ff4444":"#ffaa00",fontSize:8,animation:bladder>=90?"blink 0.6s infinite":"none"}}>🚽{bladder>=90?"!!":"!"}</div>}
            {crewShield&&<div style={{color:"#9933ff",fontSize:8}}>🛡️</div>}
            <div style={{color:"#ff4444",fontSize:9}}>{"⚠️".repeat(strikes)}{"⬜".repeat(Math.max(0,3-strikes))}</div>
            <div style={{color:"#ff6b35",fontSize:9}}>💰 ${stats.cash}</div>
            <div style={{color:"#00ff88",fontSize:8}}>REP {rep}</div>
          </div>
        </div>

        <div style={{display:"flex",gap:10,width:"100%",maxWidth:900}}>
          {/* Map — Three.js mount */}
          <div style={{flex:"0 0 auto"}}>
            <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} onClick={()=>{ gameRef.current?.focus(); if(!modal&&msgUp()) nextMsg(); }} style={{display:"block",border:"4px solid #283040",borderRadius:4,imageRendering:"pixelated"}}/>
            {/* Mobile controls */}
            <div style={{marginTop:6,display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
              <button onPointerDown={e=>{e.preventDefault();handleKey({key:"ArrowUp",preventDefault:()=>{}});}} style={{width:40,height:32,background:"#111",border:"1px solid #333",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:11}}>▲</button>
              <div style={{display:"flex",gap:3}}>
                <button onPointerDown={e=>{e.preventDefault();handleKey({key:"ArrowLeft",preventDefault:()=>{}});}} style={{width:40,height:32,background:"#111",border:"1px solid #333",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:11}}>◀</button>
                <button onPointerDown={e=>{e.preventDefault();handleKey({key:"ArrowDown",preventDefault:()=>{}});}} style={{width:40,height:32,background:"#111",border:"1px solid #333",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:11}}>▼</button>
                <button onPointerDown={e=>{e.preventDefault();handleKey({key:"ArrowRight",preventDefault:()=>{}});}} style={{width:40,height:32,background:"#111",border:"1px solid #333",color:"#fff",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:11}}>▶</button>
              </div>
              <button onPointerDown={e=>{e.preventDefault();handleKey({key:" ",preventDefault:()=>{}});}} style={{width:128,height:28,background:"#111",border:"1px solid #333",color:"#aaa",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:7,marginTop:2}}>SPACE: INTERACT</button>
              <button onPointerDown={()=>setShowInventory(p=>!p)} style={{width:128,height:28,background:"#111",border:"1px solid #333",color:"#aaa",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:7}}>I: INVENTORY</button>
              <button onPointerDown={e=>{e.preventDefault();handleKey({key:"p",preventDefault:()=>{}});}} style={{width:128,height:28,background:"#111",border:"1px solid #333",color:"#aaa",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:7}}>{modal?.type==="pause"?"P: RESUME":"P: PAUSE"}</button>
              <button onPointerDown={e=>{e.preventDefault();handleKey({key:"m",preventDefault:()=>{}});}} style={{width:128,height:28,background:"#111",border:"1px solid #333",color:muted?"#666":"#aaa",cursor:"pointer",fontFamily:"'Press Start 2P',monospace",fontSize:7}}>{muted?"M: SOUND OFF":"M: SOUND ON"}</button>
            </div>
          </div>

          {/* Sidebar */}
          <div style={{flex:1,display:"flex",flexDirection:"column",gap:8}}>
            {tut!==null&&(
              <div style={{background:"#1a1600",border:"2px solid #ffd84a",padding:10,boxShadow:"0 0 16px #ffd84a33"}}>
                <div style={{color:"#ffd84a",fontSize:7,letterSpacing:2,marginBottom:6}}>TUTORIAL {tut+1}/{TUTORIAL_STEPS.length}</div>
                <div style={{color:"#fff",fontSize:8,lineHeight:1.8,marginBottom:8}}>▶ {ctlText(TUTORIAL_STEPS[tut].objective)}</div>
                <button onClick={skipTutorial} style={{background:"transparent",border:"1px solid #555",color:"#999",padding:"4px 8px",fontSize:6,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>SKIP TUTORIAL</button>
              </div>
            )}
            <div style={{background:"#111",border:"1px solid #222",padding:10}}>
              <div style={{color:"#666",fontSize:7,marginBottom:8,letterSpacing:2}}>SURVIVAL STATS</div>
              <StatBar label="💧 HYDRATION" value={stats.hydration} color={stats.hydration<25?"#ff4444":stats.hydration<50?"#ffaa00":"#00aaff"} thick={true}/>
              <StatBar label="⚡ ENERGY" value={stats.energy} color={stats.energy<25?"#ff4444":"#ffcc00"}/>
              <StatBar label="🎵 VIBE" value={stats.vibe} color="#00ff88"/>
              <StatBar label="🚽 BLADDER" value={bladder} color={bladder>=90?"#ff4444":bladder>=70?"#ffaa00":"#4499ff"}/>
              <StatBar label="✨ HEADY" value={headyPoints} color="#aa44ff"/>
              {run&&<StatBar label="🔋 PHONE" value={battery} color={battery<20?"#ff4444":"#80e0a0"}/>}
              {(isFestDay(venue.key)||isFestAfters(venue.key))&&<StatBar label="🧼 FRESH" value={fresh} color={fresh<35?"#a08050":"#80c0ff"}/>}
              <div style={{marginTop:8}}>
                <div style={{color:"#666",fontSize:6,marginBottom:4,letterSpacing:2}}>🎒 BELT · KEYS 1 2 3</div>
                {beltView(false)}
              </div>
              <div style={{marginTop:6,display:"flex",flexDirection:"column",gap:3}}>
                {isAfters
                  ? <><div style={{color:"#d0a0ff",fontSize:7}}>🕐 {aftersClock(steps)} · sunrise 6:15</div>
                    {myTentRef.current&&<div style={{color:"#f8e070",fontSize:7}}>⛺ Your tent: Camp {myTentRef.current.camp}, {myTentRef.current.color}</div>}</>
                  : isFestDay(venue.key)?<div style={{color:"#d0c080",fontSize:7}}>🕐 {festClock(steps)} · ends {festClock(nightEnd(venue.key))}</div>
                  : <div style={{color:"#555",fontSize:7}}>show clock: {steps}/{nightEnd(venue.key)}</div>}
                {(isFestDay(venue.key)||isFestAfters(venue.key))&&vibeCap(fresh)<=90&&<div style={{color:"#c0a070",fontSize:6,lineHeight:1.7}}>🦨 Max vibe {vibeCap(fresh)} until you shower</div>}
                {goalOn&&questGoalRef.current&&<div style={{color:"#ffd84a",fontSize:6,lineHeight:1.7}}>🎯 Get to {questGoalRef.current.label} by {festClock(questGoalRef.current.deadline)}</div>}
                {errandOn&&errandRef.current&&<div style={{color:"#ffd84a",fontSize:6,lineHeight:1.7}}>⛺ Get the {TENT_ERRANDS[errandRef.current.idx].item} by {festClock(errandRef.current.deadline)}</div>}
                {buzz>=15&&<div style={{color:buzz<40?"#f0e080":buzz<70?"#ffa050":"#ff70f0",fontSize:7}}>🍺 {buzzLabel(buzz)}</div>}
                {FX_KINDS.filter(k=>fxRef.current[k].level>0).map(k=>{
                  const inf=FX_INFO[k], e=fxRef.current[k];
                  return <div key={k} style={{marginTop:4}}>
                    <div style={{display:"flex",justifyContent:"space-between",color:inf.color,fontSize:7}}><span>{inf.emoji} {e.onset>0?"Coming up...":inf.name}</span><span>{Math.round(fxNow[k]*100)}%</span></div>
                    <div style={{height:4,background:"#222",marginTop:3}}><div style={{height:4,width:`${Math.round(e.level)}%`,background:inf.color}}/></div>
                    <div style={{color:"#777",fontSize:6,lineHeight:1.6,marginTop:3}}>{inf.does}</div>
                  </div>;
                })}
                {currentPhase&&lineupFor(venue.key)&&<div style={{color:"#aa44ff",fontSize:7}}>
                  📍 {currentPhase.stage?currentPhase.stage.toLowerCase().replace(/^\w|\s\w/g,c=>c.toUpperCase()):"Stage"}: {currentPhase.headyMult>0?"🎸 "+currentPhase.name:currentPhase.name}
                </div>}
                {currentPhase&&!lineupFor(venue.key)&&<div style={{color:"#aa44ff",fontSize:7}}>
                  {currentPhase.isHeadliner?"🎸 "+currentPhase.name+" in progress":
                   currentPhase.headyMult>0?"🎵 Opener: "+currentPhase.name:
                   "⏳ "+currentPhase.name}
                </div>}
                {inStageZone&&<div style={{color:"#888",fontSize:6}}>
                  {positionQuality>=90?"📍 Sweet spot":positionQuality>=55?"📍 Rail":positionQuality>=40?"📍 Good spot":"📍 Too far back"}
                </div>}
              </div>
            </div>
            {lineupFor(venue.key)&&<div style={{background:"#111",border:"1px solid #222",padding:10}}>
              <div style={{color:"#666",fontSize:7,marginBottom:8,letterSpacing:2}}>LINEUP</div>
              {lineupFor(venue.key)!.map((st,i)=>(
                <div key={st.name} style={{marginBottom:8}}>
                  <div style={{color:i===stageIdxRef.current?"#ffd84a":"#8090c0",fontSize:7,marginBottom:4}}>{i===stageIdxRef.current?"▶ ":""}{st.name}</div>
                  {st.sets.map(set=>{
                    const live=steps>=set.start&&steps<set.end, done=steps>=set.end;
                    const k=setKey(i,set), planned=plan.indexOf(k)>=0;
                    const pct=Math.round(100*Math.min(1,(watchedRef.current[k]||0)/(set.end-set.start)));
                    return <div key={set.band} style={{display:"flex",justifyContent:"space-between",gap:6,fontSize:6,lineHeight:1.9,color:live?"#00ff88":done?"#444":"#aaa"}}>
                      <span>{planned?<span style={{color:"#ffd84a"}}>■ </span>:""}{live?"♪ ":""}{set.band}{set.headliner?" 👑":""}</span>
                      <span style={{whiteSpace:"nowrap"}}>{live?`LIVE${pct?` ${pct}%`:""}`:done?(planned?(pct>=CAUGHT*100?"✅":"❌"):"done"):festClock(set.start)}</span>
                    </div>;
                  })}
                </div>
              ))}
              <div style={{color:"#555",fontSize:6,lineHeight:1.8}}><span style={{color:"#ffd84a"}}>■</span> your plan: {planRows(venue.key).filter(r=>plan.indexOf(r.key)>=0&&(watchedRef.current[r.key]||0)/(r.set.end-r.set.start)>=CAUGHT).length}/{plan.length} caught. Watch half a set to count it. 👑 closes the night.</div>
            </div>}
            <div style={{background:"#111",border:"1px solid #222",padding:10}}>
              <div style={{color:"#666",fontSize:7,marginBottom:6,letterSpacing:2}}>MAP KEY</div>
              {isAfters&&<div style={{color:"#d0a0ff",fontSize:6,lineHeight:1.8,marginBottom:8}}>{isFestAfters(venue.key)?"🪧 Walk into a tent to check if it's yours. Walk into signs and campfires to visit":"🚪 Walk into a neon door or sign to go in"}</div>}
              {[["🎸","Stage"],["🟨","Heady zone"],["🌮","Vendor"],["⛺","Camp"],["💧","Water"],["🚽","Porta"],["👮","Security"],["🧟","Wook"],["🤫","Dealer"]].map(([e,l])=>(
                <div key={l} style={{display:"flex",gap:6,marginBottom:3,alignItems:"center"}}>
                  <span style={{fontSize:11}}>{e}</span><span style={{color:"#555",fontSize:6}}>{l}</span>
                </div>
              ))}
              <div style={{marginTop:6,display:"flex",alignItems:"center",gap:6}}>
                <div style={{width:12,height:12,background:"rgba(255,50,50,0.4)",border:"1px solid #f44"}}/>
                <span style={{color:"#f44",fontSize:6}}>Vision cone</span>
              </div>
            </div>
            <div style={{background:"#111",border:"1px solid #222",padding:10,flex:1}}>
              <div style={{color:"#666",fontSize:7,marginBottom:6,letterSpacing:2}}>EVENT LOG</div>
              {log.length===0
                ? <div style={{color:"#333",fontSize:7}}>Move to explore...</div>
                : log.map((m,i)=><div key={i} style={{color:i===0?"#ccc":"#444",fontSize:7,marginBottom:5,lineHeight:1.8}}>{m}</div>)}
            </div>
          </div>
        </div>

        {/* Homie button */}
        <div style={{width:"100%",maxWidth:900,marginTop:6}}>
          {stats.vibe>=60?(
            <button onClick={callHomies} disabled={homieCooldown>0} style={{
              width:"100%",background:"transparent",
              border:`2px solid ${homieCooldown>0?"#333":stats.vibe>=90?"#9933ff":stats.vibe>=75?"#ff6b35":"#00ff88"}`,
              color:homieCooldown>0?"#333":stats.vibe>=90?"#9933ff":stats.vibe>=75?"#ff6b35":"#00ff88",
              padding:"8px",fontSize:8,fontFamily:"'Press Start 2P',monospace",cursor:homieCooldown>0?"not-allowed":"pointer",
              textShadow:homieCooldown>0?"none":"0 0 8px currentColor",letterSpacing:1,
            }}>
              {homieCooldown>0?`📵 HOMIES ON COOLDOWN (${homieCooldown} steps)`:stats.vibe>=90?"✨ CALL THE CREW — FULL SEND UNLOCKED":stats.vibe>=75?"🔥 CALL THE CREW — GOOD STUFF AVAILABLE":"📱 CALL THE CREW"}
            </button>
          ):(
            <div style={{textAlign:"center",color:"#333",fontSize:7,padding:6}}>📵 GET YOUR VIBE UP TO CALL THE CREW ({Math.round(stats.vibe)}/60)</div>
          )}
        </div>

        </>)}

        {layout!=="desktop"&&mobileGame}

        {/* INVENTORY OVERLAY */}
        {showInventory&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.9)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200}} onClick={()=>{ if(Date.now()-bagOpenedAtRef.current>500) setShowInventory(false); }}>
            <div style={{background:"#111",border:"2px solid #ff6b35",padding:28,maxWidth:400,width:"90%"}} onClick={e=>e.stopPropagation()}>
              <div style={{color:"#ff6b35",fontSize:10,marginBottom:16,letterSpacing:2}}>🎒 INVENTORY ({inventory.length}/8)</div>
              {inventory.length===0&&<div style={{color:"#444",fontSize:8,marginBottom:16}}>Empty. Go find some stuff.</div>}
              {inventory.map((item,i)=>(
                <div key={item.uid||i} style={{display:"flex",alignItems:"center",gap:10,marginBottom:8,padding:8,background:inventoryCursor===i?"#191919":"#0a0a0a",border:`1px solid ${inventoryCursor===i?"#ff6b35":"#222"}`}}>
                  {inventoryCursor===i&&<span style={{color:"#ff6b35",fontSize:12,minWidth:12}}>▶</span>}
                  <span style={{fontSize:18}}>{item.emoji}</span>
                  <div style={{flex:1}}>
                    <div style={{color:"#ccc",fontSize:8}}>{item.name}</div>
                    <div style={{color:"#666",fontSize:7,marginTop:2}}>{item.desc}</div>
                    {itemDoes(item.id)&&<div style={{color:FX_INFO[ITEM_FX[item.id][0]].color,fontSize:6,marginTop:4,lineHeight:1.6}}>{itemDoes(item.id)}</div>}
                  </div>
                  <span style={{fontSize:12}}>{item.riskLabel}</span>
                  <div style={{display:"flex",gap:3}}>
                    {[0,1,2].map(sl=><button key={sl} data-pin={sl} title={`Pin to belt slot ${sl+1}`} onClick={()=>beltPin(sl,item.id)} style={{background:belt[sl]===item.id?"#1a3a2a":"transparent",border:`1px solid ${belt[sl]===item.id?"#2a8a5a":"#333"}`,color:belt[sl]===item.id?"#8fd8b0":"#666",padding:"4px 5px",fontSize:7,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>{sl+1}</button>)}
                  </div>
                  <button onClick={()=>{
                    takeItem(item);
                    setInventory(p=>p.filter((_,j)=>j!==i));
                  }} style={{background:"transparent",border:"1px solid #444",color:"#aaa",padding:"4px 8px",fontSize:7,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>USE</button>
                </div>
              ))}
              <div style={{color:"#333",fontSize:6,fontFamily:"'Press Start 2P',monospace",textAlign:"center",marginTop:8,marginBottom:4}}>↑↓ SELECT · ENTER USE · 1 2 3 PIN TO BELT</div>
              <button onClick={()=>setShowInventory(false)} style={{marginTop:4,background:"transparent",border:"1px solid #333",color:"#555",padding:"8px 20px",fontSize:8,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",width:"100%"}}>CLOSE [I/ESC]</button>
            </div>
          </div>
        )}

        {/* TILE MODAL */}
        {modal?.type==="tile"&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.85)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}}>
            <div style={{background:"#111",border:"2px solid #00ff88",padding:28,maxWidth:340,textAlign:"center",boxShadow:"0 0 40px #00ff8833"}}>
              <div style={{fontSize:32,marginBottom:12}}>
                {modal.tile===T.STAGE?"🎸":modal.tile===T.VENDOR?"🌮":modal.tile===T.WATER?"💧":modal.tile===T.TENT?"⛺":modal.tile===T.PORTA?"🚽":modal.tile===T.PATH?"🎸":"🤘"}
              </div>
              <div style={{color:"#00ff88",fontSize:9,marginBottom:20}}>
                {modal.tile===T.STAGE?"MAIN STAGE":modal.tile===T.VENDOR?"VENDOR":modal.tile===T.WATER?(isFestDay(venue?.key)?"WATER & SHOWERS":"WATER STATION"):modal.tile===T.TENT?"YOUR TENT":modal.tile===T.PORTA?"PORTA-POTTIES":modal.tile===T.PATH?"THE LOT":"CROWD ZONE"}
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                {getTileActions(modal.tile,venue?.key).map((action,i)=>{
                  const active=modalCursor===i;
                  const isNM=action==="never_mind";
                  const [label,color]:(string[])=
                    action==="watch"?["🎸 WATCH THE SET (+10 vibe)","#00ff88"]:
                    action==="burrito"?["🌮 BURRITO ($8, +20 energy)","#ff6b35"]:
                    action==="beer"?["🍺 BEER ($14, +10 vibe)","#ffcc00"]:
                    action==="jobs"?["💼 ODD JOBS (earn cash)","#80e080"]:
                    action==="merch"?["🛍️ MERCH & TRINKETS","#ff40d0"]:
                    action==="drink"?["💧 DRINK UP (+40 hydration)","#00aaff"]:
                    action==="shower"?[`🚿 SHOWER ($${SHOWER_COST}, ${freshRef.current<60?"you need it":"stay fresh"})`,"#80b0ff"]:
                    action==="rest"?["⛺ REST (+25 energy)","#9933ff"]:
                    action==="use"?["🚽 USE IT (+5 energy)","#888"]:
                    action==="push"?["🤘 PUSH TO RAIL (+20 vibe, -10 energy)","#00ff88"]:
                    ["NEVER MIND [ESC]","#333"];
                  return (
                    <button key={action} onClick={()=>{setModalCursor(i);if(isNM) setModal(null); else handleTileInteract(action);}}
                      style={{...btnStyle(color,isNM?"#555":undefined),outline:active?`2px solid ${color}`:"none",outlineOffset:3}}>
                      {active?"▶ ":""}{label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* DEALER MODAL */}
        {modal?.type==="dealer"&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.88)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}}>
            <div style={{background:"#0a0a1a",border:"2px solid #9933ff",padding:28,maxWidth:360,boxShadow:"0 0 40px #9933ff33"}}>
              <div style={{fontSize:32,marginBottom:8,textAlign:"center"}}>🤫</div>
              <div style={{color:"#9933ff",fontSize:9,marginBottom:4,textAlign:"center",letterSpacing:2}}>DEALER</div>
              <div style={{color:"#555",fontSize:7,marginBottom:16,textAlign:"center"}}>"I got what you need..."</div>
              {(VENUE_ITEMS[venue.key as keyof typeof VENUE_ITEMS]||[]).map((id,idx)=>{
                const item=ITEMS.find(i=>i.id===id);
                if(!item) return null;
                const disc=(avatar?.id==="dreads"&&item.risk>0)||(avatar?.id==="cowboy"&&item.risk===0)?0.9:1;
                const price=Math.round(item.price*disc);
                const active=modalCursor===idx;
                return (
                  <div key={id} style={{display:"flex",alignItems:"center",gap:10,marginBottom:8,padding:8,background:active?"#191919":"#111",border:`1px solid ${active?"#9933ff":"#222"}`,cursor:"pointer"}} onClick={()=>{setModalCursor(idx);handleBuyItem(id);}}>
                    {active&&<span style={{color:"#9933ff",fontSize:12}}>▶</span>}
                    <span style={{fontSize:18}}>{item.emoji}</span>
                    <div style={{flex:1}}>
                      <div style={{color:"#ccc",fontSize:7}}>{item.name}</div>
                      <div style={{color:"#666",fontSize:6,marginTop:2}}>{item.desc}</div>
                      {itemDoes(item.id)&&<div style={{color:FX_INFO[ITEM_FX[item.id][0]].color,fontSize:6,marginTop:4,lineHeight:1.6}}>{itemDoes(item.id)}</div>}
                    </div>
                    <div style={{textAlign:"right"}}>
                      <div style={{color:"#ff6b35",fontSize:8}}>${price}</div>
                      <div style={{fontSize:10}}>{item.riskLabel}</div>
                    </div>
                  </div>
                );
              })}
              {inventory.length>0&&(
                <>
                  <div style={{color:"#9933ff",fontSize:6,letterSpacing:2,marginTop:14,marginBottom:6,borderTop:"1px solid #2a0044",paddingTop:10}}>── SELL YOUR STUFF ──</div>
                  {inventory.map((item,idx)=>{
                    const mult=avatar?.id==="dreads"?0.6:0.5;
                    const earned=Math.max(1,Math.round(item.price*mult));
                    const buyLen=(VENUE_ITEMS[venue.key as keyof typeof VENUE_ITEMS]||[]).length;
                    const active=modalCursor===buyLen+idx;
                    return (
                      <div key={item.uid||idx} style={{display:"flex",alignItems:"center",gap:10,marginBottom:6,padding:"6px 8px",background:active?"#1a0a1a":"#0d000d",border:`1px solid ${active?"#9933ff":"#1a0022"}`,cursor:"pointer"}} onClick={()=>{setModalCursor(buyLen+idx);handleSellItem(item);}}>
                        {active&&<span style={{color:"#9933ff",fontSize:12}}>▶</span>}
                        <span style={{fontSize:16}}>{item.emoji}</span>
                        <div style={{flex:1}}>
                          <div style={{color:"#aaa",fontSize:7}}>{item.name}</div>
                        </div>
                        <div style={{color:"#00ff88",fontSize:8}}>+${earned}</div>
                        <div style={{fontSize:9}}>{item.riskLabel}</div>
                      </div>
                    );
                  })}
                </>
              )}
              {(()=>{const wai=(VENUE_ITEMS[venue.key as keyof typeof VENUE_ITEMS]||[]).length+inventory.length; const active=modalCursor===wai; return <button onClick={()=>setModal(null)} style={{...btnStyle("#333","#555"),marginTop:8,outline:active?"2px solid #555":"none",outlineOffset:3}}>{active?"▶ ":""}WALK AWAY [ESC]</button>;})()}
            </div>
          </div>
        )}

        {/* SECURITY MODAL */}
        {modal?.type==="security"&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.88)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}}>
            <div style={{background:"#0a0000",border:"2px solid #ff4444",padding:28,maxWidth:360,textAlign:"center"}}>
              <div style={{fontSize:36,marginBottom:12}}>👮</div>
              <div style={{color:"#ff4444",fontSize:9,marginBottom:12,letterSpacing:2}}>
                BUSTED — STRIKE {modal.newStrikes}/3
              </div>
              <div style={{color:"#aaa",fontSize:8,lineHeight:2,marginBottom:20}}>
                Found your {modal.item.name}. Confiscated. {modal.newStrikes>=3?"You're out.":modal.newStrikes===2?"One more strike and you're out.":"Two more strikes and you're out."}
              </div>
              <button onClick={resolveModal} style={btnStyle("#ff4444")}>OK [ENTER]</button>
            </div>
          </div>
        )}

        {/* HOMIE MODAL */}
        {modal?.type==="homie"&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.88)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}}>
            <div style={{background:"#0a1a0a",border:"2px solid #00ff88",padding:28,maxWidth:380,width:"90%",boxShadow:"0 0 40px #00ff8833"}}>
              <div style={{fontSize:32,marginBottom:8,textAlign:"center"}}>📱</div>
              <div style={{color:"#00ff88",fontSize:9,marginBottom:4,textAlign:"center",letterSpacing:2}}>{modal.homie?.toUpperCase()} PICKED UP</div>
              <div style={{color:"#555",fontSize:7,marginBottom:20,textAlign:"center"}}>"Say less, I'm already moving."</div>
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                {modal.options.map((opt,i)=>{
                  const active=modalCursor===i;
                  return (
                    <button key={i} onClick={()=>{setModalCursor(i);resolveHomie(opt);}} style={{background:active?"#0d1a0d":"#111",border:`1px solid ${active?"#00ff88":"#333"}`,color:active?"#00ff88":"#ccc",padding:"10px 12px",fontSize:7,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",textAlign:"left",lineHeight:2}}>
                      <div>{active?"▶ ":""}{opt.label}</div>
                      <div style={{color:active?"#558855":"#555",fontSize:6}}>{opt.desc}</div>
                    </button>
                  );
                })}
                        {(()=>{const active=modalCursor===modal.options.length; return <button onClick={()=>setModal(null)} style={{...btnStyle("#333","#555"),marginTop:4,outline:active?"2px solid #555":"none",outlineOffset:3}}>{active?"▶ ":""}NEVER MIND</button>;})()}
              </div>
            </div>
          </div>
        )}

        {/* BOREDOM MODAL */}
        {modal?.type==="boredom"&&(()=>{
          const ev=BOREDOM_EVENTS[modal.idx];
          const isChoice=!!(ev.yesStats||ev.yesMove||ev.noSecurity);
          return (
            <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.85)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}}>
              <div style={{background:"#0a0a1a",border:"2px solid #555",padding:28,maxWidth:360,textAlign:"center"}}>
                <div style={{fontSize:32,marginBottom:12}}>😴</div>
                <div style={{color:"#888",fontSize:8,letterSpacing:2,marginBottom:12}}>PRE-SHOW ENERGY</div>
                <div style={{color:"#aaa",fontSize:7,lineHeight:2,marginBottom:20}}>{ev.text}</div>
                {isChoice?(
                  <div style={{display:"flex",flexDirection:"column",gap:8}}>
                    <button onClick={()=>{setModalCursor(0);resolveModal();}} style={{...btnStyle("#555","#aaa"),outline:modalCursor===0?"2px solid #aaa":"none",outlineOffset:3}}>{modalCursor===0?"▶ ":""}YES</button>
                    <button onClick={()=>{setModalCursor(1);resolveModal();}} style={{...btnStyle("#333","#666"),outline:modalCursor===1?"2px solid #666":"none",outlineOffset:3}}>{modalCursor===1?"▶ ":""}NO</button>
                  </div>
                ):(
                  <button onClick={resolveModal} style={btnStyle("#555","#aaa")}>OK [ENTER]</button>
                )}
              </div>
            </div>
          );
        })()}

        {modal?.type==="porta"&&(
          <PortaPotty
            bladder={bladder}
            style={bathroom}
            wobble={0.5+buzz/100*1.3+(bladder>85?0.3:0)}
            buzz={buzzLabel(buzz)}
            indoor={venue.key==="diveBar"||venue.key==="theater"}
            avatarId={avatar?.id??"dreads"}
            touch={IS_TOUCH||layout!=="desktop"}
            onSfx={sfx}
            onDone={handlePortaDone}
          />
        )}

        {/* AFTERS CHOICE */}
        {modal?.type==="plan"&&venue&&(()=>{
          const rows=planRows(venue.key);
          const mine=rows.filter(r=>plan.indexOf(r.key)>=0);
          return (
          <div style={{position:"fixed",inset:0,background:"rgba(4,2,12,0.9)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100,padding:12}}>
            <div data-modal="plan" style={{background:"#0c0816",border:"2px solid #ffd84a",padding:"20px 18px",maxWidth:460,width:"100%",boxShadow:"0 0 40px #ffd84a33",maxHeight:"94vh",overflowY:"auto"}}>
              <div style={{color:"#ffd84a",fontSize:10,marginBottom:10,textAlign:"center",letterSpacing:2}}>🗓️ PLAN YOUR DAY</div>
              <div style={{color:"#bbb",fontSize:7,lineHeight:2,marginBottom:14}}>Pick the sets you want to see. Catch at least half of a set to count it. Hit 75% of your plan for a rep bonus. Clashing sets are marked.</div>
              <div style={{display:"flex",flexDirection:"column",gap:6}}>
                {rows.map((r,i)=>{
                  const on=plan.indexOf(r.key)>=0, active=modalCursor===i, past=r.set.end<=steps;
                  const clash=on&&mine.some(o=>o.key!==r.key&&clashes(o.set,r.set));
                  return (
                    <button key={r.key} disabled={past} onClick={()=>{setModalCursor(i);togglePlan(r.key);}} style={{display:"flex",gap:10,alignItems:"center",background:active?"#1a1228":"#110c1c",border:`1px solid ${active?"#ffd84a":on?"#6a5a20":"#2e2840"}`,color:past?"#444":on?"#fff":"#aaa",padding:"8px 10px",fontFamily:"'Press Start 2P',monospace",cursor:past?"default":"pointer",textAlign:"left"}}>
                      <span style={{fontSize:10,color:on?"#ffd84a":"#555",width:14}}>{on?"■":"□"}</span>
                      <span style={{flex:1,minWidth:0}}>
                        <span style={{display:"block",fontSize:7,lineHeight:1.8}}>{r.set.band}{r.set.headliner?" 👑":""}</span>
                        <span style={{display:"block",fontSize:6,color:"#888",lineHeight:1.8}}>{festClock(r.set.start)}–{festClock(r.set.end)} · {r.stage}{clash?<span style={{color:"#ff8a30"}}> · CLASH</span>:null}</span>
                      </span>
                    </button>
                  );
                })}
                <button onClick={()=>{setModalCursor(rows.length);confirmPlan();}} style={{...btnStyle(modalCursor===rows.length?"#ffd84a":"#555",modalCursor===rows.length?"#ffd84a":"#888"),marginTop:6}}>{modalCursor===rows.length?"▶ ":""}LET'S GO ({plan.length} SET{plan.length===1?"":"S"})</button>
              </div>
            </div>
          </div>
          );
        })()}
        {modal?.type==="choice"&&(
          <div style={{position:"fixed",inset:0,background:"rgba(4,2,12,0.86)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100,padding:12}}>
            <div data-modal="choice" data-title={modal.title} style={{background:"#0c0816",border:`2px solid ${modal.color}`,padding:"22px 20px",maxWidth:400,width:"100%",boxShadow:`0 0 40px ${modal.color}44`,maxHeight:"92vh",overflowY:"auto"}}>
              <div style={{fontSize:32,marginBottom:8,textAlign:"center"}}>{modal.emoji}</div>
              <div style={{color:modal.color,fontSize:9,marginBottom:12,textAlign:"center",letterSpacing:2,textShadow:`0 0 8px ${modal.color}`}}>{modal.title}</div>
              <div style={{color:"#ccc",fontSize:7,lineHeight:2,marginBottom:16}}>{modal.text}</div>
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                {modal.choices.map((c,i)=>{
                  const active=modalCursor===i;
                  const blocked=(!!c.cash&&stats.cash<c.cash)||(!!c.battery&&battery<c.battery);
                  return (
                    <button key={i} onClick={()=>{setModalCursor(i);pickChoice(c);}} style={{background:active?"#1a1228":"#110c1c",border:`1px solid ${active?modal.color:"#2e2840"}`,color:blocked?"#555":active?"#fff":"#bbb",padding:"9px 12px",fontSize:7,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",textAlign:"left",lineHeight:1.9}}>
                      <div>{active?"▶ ":""}{c.label}</div>
                      {(c.hint||blocked)&&<div style={{color:blocked?"#a05050":"#777",fontSize:6}}>{blocked?(c.cash&&stats.cash<c.cash?`Need $${c.cash}`:"Need phone battery"):c.hint}</div>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* PAUSE MODAL */}
        {modal?.type==="pause"&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.75)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200}}>
            <div style={{background:"#111",border:"2px solid #555",padding:32,maxWidth:280,textAlign:"center"}}>
              <div style={{fontSize:32,marginBottom:16}}>⏸</div>
              <div style={{color:"#aaa",fontSize:12,marginBottom:8,letterSpacing:4}}>PAUSED</div>
              <div style={{color:"#555",fontSize:7,lineHeight:2,marginBottom:20}}>P or ESC to resume</div>
              <div style={{display:"flex",flexDirection:"column",gap:10}}>
                <button onClick={()=>setModal(null)} style={btnStyle("#555","#999")}>▶ RESUME</button>
                {cloudEnabled&&<button data-btn="feedback" onClick={openFeedback} style={{...btnStyle("#2a6a4a","#3ee08a"),fontSize:7}}>💬 SEND FEEDBACK</button>}
                <button onClick={()=>{ setModal(null); goTo("select"); }} style={{...btnStyle("#333","#777"),fontSize:7}}>QUIT TO VENUES</button>
              </div>
            </div>
          </div>
        )}

        {/* HUD HINTS */}
        {layout==="desktop"&&<div style={{width:"100%",maxWidth:900,marginTop:4,display:"flex",flexWrap:"wrap",rowGap:6,justifyContent:"center",gap:16,color:"#777",fontSize:7,fontFamily:"'Press Start 2P',monospace",letterSpacing:1}}>
          <span>[↑↓←→] MOVE</span>
          <span>[SPC] INTERACT / NEXT</span>
          <span>[I] INVENTORY</span>
          <span>[P] PAUSE</span>
          <span>[M] {muted?"SOUND OFF":"SOUND ON"}</span>
          {padConnected&&<span style={{color:"#8ac",flexBasis:"100%",textAlign:"center"}}>🎮 A USE · B BACK · Y BAG · START PAUSE</span>}
        </div>}
      </div>
    );
  }

  return null;
}
