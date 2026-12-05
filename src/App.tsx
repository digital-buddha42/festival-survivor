import { useState, useEffect, useCallback, useRef } from "react";
import { drawFrame, createAnim, messagesIdle, visibleFanTiles, AnimState, RenderData, CANVAS_W, CANVAS_H, MOBILE_CANVAS_W, MOBILE_CANVAS_H } from "./pixel/renderer";
import { Music, Sfx } from "./audio/music";
import PortaPotty, { PortaResult } from "./ui/PortaPotty";
import TitleScene from "./ui/TitleScene";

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
};

// Big maps are drawn as text: # wall/trees, . grass/floor, S stage, c crowd, V vendor, T tent, W water, = path, P porta.
const MAP_CODES: Record<string, number> = { "#": 4, ".": 0, S: 1, c: 2, V: 3, T: 5, W: 6, "=": 7, P: 8 };
function parseMap(rows: string[]): number[][] {
  return rows.map(r => r.split("").map(ch => MAP_CODES[ch] ?? 0));
}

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
    name:"The Paramount",tier:1,location:"Downtown",emoji:"🎶",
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
    name:"Fiddler's Green",tier:2,location:"Greenwood Village, CO",emoji:"🏟️",
    difficulty:2,heat:80,repReward:50,
    desc:"Lawn rats vs pavilion snobs. You're lawn. Sneak down to the good seats.",
    bands:["Opener","String Cheese Incident"],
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
    name:"High Sierra Music Fest",tier:2,location:"Quincy, CA",emoji:"🎪",
    difficulty:2,heat:85,repReward:60,
    desc:"First real camping fest. You're not ready.",
    bands:["moe.","Leftover Salmon","Trey Anastasio Band"],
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
    name:"Bonnaroo",tier:3,location:"Manchester, TN",emoji:"🌻",
    difficulty:3,heat:95,repReward:80,
    desc:"4 days of music in the Tennessee heat.",
    bands:["Phish","String Cheese","moe.","Widespread Panic"],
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
    name:"Phish @ Dicks",tier:3,location:"Commerce City, CO",emoji:"🐟",
    difficulty:3,heat:75,repReward:80,
    desc:"Phish under Colorado stars. Start in the lot on Shakedown Street.",
    bands:["Phish"],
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
    name:"Roskilde Festival",tier:4,location:"Roskilde, Denmark",emoji:"🇩🇰",
    difficulty:4,heat:65,repReward:100,
    desc:"8 days in Denmark — survive the mud!",
    bands:["Radiohead","The National","Nick Cave"],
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
  startStep: number;
  endStep: number;
  headyMult: number;
  surpriseChance?: number;
  isHeadliner?: boolean;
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
  roskilde:[
    {name:"Pre-show",startStep:0,endStep:35,headyMult:0},
    {name:"Opener",startStep:35,endStep:75,headyMult:0.6,surpriseChance:0.15},
    {name:"Headliner",startStep:75,endStep:190,headyMult:1.6,surpriseChance:0.25,isHeadliner:true},
  ],
};

function nightEnd(key: string): number {
  const sch = VENUE_SCHEDULES[key];
  return sch ? sch[sch.length - 1].endStep : 150;
}
const SHOW_OVER: SetPhase = { name: "Show's over", startStep: 0, endStep: 0, headyMult: 0 };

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
interface SaveData { rep: number; best: Record<string, number>; crew: string[]; xp: number; }
const SAVE_KEY = "fs-save-v1";
function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      return { rep: Number(d.rep) || 0, best: d.best && typeof d.best === "object" ? d.best : {}, crew: Array.isArray(d.crew) ? d.crew.slice(0, 4).map(String) : [], xp: Number(d.xp) || 0 };
    }
  } catch (e) { /* storage unavailable or corrupt */ }
  return { rep: 0, best: {}, crew: [], xp: 0 };
}
const INITIAL_SAVE = loadSave();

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
interface Item { id: string; name: string; emoji: string; risk: number; riskLabel: string; weight: number; effect: ItemEffect; price: number; desc: string; uid?: number; }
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
  | { type: "porta" };
type VenueKey = keyof typeof VENUES;
type VenueData = typeof VENUES[VenueKey] & { key: VenueKey };
type AvatarData = typeof AVATARS[number];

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

function getTileActions(tile: number): string[] {
  if(tile===T.STAGE) return ["watch","never_mind"];
  if(tile===T.VENDOR) return ["burrito","beer","never_mind"];
  if(tile===T.WATER) return ["drink","never_mind"];
  if(tile===T.TENT) return ["rest","never_mind"];
  if(tile===T.PORTA) return ["use","never_mind"];
  if(tile===T.CROWD) return ["push","never_mind"];
  if(tile===T.PATH) return ["work_lot","never_mind"];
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
  const [avatar, setAvatar] = useState<AvatarData | null>(null);
  const [crew, setCrew] = useState<string[]>([]);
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
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({rep, best:bestHeady, crew, xp})); } catch(e) { /* storage unavailable */ }
  },[rep,bestHeady,crew,xp]);
  const [venue, setVenue] = useState<VenueData | null>(null);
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
  const [log, setLog] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const [modalCursor, setModalCursor] = useState(0);
  const [inventoryCursor, setInventoryCursor] = useState(0);
  const [bladder, setBladder] = useState(0);
  const [buzz, setBuzz] = useState(0);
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
  const headlinerBonusAppliedRef = useRef(false);
  const crewShieldRef = useRef(false);
  const modalRef = useRef<Modal | null>(null);
  const securityCooldownRef = useRef(0);
  const logSeqRef = useRef(0);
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
    window.setTimeout(() => setBubbles(b => b.filter(x2 => x2.id !== id)), 3400);
  };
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
    m.setTrack(!live?"preshow":(currentPhase!.isHeadliner||currentPhase!.headyMult>=1)?"headliner":"opener");
  },[screen,currentPhase]);

  useEffect(()=>{
    musicRef.current?.setPaused(modal?.type==="pause");
    musicRef.current?.setMuffled(modal?.type==="porta");
  },[modal]);

  useEffect(()=>()=>{ musicRef.current?.dispose(); },[]);

  useEffect(()=>{
    if(screen==="gameover"||screen==="busted") awardXp(Math.round(headyPoints/2));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[screen]);

  useEffect(()=>{ statsRef.current=stats; },[stats]);
  useEffect(()=>{ posRef.current=playerPos; },[playerPos]);
  useEffect(()=>{ crewShieldRef.current=crewShield; },[crewShield]);
  useEffect(()=>{ modalRef.current=modal; },[modal]);
  useEffect(()=>{ setCursor(0); },[screen]);
  useEffect(()=>{ setModalCursor(0); },[modal]);
  useEffect(()=>{ setInventoryCursor(0); },[showInventory]);

  const phaseProgressNow = () => currentPhase?Math.max(0,Math.min(1,(steps-currentPhase.startStep)/Math.max(1,currentPhase.endStep-currentPhase.startStep))):0;

  // Standing still in the glow means you're dancing: the show clock keeps ticking about once a second.
  useEffect(()=>{
    if(screen!=="game") return;
    const id=window.setInterval(()=>{
      if(modalRef.current||showInventoryRef.current||showOverRef.current) return;
      if(tutRef.current!==null&&tutRef.current<TUT.ZONE) return;
      if(!inStageZoneRef.current||Date.now()-lastMoveRef.current<1000) return;
      dancingUntilRef.current=Date.now()+1600;
      advanceClockRef.current(posRef.current.x,posRef.current.y);
    },1100);
    return ()=>window.clearInterval(id);
  },[screen]);

  // Someone nearby says something now and then: dealers whisper, wooks mooch, guards grumble, fans react.
  useEffect(()=>{
    if(screen!=="game"||!venue||modal||tutRef.current!==null) return;
    if(Date.now()-lastChatterRef.current<2600) return;
    const near=(o:{x:number;y:number},r:number)=>Math.abs(o.x-playerPos.x)+Math.abs(o.y-playerPos.y)<=r;
    const pick=(a:string[])=>a[Math.floor(Math.random()*a.length)];
    const d=dealers.find(o=>near(o,1)), w=wooks.find(o=>near(o,2)), g=guards.find(o=>near(o,2));
    let say: {x:number;y:number;text:string}|null=null;
    if(mentorPos&&near(mentorPos,1)) say={x:mentorPos.x,y:mentorPos.y,text:`${MENTOR}: ${pick(MENTOR_TIPS)}`};
    else if(d&&Math.random()<0.35) say={x:d.x,y:d.y,text:pick(DEALER_CHATTER)};
    else if(w&&Math.random()<0.3) say={x:w.x,y:w.y,text:pick(WOOK_CHATTER)};
    else if(g&&Math.random()<0.2) say={x:g.x,y:g.y,text:pick(GUARD_CHATTER)};
    else if(Math.random()<0.09){
      const fans=visibleFanTiles(venue.map,currentPhase,phaseProgressNow()).filter(f=>near(f,2)&&!(f.x===playerPos.x&&f.y===playerPos.y));
      if(fans.length){
        const f=fans[Math.floor(Math.random()*fans.length)];
        const live=!!currentPhase&&currentPhase.headyMult>0;
        const pool=stats.hydration<30?FAN_CHATTER.parched:bladder>75?FAN_CHATTER.potty:buzz>=70?FAN_CHATTER.cosmic
          :currentPhase===SHOW_OVER?FAN_CHATTER.over:live?FAN_CHATTER.live
          :currentPhase&&/break/i.test(currentPhase.name)?FAN_CHATTER.setbreak:FAN_CHATTER.preshow;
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
    const span=currentPhase?Math.max(1,currentPhase.endStep-currentPhase.startStep):1;
    renderDataRef.current={
      venueKey:venue?.key??null, map:venue?.map??null, playerPos, guards, wooks, dealers,
      avatarId:avatar?.id??"dreads", coneSet:cs, phase:currentPhase,
      phaseProgress:currentPhase?Math.max(0,Math.min(1,(steps-currentPhase.startStep)/span)):0,
      messages:log, messageSeq:logSeqRef.current, paused:modal?.type==="pause", targets, mentor:mentorPos, bubbles, playerDancing:Date.now()<dancingUntilRef.current,
    };
  },[venue,playerPos,guards,wooks,dealers,avatar,currentPhase,steps,log,modal,tut,mentorPos,bubbles]);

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
    const allVenues=(Object.entries(VENUES) as [VenueKey,typeof VENUES[VenueKey]][]);
    const handleMenuKey=(e:KeyboardEvent)=>{
      const go=(s:string)=>{document.body.style.transition="opacity 0.2s linear";document.body.style.opacity="0";setTimeout(()=>{setScreen(s);document.body.style.opacity="1";},200);};
      const goVenue=(key:VenueKey)=>{document.body.style.transition="opacity 0.2s linear";document.body.style.opacity="0";setTimeout(()=>{initVenue(key);document.body.style.opacity="1";},200);};
      if(e.target instanceof HTMLInputElement) return;
      if(screen==="title"){
        if(e.key==="Enter"||e.key===" "){ e.preventDefault(); go("avatar"); }
      } else if(screen==="avatar"){
        if(e.key==="ArrowRight"||e.key==="d"){ e.preventDefault(); setCursor(c=>Math.min(AVATARS.length-1,c+1)); }
        else if(e.key==="ArrowLeft"||e.key==="a"){ e.preventDefault(); setCursor(c=>Math.max(0,c-1)); }
        else if(e.key==="Enter"||e.key===" "){ e.preventDefault(); setAvatar(AVATARS[cursor]); go("crew"); }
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
        else if(e.key==="Enter"||e.key===" "){ e.preventDefault(); const[key,v]=allVenues[cursor]; if(rep>=TIER_REQ[v.tier]) goVenue(key); }
        else if(e.key==="Escape") go("crew");
      } else if(screen==="busted"||screen==="gameover"){
        if(e.key==="ArrowLeft"||e.key==="ArrowRight"){ e.preventDefault(); setCursor(c=>c===0?1:0); }
        else if(e.key==="Enter"||e.key===" "){ e.preventDefault(); if(cursor===0){ if(venue) goVenue(venue.key); } else go("select"); }
        else if(e.key==="Escape") go("select");
      } else if(screen==="win"){
        if(e.key==="Enter"||e.key===" "||e.key==="Escape"){ e.preventDefault(); go("select"); }
      }
    };
    window.addEventListener("keydown",handleMenuKey);
    return ()=>window.removeEventListener("keydown",handleMenuKey);
  },[screen,cursor,rep,venue]);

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

  const initVenue = (key: VenueKey) => {
    getMusic().unlock();
    wonRef.current=false;
    xpAwardedRef.current=false;
    setXpResult(null);
    setBubbles([]);
    showOverRef.current=false;
    const v = VENUES[key];
    setVenue({...v,key});
    setPlayerPos({...v.startPos});
    posRef.current={...v.startPos};
    const initStats={hydration:80,energy:80,vibe:60,cash:120+(levelRef.current>=2?20:0)};
    setStats(initStats);
    statsRef.current=initStats;
    const water=ITEMS.find(i=>i.id==="water");
    setInventory(levelRef.current>=3&&water?[{...water,uid:Date.now()}]:[]);
    setStrikes(0);
    setSteps(0);
    stepRef.current=0;
    setSetStreak(0); streakRef.current=0;
    setHomieCooldown(0);
    setCrewShield(false);
    setBladder(0);
    setBuzz(0);
    vibeMilestonesRef.current=new Set();
    thirstWarnedRef.current=new Set();
    setHeadyPoints(0); headyPointsRef.current=0;
    setCurrentPhase(null); currentPhaseRef.current=null;
    setArrivalStep(null); arrivalStepRef.current=null;
    setInStageZone(false); inStageZoneRef.current=false;
    setPositionQuality(0); positionQualityRef.current=0;
    stepsInPreShowZoneRef.current=0;
    lastBoredomStepRef.current=0;
    surpriseFiredRef.current=new Set();
    headlinerBonusAppliedRef.current=false;
    setModal(null);
    setShowInventory(false);
    if(key===TUTORIAL_VENUE){
      setTutStep(TUT.MOVE);
      setMentorPos({x:v.startPos.x+1,y:v.startPos.y});
      const say=TUTORIAL_STEPS[TUT.MOVE].say;
      logSeqRef.current+=say.length;
      setLog(say.map(ctlText).reverse());
    } else {
      setTutStep(null);
      setMentorPos(null);
      logSeqRef.current+=2;
      setLog([ctlText(`Walk with the arrow keys. Space/Enter to interact, I for inventory, P to pause.`),`🎪 Welcome to ${v.name}!`]);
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
    setScreen("game");
  };

  // Guard patrol
  useEffect(()=>{
    if(screen!=="game"||!venue) return;
    const tick = setInterval(()=>{
      if(modalRef.current||guardsAsleep()) return;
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
      if(modalRef.current||wooksAsleep()) return;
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
        handleSecurityCheck();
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

  const handleSecurityCheck = () => {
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
      addLog("👮 Security looked you over. You're clean.");
    }
  };

  const callHomies = () => {
    if(homieCooldown>0||stats.vibe<60) return;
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
    if(option.buzz){ const bz=option.buzz; setBuzz(b=>Math.min(100,b+bz)); }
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
        addLog("🎒 Inventory full — couldn't take it!");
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
      if(modal&&(modal.type==="tile"||modal.type==="dealer"||modal.type==="homie"||modal.type==="pause")){ setModal(null); return; }
      if(showInventory){ setShowInventory(false); return; }
      return;
    }
    if(e.key==="Enter"||e.key===" "){
      e.preventDefault();
      if(modal){
        if(modal.type==="tile"){
          const actions=getTileActions(modal.tile);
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
      if(showInventory){ setShowInventory(false); return; }
      if(venue){
        const adj=getAdjacentTile(venue.map,posRef.current.x,posRef.current.y);
        const adjDealer=isAdjacentToDealer(posRef.current.x,posRef.current.y,dealers);
        if(adjDealer){ setModal({type:"dealer",dealer:adjDealer}); return; }
        if(adj){ setModal({type:"tile",tile:adj.tile}); return; }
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
        if(modal.type==="tile") max=getTileActions(modal.tile).length-1;
        else if(modal.type==="dealer"&&venue) max=(VENUE_ITEMS[venue.key as keyof typeof VENUE_ITEMS]||[]).length+inventory.length;
        else if(modal.type==="homie") max=modal.options.length;
        else if(modal.type==="boredom"){const ev=BOREDOM_EVENTS[modal.idx];if(ev.yesStats||ev.yesMove||ev.noSecurity) max=1;}
        sfx("select"); setModalCursor(c=>Math.min(max,c+1)); return;
      }
      return;
    }
    if(showInventory){
      if(e.key==="ArrowUp"||e.key==="w"){ e.preventDefault(); setInventoryCursor(c=>Math.max(0,c-1)); return; }
      if(e.key==="ArrowDown"||e.key==="s"){ e.preventDefault(); setInventoryCursor(c=>Math.min(Math.max(0,inventory.length-1),c+1)); return; }
      if((e.key==="Enter"||e.key===" ")&&inventory.length>0){
        e.preventDefault();
        const item=inventory[inventoryCursor];
        if(item){
          setStats(p=>{const n={...p};if(item.effect.hydration)n.hydration=Math.min(100,n.hydration+item.effect.hydration);if(item.effect.energy)n.energy=Math.min(100,n.energy+item.effect.energy);if(item.effect.vibe)n.vibe=Math.min(100,n.vibe+item.effect.vibe);return n;});
          const bd=ITEM_BLADDER[item.id]??0;
          if(bd) setBladder(b=>Math.max(0,Math.min(100,b+bd))); const bz=ITEM_BUZZ[item.id]??0; if(bz) setBuzz(b=>Math.min(100,b+bz));
          setInventory(p=>p.filter((_,j)=>j!==inventoryCursor));
          addLog(`${item.emoji} Used ${item.name}`);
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
    const dir=dirs[e.key as keyof typeof dirs];
    if(!dir) return;
    e.preventDefault();
    const dn:{[k:string]:Dir}={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",w:"up",s:"down",a:"left",d:"right"};
    if(dn[e.key]) animRef.current.lastDir=dn[e.key];
    // Side effects live outside state updaters so StrictMode's double-invoke can't count a step twice.
    const prev=posRef.current;
    const newX=prev.x+dir.dx, newY=prev.y+dir.dy;
    if(!venue||newX<0||newX>=venue.map[0].length||newY<0||newY>=venue.map.length) return;
    if(!venue||venue.map[newY][newX]===T.WALL){
      if(Date.now()-lastBumpRef.current>400){ lastBumpRef.current=Date.now(); sfx("bump"); }
      return;
    }
    posRef.current={x:newX,y:newY};
    setPlayerPos({x:newX,y:newY});
    lastMoveRef.current=Date.now();
    dancingUntilRef.current=0;
    advanceClock(newX,newY);
    // Grass cash find — ~2.5% chance per step on grass
    if(venue.map[newY][newX]===T.GRASS&&Math.random()<0.025){
      const found=1+Math.floor(Math.random()*5);
      setStats(p=>({...p,cash:p.cash+found}));
      sfx("coin");
      addLog(`💵 Found $${found} crumpled in the grass!`);
    }
    if(tutRef.current!==null){
      setMentorPos({x:prev.x,y:prev.y});
      tutMovesRef.current++;
      if(tutRef.current===TUT.MOVE&&tutMovesRef.current>=4) advanceTut(TUT.MOVE);
    }
  },[modal,showInventory,venue,dealers,avatar,modalCursor,inventory,inventoryCursor]);

  // One tick of the show clock at (x, y): walking calls this, and so does dancing in place in the glow.
  const advanceClock = (newX: number, newY: number) => {
    if(!venue) return;
      const clockFrozen=tutRef.current!==null&&tutRef.current<TUT.ZONE;
      const ns=clockFrozen?stepRef.current:stepRef.current+1;
      if(!clockFrozen){ stepRef.current=ns; setSteps(ns); }
      // Stage zone tracking
      const stageDist=distToNearestStage(venue.map,newX,newY);
      const isInZone=stageDist<=5;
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
      const hd=showOver?0:baseDrain*crowdMult;
      const ed=showOver?0:(avatar?.id==="raver"?0.15:0.2)*crowdMult;
      const vibeGain=atStage?0.1*mult:-0.05;
      setBuzz(b=>Math.max(0,b-0.25));
      setStats(p=>({
        ...p,
        hydration:Math.max(0,p.hydration-hd),
        energy:Math.max(0,p.energy-ed),
        vibe:Math.max(0,Math.min(100,p.vibe+vibeGain)),
      }));
      if(!clockFrozen&&venue.map[newY][newX]===T.STAGE&&ns%25<2){
        const sm=STAGE_MOMENTS[Math.floor(Math.random()*STAGE_MOMENTS.length)];
        addLog(`${sm} +15 vibe`);
        setStats(p=>({...p,vibe:Math.min(100,p.vibe+15)}));
      }
  };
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
      addLog("💧 Refilled at the water station! +40 hydration");
      advanceTut(TUT.WATER);
    }
    if(tile===T.VENDOR&&action==="burrito"){
      const cost=avatar?.id==="cowboy"?6:8;
      if(statsRef.current.cash>=cost){ setStats(p=>({...p,energy:Math.min(100,p.energy+20),cash:p.cash-cost})); sfx("coin"); addLog(`🌮 Burrito! +20 energy, -$${cost}`); }
      else { sfx("bump"); addLog("😬 Not enough cash."); }
    }
    if(tile===T.VENDOR&&action==="beer"){
      if(statsRef.current.cash>=14){ setStats(p=>({...p,vibe:Math.min(100,p.vibe+10),hydration:Math.max(0,p.hydration-10),cash:p.cash-14})); setBladder(b=>Math.min(100,b+25)); setBuzz(b=>Math.min(100,b+BEER_BUZZ)); sfx("beer"); addLog("🍺 Beer! +10 vibe, -$14 🚽↑"); }
      else { sfx("bump"); addLog("😬 Not enough cash."); }
    }
    if(tile===T.VENDOR&&(action==="burrito"||action==="beer")) advanceTut(TUT.BAR);
    if(tile===T.TENT&&action==="rest"){
      setStats(p=>({...p,energy:Math.min(100,p.energy+25)}));
      setBladder(b=>Math.max(0,b-30));
      addLog("⛺ Rested at camp. +25 energy.");
    }
    if(tile===T.PORTA&&action==="use"){
      setModal({type:"porta"});
      return;
    }
    if(tile===T.CROWD&&action==="push"){
      setStats(p=>({...p,vibe:Math.min(100,p.vibe+20),energy:Math.max(0,p.energy-10)}));
      addLog("🤘 Pushed to the rail! +20 vibe, -10 energy.");
    }
    if(tile===T.STAGE&&action==="watch"){
      setStats(p=>({...p,vibe:Math.min(100,p.vibe+10)}));
      addLog("🎸 Soaked in the set. +10 vibe.");
    }
    if(tile===T.PATH&&action==="work_lot"){
      const earned=10+Math.floor(Math.random()*11);
      const timeCost=6+Math.floor(Math.random()*5);
      setStats(p=>({...p,energy:Math.max(0,p.energy-12),cash:p.cash+earned}));
      stepRef.current+=timeCost;
      setSteps(s=>s+timeCost);
      sfx("coin");
      addLog(`🎸 Worked the lot! Sold a miracle — +$${earned}, -12 energy`);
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
    if(statsRef.current.cash<price){ sfx("bump"); addLog("💸 Not enough cash."); return; }
    if(inventory.length>=8){ addLog("🎒 Inventory full!"); return; }
    setInventory(p=>[...p,{...item,uid:Date.now()+Math.random()}]);
    setStats(p=>{
      const n={...p,cash:p.cash-price};
      if(item.effect.hydration) n.hydration=Math.min(100,n.hydration+item.effect.hydration);
      if(item.effect.energy) n.energy=Math.min(100,n.energy+item.effect.energy);
      if(item.effect.vibe) n.vibe=Math.min(100,n.vibe+item.effect.vibe);
      return n;
    });
    const bd=ITEM_BLADDER[item.id]??0;
    if(bd) setBladder(b=>Math.max(0,Math.min(100,b+bd))); const bz=ITEM_BUZZ[item.id]??0; if(bz) setBuzz(b=>Math.min(100,b+bz));
    sfx("coin");
    addLog(`${item.emoji} Bought ${item.name} for $${price}`);
  };

  const handleSellItem = (item: Item) => {
    const mult=avatar?.id==="dreads"?0.6:0.5;
    const earned=Math.max(1,Math.round(item.price*mult));
    setInventory(p=>p.filter(i=>i.uid!==item.uid));
    setStats(p=>({...p,cash:p.cash+earned}));
    sfx("coin");
    addLog(`${item.emoji} Sold ${item.name} to dealer — +$${earned}`);
  };

  // The last set ended: give the player a beat to see the house lights before the win screen.
  const showOverRef = useRef(false);
  const handleWinRef = useRef<()=>void>(()=>{});
  const endTheNight = () => {
    if(showOverRef.current) return;
    showOverRef.current=true;
    addLog("🎆 House lights up. That's the show!");
    window.setTimeout(()=>handleWinRef.current(),2600);
  };

  const handleWin = () => {
    if(wonRef.current||screen!=="game") return;
    wonRef.current=true;
    if(venue){
      const h=Math.round(headyPoints);
      setFinalHeady(h);
      awardXp(h+20+(strikes===0?10:0));
      const prevBest=bestHeady[venue.key];
      setNewBest(prevBest===undefined||h>prevBest);
      if(prevBest===undefined||h>prevBest) setBestHeady(b=>({...b,[venue.key]:h}));
    }
    sfx("fanfare");
    const earned=(venue?.repReward??0)+(strikes===0?15:0)+(stats.vibe>70?10:0)+(stats.cash>60?5:0);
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

  const goToVenue = (key: VenueKey) => {
    document.body.style.transition="opacity 0.2s linear";
    document.body.style.opacity="0";
    setTimeout(()=>{ initVenue(key); document.body.style.opacity="1"; },200);
  };

  useEffect(()=>{
    if(screen!=="game"||!venue) return;
    const hasShrooms=inventory.some(i=>i.id==="shrooms");
    const shroomSpike=hasShrooms&&Math.random()<0.08?8:0;
    const heatBonus=venue.heat>85?0.12:0;
    setBladder(b=>Math.min(100,b+(0.35+heatBonus+shroomSpike)*(levelRef.current>=5?0.85:1)));
  },[steps]);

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
    const phase=steps>=nightEnd(venue.key)?SHOW_OVER:(schedule.find(p=>steps>=p.startStep&&steps<p.endStep)||null);
    setCurrentPhase(phase);
    currentPhaseRef.current=phase;
  },[steps,venue]);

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
      const gain=(pq/100)*phase.headyMult*(crewShieldRef.current?1.3:1.0)*0.5*(levelRef.current>=7?1.2:levelRef.current>=4?1.1:1);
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
    if(phase&&phase.surpriseChance&&!surpriseFiredRef.current.has(phase.startStep)){
      if(Math.random()<phase.surpriseChance){
        surpriseFiredRef.current.add(phase.startStep);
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
      if((stats.hydration<=0||stats.energy<=0)&&!showOverRef.current){ sfx("sad"); setScreen("gameover"); }
      if(steps>=nightEnd(venue.key)) endTheNight();
      if(bladder>=100&&!modal){
        setBladder(0);
        setStats(p=>({...p,vibe:Math.max(0,p.vibe-40),cash:Math.max(0,p.cash-15)}));
        addLog("💦 Nature called and you didn't make it. -40 vibe, -$15 for emergency shorts.");
      }
      // Thirst warnings, once each per night, so new players learn water matters before it's too late.
      if(stats.hydration<30&&!thirstWarnedRef.current.has(30)){
        thirstWarnedRef.current.add(30);
        addLog("💧 You're getting thirsty. Find a water station soon!");
      } else if(stats.hydration<15&&!thirstWarnedRef.current.has(15)){
        thirstWarnedRef.current.add(15);
        sfx("bump");
        addLog("🥵 You're seriously dehydrated. Drink NOW or you're done for the night!");
      }
      // Vibe milestones — one-time cash rewards per run
      if(!modal){
        const milestones=[{t:50,b:8},{t:75,b:15},{t:90,b:25},{t:100,b:40}];
        for(const {t,b} of milestones){
          if(stats.vibe>=t&&!vibeMilestonesRef.current.has(t)){
            vibeMilestonesRef.current.add(t);
            setStats(p=>({...p,cash:p.cash+b}));
            sfx("coin");
            addLog(`🎵 ${t}% vibe! Vibes pay the bills: +$${b}`);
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
        <p style={{color:"#555",fontSize:7,marginTop:40,lineHeight:2}}>{IS_TOUCH?"D-pad to move • A to interact • B for your bag":"WASD/arrows • Space/Enter to interact • I = inventory"}</p>
      </div>
    </div>
  );

  if(screen==="avatar") return (
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",padding:20,animation:"fadeIn 0.3s ease"}}>
      <style>{`${pf} .av:hover{border-color:#00ff88!important;transform:scale(1.04);} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <h2 style={{color:"#00ff88",fontSize:14,marginBottom:8,textShadow:"0 0 10px #00ff88"}}>PICK YOUR CHARACTER</h2>
      <p style={{color:"#444",fontSize:8,marginBottom:32}}>EACH HAS A UNIQUE PERK</p>
      <div style={{display:"flex",gap:12,flexWrap:"wrap",justifyContent:"center"}}>
        {AVATARS.map((av,i)=>(
          <div key={av.id} className="av" onClick={()=>{setCursor(i);setAvatar(av);goTo("crew");}} style={{background:cursor===i?"#0d1f0d":"#111",border:`2px solid ${cursor===i?"#00ff88":avatar?.id===av.id?"#3a5e3a":"#333"}`,padding:20,width:160,cursor:"pointer",transition:"all 0.2s",textAlign:"center"}}>
            <div style={{fontSize:40,marginBottom:12}}>{av.emoji}</div>
            <div style={{color:cursor===i?"#00ff88":"#fff",fontSize:9,marginBottom:8}}>{cursor===i?"▶ ":""}{av.name}</div>
            <div style={{color:"#888",fontSize:7,marginBottom:12,lineHeight:1.8}}>{av.desc}</div>
            <div style={{color:"#00ff88",fontSize:6,lineHeight:1.8,borderTop:"1px solid #222",paddingTop:8}}>✦ {av.perk}</div>
          </div>
        ))}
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
                <div key={key} className={`vc${locked?" locked":""}`} onClick={()=>{ if(!locked){ setCursor(flatIdx); goToVenue(key as VenueKey); } }}
                  style={{background:isSelected?"#0d1a0d":"#111",border:`2px solid ${isSelected?"#00ff88":"#333"}`,padding:16,flex:"1 1 150px",maxWidth:220,boxSizing:"border-box",cursor:"pointer",transition:"all 0.2s"}}>
                  <div style={{fontSize:28,marginBottom:8}}>{v.emoji}</div>
                  <div style={{color:isSelected?"#00ff88":"#fff",fontSize:9,marginBottom:4}}>{isSelected?"▶ ":""}{v.name}{key===TUTORIAL_VENUE&&<span style={{color:"#ffd84a",fontSize:6,marginLeft:6}}>TUTORIAL</span>}</div>
                  <div style={{color:"#888",fontSize:7,marginBottom:8}}>{v.location}</div>
                  <div style={{color:"#aaa",fontSize:6,lineHeight:1.8,marginBottom:8}}>{v.desc}</div>
                  <div style={{display:"flex",gap:2,marginBottom:8}}>
                    {Array.from({length:4}).map((_,i)=><span key={i} style={{color:i<v.difficulty?"#ff6b35":"#222",fontSize:10}}>⚡</span>)}
                  </div>
                  <div style={{color:"#00ff88",fontSize:6}}>+{v.repReward} rep on win</div>
                  {bestHeady[key]!==undefined&&<div style={{color:"#aa44ff",fontSize:6,marginTop:6}}>BEST: {bestHeady[key]} HEADY</div>}
                </div>
                );
              })}
            </div>
          </div>
        );
      }); })()}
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
        <button onClick={()=>{setCursor(0);if(venue) goToVenue(venue.key);}} style={{background:"transparent",border:`2px solid ${cursor===0?"#ff4444":"#333"}`,color:cursor===0?"#ff4444":"#555",padding:"10px 24px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>{cursor===0?"▶ ":""}↺ TRY AGAIN</button>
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
        <button onClick={()=>{setCursor(0);if(venue) goToVenue(venue.key);}} style={{background:"transparent",border:`2px solid ${cursor===0?"#ff4444":"#333"}`,color:cursor===0?"#ff4444":"#555",padding:"10px 24px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>{cursor===0?"▶ ":""}↺ TRY AGAIN</button>
        <button onClick={()=>{setCursor(1);goTo("select");}} style={{background:"transparent",border:`2px solid ${cursor===1?"#aaa":"#333"}`,color:cursor===1?"#aaa":"#555",padding:"10px 24px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>{cursor===1?"▶ ":""}⇐ SELECT</button>
      </div>
    </div>
  );

  if(screen==="win") return (
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",animation:"fadeIn 0.3s ease",position:"relative",overflow:"hidden",padding:20}}>
      {venue&&<TitleScene map={venue.map} venueKey={venue.key} avatarId={avatar?.id??"deadhead"}/>}
      <div style={{position:"absolute",inset:0,background:"radial-gradient(ellipse at center, rgba(10,10,10,0.6) 0%, rgba(10,10,10,0.78) 45%, rgba(10,10,10,0.9) 85%)",pointerEvents:"none"}}/>
      <div style={{position:"relative",zIndex:1,display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center"}}>
      <style>{`${pf} @keyframes rainbow{0%{color:#ff6b35}33%{color:#00ff88}66%{color:#00aaff}100%{color:#ff6b35}} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{fontSize:64,marginBottom:24}}>🎉</div>
      <h1 style={{fontSize:16,marginBottom:16,animation:"rainbow 2s infinite"}}>YOU SURVIVED!</h1>
      <p style={{color:"#00ff88",fontSize:9,marginBottom:8}}>{venue?.name} — COMPLETE</p>
      <p style={{color:"#666",fontSize:8,marginBottom:4}}>Vibe: {Math.round(stats.vibe)}% | Cash: ${stats.cash} | Strikes: {strikes}</p>
      <p style={{color:"#ff6b35",fontSize:9,marginBottom:16}}>REP: {rep} pts</p>
      {finalHeady>0&&(()=>{
        const rating=finalHeady>=90?"All-time show 🌟":finalHeady>=70?"Rail life 🤘":finalHeady>=50?"Front 20 🎵":finalHeady>=30?"Mid-crowd vibes 😐":"Were you really there? 🤷";
        const col=finalHeady>=90?"#aa44ff":finalHeady>=70?"#9933ff":finalHeady>=50?"#7722cc":finalHeady>=30?"#555":"#333";
        return <div style={{textAlign:"center",marginBottom:28,padding:"12px 24px",border:`2px solid ${col}`,boxShadow:`0 0 20px ${col}44`}}>
          <div style={{color:"#aa44ff",fontSize:7,marginBottom:8,letterSpacing:2}}>✨ HEADY SCORE{newBest?" — NEW BEST!":""}</div>
          <div style={{color:col,fontSize:11,marginBottom:4}}>{finalHeady} pts</div>
          <div style={{color:"#aaa",fontSize:8}}>{rating}</div>
        </div>;
      })()}
{xpResult&&<div style={{textAlign:"center",marginBottom:24}}>
        <div style={{color:"#aa44ff",fontSize:9}}>+{xpResult.earned} XP</div>
        {xpResult.levelUp&&<div style={{color:"#ffd84a",fontSize:9,marginTop:10,lineHeight:2,maxWidth:360}}>⬆ LEVEL {xpResult.levelUp}!<br/><span style={{color:"#ccc",fontSize:7}}>{LEVELS[xpResult.levelUp-1].perk}</span></div>}
      </div>}
      <button onClick={()=>goTo("select")} style={{background:"transparent",border:"2px solid #00ff88",color:"#00ff88",padding:"12px 28px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",textShadow:"0 0 10px #00ff88"}}>▶ PLAY AGAIN</button>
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
        <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:6}}>
          {miniStat("💧",stats.hydration,stats.hydration<25?"#ff4444":stats.hydration<50?"#ffaa00":"#00aaff")}
          {miniStat("⚡",stats.energy,stats.energy<25?"#ff4444":"#ffcc00")}
          {miniStat("🎵",stats.vibe,"#00ff88")}
          {miniStat("🚽",bladder,bladder>=90?"#ff4444":bladder>=70?"#ffaa00":"#4499ff")}
          {miniStat("✨",headyPoints,"#aa44ff")}
        </div>
        <div style={{display:"flex",gap:10,flexWrap:"wrap",fontSize:6,color:"#888",lineHeight:1.6}}>
          {inStageZone&&<span>{positionQuality>=90?"📍 SWEET SPOT":positionQuality>=55?"📍 RAIL":positionQuality>=40?"📍 GOOD SPOT":"📍 TOO FAR BACK"}</span>}
          {buzz>=15&&<span style={{color:buzz<40?"#f0e080":buzz<70?"#ffa050":"#ff70f0"}}>🍺 {buzzLabel(buzz).toUpperCase()}</span>}
          {setStreak>0&&<span style={{color:"#00ff88"}}>🎸 x{streakMult}</span>}
          {crewShield&&<span style={{color:"#9933ff"}}>🛡️ SHIELD</span>}
          <span>{steps}/{nightEnd(venue.key)}</span>
        </div>
      </div>
    );
    const topBar=(
      <div style={{width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
        <div style={{color:"#00ff88",fontSize:8,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{venue.emoji} {venue.name}</div>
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
      <canvas ref={canvasRef} width={MOBILE_CANVAS_W} height={MOBILE_CANVAS_H}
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
          <div style={{color:"#00ff88",fontSize:9}}>{venue.emoji} {venue.name}</div>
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
            <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} onClick={()=>gameRef.current?.focus()} style={{display:"block",border:"4px solid #283040",borderRadius:4,imageRendering:"pixelated"}}/>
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
              <div style={{marginTop:6,display:"flex",flexDirection:"column",gap:3}}>
                <div style={{color:"#555",fontSize:7}}>show clock: {steps}/{nightEnd(venue.key)}</div>
                {buzz>=15&&<div style={{color:buzz<40?"#f0e080":buzz<70?"#ffa050":"#ff70f0",fontSize:7}}>🍺 {buzzLabel(buzz)}</div>}
                {currentPhase&&<div style={{color:"#aa44ff",fontSize:7}}>
                  {currentPhase.isHeadliner?"🎸 "+currentPhase.name+" in progress":
                   currentPhase.headyMult>0?"🎵 Opener: "+currentPhase.name:
                   "⏳ "+currentPhase.name}
                </div>}
                {inStageZone&&<div style={{color:"#888",fontSize:6}}>
                  {positionQuality>=90?"📍 Sweet spot":positionQuality>=55?"📍 Rail":positionQuality>=40?"📍 Good spot":"📍 Too far back"}
                </div>}
              </div>
            </div>
            <div style={{background:"#111",border:"1px solid #222",padding:10}}>
              <div style={{color:"#666",fontSize:7,marginBottom:6,letterSpacing:2}}>MAP KEY</div>
              {[["🎸","Stage"],["🌮","Vendor"],["⛺","Camp"],["💧","Water"],["🚽","Porta"],["👮","Security"],["🧟","Wook"],["🤫","Dealer"]].map(([e,l])=>(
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
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.9)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200}} onClick={()=>setShowInventory(false)}>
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
                  </div>
                  <span style={{fontSize:12}}>{item.riskLabel}</span>
                  <button onClick={()=>{
                    setStats(p=>{
                      const n={...p};
                      if(item.effect.hydration) n.hydration=Math.min(100,n.hydration+item.effect.hydration);
                      if(item.effect.energy) n.energy=Math.min(100,n.energy+item.effect.energy);
                      if(item.effect.vibe) n.vibe=Math.min(100,n.vibe+item.effect.vibe);
                      return n;
                    });
                    const bd=ITEM_BLADDER[item.id]??0;
                    if(bd) setBladder(b=>Math.max(0,Math.min(100,b+bd))); const bz=ITEM_BUZZ[item.id]??0; if(bz) setBuzz(b=>Math.min(100,b+bz));
                    setInventory(p=>p.filter((_,j)=>j!==i));
                    addLog(`${item.emoji} Used ${item.name}`);
                  }} style={{background:"transparent",border:"1px solid #444",color:"#aaa",padding:"4px 8px",fontSize:7,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>USE</button>
                </div>
              ))}
              <div style={{color:"#333",fontSize:6,fontFamily:"'Press Start 2P',monospace",textAlign:"center",marginTop:8,marginBottom:4}}>↑↓ SELECT · ENTER USE</div>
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
                {modal.tile===T.STAGE?"MAIN STAGE":modal.tile===T.VENDOR?"VENDOR":modal.tile===T.WATER?"WATER STATION":modal.tile===T.TENT?"YOUR TENT":modal.tile===T.PORTA?"PORTA-POTTIES":modal.tile===T.PATH?"THE LOT":"CROWD ZONE"}
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                {getTileActions(modal.tile).map((action,i)=>{
                  const active=modalCursor===i;
                  const isNM=action==="never_mind";
                  const [label,color]:(string[])=
                    action==="watch"?["🎸 WATCH THE SET (+10 vibe)","#00ff88"]:
                    action==="burrito"?["🌮 BURRITO ($8, +20 energy)","#ff6b35"]:
                    action==="beer"?["🍺 BEER ($14, +10 vibe)","#ffcc00"]:
                    action==="drink"?["💧 DRINK UP (+40 hydration)","#00aaff"]:
                    action==="rest"?["⛺ REST (+25 energy)","#9933ff"]:
                    action==="use"?["🚽 USE IT (+5 energy)","#888"]:
                    action==="push"?["🤘 PUSH TO RAIL (+20 vibe, -10 energy)","#00ff88"]:
                    action==="work_lot"?["🎸 WORK THE LOT ($10-20, -energy)","#ff6b35"]:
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
            wobble={0.5+buzz/100*1.3+(bladder>85?0.3:0)}
            buzz={buzzLabel(buzz)}
            indoor={venue.key==="diveBar"||venue.key==="theater"}
            avatarId={avatar?.id??"dreads"}
            touch={IS_TOUCH||layout!=="desktop"}
            onSfx={sfx}
            onDone={handlePortaDone}
          />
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
                <button onClick={()=>{ setModal(null); goTo("select"); }} style={{...btnStyle("#333","#777"),fontSize:7}}>QUIT TO VENUES</button>
              </div>
            </div>
          </div>
        )}

        {/* HUD HINTS */}
        {layout==="desktop"&&<div style={{width:"100%",maxWidth:900,marginTop:4,display:"flex",justifyContent:"center",gap:16,color:"#777",fontSize:7,fontFamily:"'Press Start 2P',monospace",letterSpacing:1}}>
          <span>[↑↓←→] MOVE</span>
          <span>[SPC] INTERACT</span>
          <span>[I] INVENTORY</span>
          <span>[P] PAUSE</span>
          <span>[M] {muted?"SOUND OFF":"SOUND ON"}</span>
        </div>}
      </div>
    );
  }

  return null;
}
