import { useState, useEffect, useCallback, useRef } from "react";

const COLS = 20, ROWS = 15, TS = 36;
const T = { GRASS:0,STAGE:1,CROWD:2,VENDOR:3,WALL:4,TENT:5,WATER:6,PATH:7,PORTA:8 };
const TC: Record<number,string> = {0:"#1a2e1a",1:"#2d1b4e",2:"#1e3a1e",3:"#3d2b00",4:"#111",5:"#1a1a3e",6:"#0a1a2e",7:"#2a2218",8:"#1a3a1a"};
const TE: Record<number,string> = {0:"",1:"🎸",2:"",3:"🌮",4:"",5:"⛺",6:"💧",7:"",8:"🚽"};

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

const VENUE_ITEMS = {
  diveBar:["water","granola","earplugs","flask","herbs"],
  theater:["water","granola","earplugs","flask","herbs"],
  amphitheater:["water","granola","earplugs","flask","herbs","shrooms"],
  smallFest:["water","granola","earplugs","flask","herbs","shrooms"],
  bonnaroo:["water","granola","earplugs","flask","herbs","shrooms","molly"],
  dicks:["water","granola","earplugs","flask","herbs","shrooms","molly"],
  roskilde:["water","granola","earplugs","flask","herbs","shrooms","molly"],
};

const VENUES = {
  diveBar:{
    name:"The Rusty Nail",tier:1,location:"Your Town, USA",emoji:"🍺",
    difficulty:1,heat:70,repReward:25,stepGoal:80,
    desc:"Local dive. Sticky floors, great sound.",
    bands:["Local opener","Headliner"],
    map:[
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,0,4,4,4,4,4,4,0,0,0,0,4,4,4,4,4,4,0,4],
      [4,0,4,1,1,1,1,4,0,3,0,0,4,0,0,0,0,4,0,4],
      [4,0,4,1,1,1,1,4,0,0,0,0,4,0,0,0,0,4,0,4],
      [4,0,4,4,4,4,4,4,0,0,0,0,4,4,4,0,4,4,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,4],
      [4,0,0,0,2,2,2,2,2,2,2,2,2,0,0,0,0,0,0,4],
      [4,0,0,0,2,2,2,2,2,2,2,2,2,0,0,8,0,0,0,4],
      [4,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,0,6,0,0,0,0,0,0,0,0,0,0,0,0,0,6,0,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
    ],
    startPos:{x:10,y:9},
    securityPaths:[[[2,7],[17,7],[17,7],[2,7]]],
    wookCount:1,dealerPos:[{x:15,y:3}],
  },
  theater:{
    name:"The Paramount",tier:1,location:"Downtown",emoji:"🎶",
    difficulty:1,heat:68,repReward:30,stepGoal:90,
    desc:"Seated venue. Someone's always in your spot.",
    bands:["Opening Act","Main Event"],
    map:[
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
      [4,0,0,0,0,0,7,7,7,7,7,7,7,0,0,0,0,0,0,4],
      [4,0,5,0,0,0,7,1,1,1,1,1,7,0,0,3,0,0,0,4],
      [4,0,0,0,0,0,7,1,1,1,1,1,7,0,0,0,0,0,0,4],
      [4,0,0,0,0,0,7,7,7,7,7,7,7,0,0,0,5,0,0,4],
      [4,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,4],
      [4,0,0,0,2,2,2,2,0,0,2,2,2,2,0,0,0,0,0,4],
      [4,0,0,0,2,2,2,2,0,0,2,2,2,2,0,0,0,0,0,4],
      [4,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,0,8,0,0,0,6,6,0,0,0,6,6,0,0,8,0,0,0,4],
      [4,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,4],
      [4,0,0,5,0,0,0,0,0,0,0,0,0,0,5,0,0,0,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
    ],
    startPos:{x:10,y:9},
    securityPaths:[[[1,8],[18,8],[18,8],[1,8]]],
    wookCount:1,dealerPos:[{x:17,y:12}],
  },
  amphitheater:{
    name:"Fiddler's Green",tier:2,location:"Greenwood Village, CO",emoji:"🏟️",
    difficulty:2,heat:80,repReward:50,stepGoal:110,
    desc:"Lawn rats vs pavilion snobs. You're lawn.",
    bands:["Opener","String Cheese Incident"],
    map:[
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,0,0,0,0,7,1,1,1,1,1,1,1,7,0,0,0,0,0,4],
      [4,0,3,0,0,7,1,1,1,1,1,1,1,7,0,0,3,0,0,4],
      [4,0,0,0,0,7,7,7,7,7,7,7,7,7,0,0,0,0,0,4],
      [4,0,0,2,2,2,2,0,0,0,0,2,2,2,2,0,0,0,0,4],
      [4,0,0,2,2,2,2,0,0,0,0,2,2,2,2,0,0,5,0,4],
      [4,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,4],
      [4,0,0,0,0,0,0,0,2,2,2,2,0,0,0,0,0,0,0,4],
      [4,0,5,0,0,0,0,0,2,2,2,2,0,0,0,5,0,0,0,4],
      [4,0,0,0,3,0,0,0,0,0,0,0,0,3,0,0,0,0,0,4],
      [4,0,0,0,0,0,6,6,0,0,6,6,0,0,0,0,8,0,0,4],
      [4,0,0,5,0,0,0,0,0,0,0,0,0,0,5,0,0,0,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
    ],
    startPos:{x:10,y:9},
    securityPaths:[[[1,7],[18,7],[18,7],[1,7]],[[5,4],[14,4],[14,4],[5,4]]],
    wookCount:2,dealerPos:[{x:2,y:12},{x:17,y:5}],
  },
  smallFest:{
    name:"High Sierra Music Fest",tier:2,location:"Quincy, CA",emoji:"🎪",
    difficulty:2,heat:85,repReward:60,stepGoal:120,
    desc:"First real camping fest. You're not ready.",
    bands:["moe.","Leftover Salmon","Trey Anastasio Band"],
    map:[
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
      [4,0,5,5,0,0,0,0,0,1,1,1,0,0,0,5,5,0,0,4],
      [4,0,5,0,0,3,0,0,0,1,1,1,0,0,3,0,5,0,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,0,0,0,7,7,7,7,7,7,7,7,7,7,7,0,0,0,0,4],
      [4,0,3,0,7,2,2,2,2,2,2,2,2,2,7,0,3,0,0,4],
      [4,0,0,0,7,2,2,2,2,2,2,2,2,2,7,0,0,0,0,4],
      [4,0,0,0,7,7,7,7,7,7,7,7,7,7,7,0,0,0,0,4],
      [4,0,5,0,0,0,0,0,0,0,0,0,0,0,0,0,5,0,0,4],
      [4,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,4],
      [4,0,0,0,0,8,0,0,0,0,0,0,0,8,0,0,0,0,0,4],
      [4,0,0,0,6,6,6,0,0,0,0,6,6,6,0,0,0,0,0,4],
      [4,0,5,0,0,0,0,0,3,0,0,0,0,0,0,5,0,0,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
    ],
    startPos:{x:10,y:6},
    securityPaths:[[[1,9],[18,9],[18,9],[1,9]],[[4,4],[14,4],[14,4],[4,4]]],
    wookCount:3,dealerPos:[{x:18,y:12},{x:1,y:3}],
  },
  bonnaroo:{
    name:"Bonnaroo",tier:3,location:"Manchester, TN",emoji:"🌻",
    difficulty:3,heat:95,repReward:80,stepGoal:150,
    desc:"4 days of music in the Tennessee heat.",
    bands:["Phish","String Cheese","moe.","Widespread Panic"],
    map:[
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
      [4,0,0,0,7,7,7,7,7,0,0,0,0,0,0,5,5,0,0,4],
      [4,0,5,0,7,1,1,1,7,0,3,0,0,5,0,5,0,0,0,4],
      [4,0,0,0,7,1,1,1,7,0,0,0,0,0,0,0,0,3,0,4],
      [4,0,3,0,7,7,7,7,7,0,0,5,0,0,0,0,0,0,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,5,0,0,4],
      [4,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,4],
      [4,0,0,0,0,0,8,0,0,2,2,2,0,0,8,0,0,0,0,4],
      [4,0,5,0,0,2,2,2,2,2,2,2,2,0,0,0,5,0,0,4],
      [4,0,0,0,0,2,2,2,2,2,2,2,2,0,0,0,0,0,0,4],
      [4,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,4],
      [4,0,0,5,0,0,1,1,1,1,0,0,5,0,0,0,0,0,0,4],
      [4,0,0,0,0,0,1,1,1,1,0,0,0,0,0,3,0,0,0,4],
      [4,0,6,6,6,0,0,0,0,0,0,0,0,0,0,0,5,0,0,4],
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
    ],
    startPos:{x:10,y:8},
    securityPaths:[[[1,6],[18,6],[18,6],[1,6]],[[4,3],[8,3],[8,3],[4,3]]],
    wookCount:4,dealerPos:[{x:17,y:10},{x:1,y:5},{x:10,y:13}],
  },
  dicks:{
    name:"Phish @ Dicks",tier:3,location:"Commerce City, CO",emoji:"🐟",
    difficulty:3,heat:75,repReward:80,stepGoal:150,
    desc:"3 nights of Phish under Colorado stars.",
    bands:["Phish"],
    map:[
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,0,5,5,5,0,0,0,1,1,1,1,1,0,0,5,5,5,0,4],
      [4,0,5,0,5,0,0,0,1,1,1,1,1,0,0,5,0,5,0,4],
      [4,0,5,5,5,0,3,0,0,0,0,0,0,0,3,5,5,5,0,4],
      [4,0,0,0,0,7,7,7,7,7,7,7,7,7,0,0,0,0,0,4],
      [4,0,3,0,0,7,2,2,2,2,2,2,2,7,0,0,3,0,0,4],
      [4,0,0,0,0,7,2,2,2,2,2,2,2,7,0,0,0,0,0,4],
      [4,0,0,0,0,7,2,2,2,2,2,2,2,7,0,0,0,0,0,4],
      [4,0,8,0,0,7,7,7,7,7,7,7,7,7,0,0,8,0,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,0,0,6,6,6,0,0,0,0,0,0,6,6,6,0,0,0,0,4],
      [4,0,3,0,0,0,0,0,0,3,0,0,0,0,0,0,3,0,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
    ],
    startPos:{x:10,y:8},
    securityPaths:[[[1,5],[18,5],[18,5],[1,5]],[[5,3],[13,3],[13,3],[5,3]]],
    wookCount:3,dealerPos:[{x:18,y:3},{x:1,y:12},{x:11,y:13}],
  },
  roskilde:{
    name:"Roskilde Festival",tier:4,location:"Roskilde, Denmark",emoji:"🇩🇰",
    difficulty:4,heat:65,repReward:100,stepGoal:180,
    desc:"8 days in Denmark — survive the mud!",
    bands:["Radiohead","The National","Nick Cave"],
    map:[
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
      [4,0,0,5,0,0,0,0,0,0,0,0,0,0,5,0,0,0,0,4],
      [4,0,1,1,1,0,3,0,0,1,1,1,0,0,1,1,0,3,0,4],
      [4,0,1,1,1,0,0,0,0,1,1,1,0,0,1,1,0,0,0,4],
      [4,0,0,0,0,0,0,5,0,0,0,0,0,0,0,0,5,0,0,4],
      [4,0,0,2,2,2,2,2,2,2,2,0,0,0,0,0,0,0,0,4],
      [4,0,0,2,2,2,2,2,2,2,2,0,0,3,0,0,0,0,0,4],
      [4,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,4],
      [4,0,0,0,0,8,0,0,0,0,0,0,0,8,0,0,0,0,0,4],
      [4,0,5,0,0,0,0,0,3,0,0,0,0,0,0,5,0,0,0,4],
      [4,0,0,0,6,6,6,6,6,0,0,5,0,0,0,0,0,3,0,4],
      [4,0,3,0,6,0,0,0,6,0,0,0,0,0,0,0,0,0,0,4],
      [4,0,0,0,6,6,6,6,6,0,0,0,3,0,0,5,0,0,0,4],
      [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
      [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
    ],
    startPos:{x:10,y:9},
    securityPaths:[[[1,7],[18,7],[18,7],[1,7]],[[2,2],[6,2],[6,2],[2,2]],[[9,2],[12,2],[12,2],[9,2]]],
    wookCount:5,dealerPos:[{x:18,y:9},{x:1,y:4},{x:15,y:1},{x:6,y:13}],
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

const VENUE_SCHEDULES: Record<string, SetPhase[]> = {
  diveBar:[
    {name:"Pre-show",startStep:0,endStep:30,headyMult:0},
    {name:"Opener",startStep:30,endStep:60,headyMult:0.5,surpriseChance:0.05},
    {name:"Headliner",startStep:60,endStep:150,headyMult:1.0,isHeadliner:true},
  ],
  theater:[
    {name:"Pre-show",startStep:0,endStep:40,headyMult:0},
    {name:"Opener",startStep:40,endStep:80,headyMult:0.5,surpriseChance:0.08},
    {name:"Set Break",startStep:80,endStep:100,headyMult:0},
    {name:"Headliner",startStep:100,endStep:200,headyMult:1.2,isHeadliner:true},
  ],
  amphitheater:[
    {name:"Pre-show",startStep:0,endStep:40,headyMult:0},
    {name:"Opener",startStep:40,endStep:90,headyMult:0.5,surpriseChance:0.1},
    {name:"Break",startStep:90,endStep:110,headyMult:0},
    {name:"Headliner",startStep:110,endStep:230,headyMult:1.3,isHeadliner:true},
  ],
  smallFest:[
    {name:"Pre-show",startStep:0,endStep:30,headyMult:0},
    {name:"Opener",startStep:30,endStep:80,headyMult:0.6,surpriseChance:0.12},
    {name:"Headliner",startStep:80,endStep:170,headyMult:1.4,isHeadliner:true},
  ],
  bonnaroo:[
    {name:"Pre-show",startStep:0,endStep:30,headyMult:0},
    {name:"Opener",startStep:30,endStep:70,headyMult:0.6,surpriseChance:0.15},
    {name:"Headliner",startStep:70,endStep:190,headyMult:1.5,surpriseChance:0.2,isHeadliner:true},
  ],
  dicks:[
    {name:"Pre-show",startStep:0,endStep:40,headyMult:0},
    {name:"Set 1",startStep:40,endStep:130,headyMult:1.5,surpriseChance:0.25,isHeadliner:true},
    {name:"Set Break",startStep:130,endStep:160,headyMult:0},
    {name:"Set 2",startStep:160,endStep:280,headyMult:2.0,surpriseChance:0.3},
    {name:"Encore",startStep:280,endStep:310,headyMult:2.5,surpriseChance:0.4},
  ],
  roskilde:[
    {name:"Pre-show",startStep:0,endStep:30,headyMult:0},
    {name:"Opener",startStep:30,endStep:80,headyMult:0.6,surpriseChance:0.15},
    {name:"Headliner",startStep:80,endStep:200,headyMult:1.6,surpriseChance:0.25,isHeadliner:true},
  ],
};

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

const WOOK_ENCOUNTERS = [
  {text:"🧟 A wook asks to 'borrow' $10. You hesitate... they already have it.",effect:{cash:-10}},
  {text:"🧟 Wook grabs your lighter and vanishes into the crowd.",effect:{}},
  {text:"🧟 Wook bear hugs you for 3 minutes. You lose track of time.",effect:{steps:-8}},
  {text:"🧟 A wook offers unsolicited life advice. -10 vibe.",effect:{vibe:-10}},
  {text:"🧟 Wook asks for a sip of your water... and finishes it.",effect:{hydration:-20}},
  {text:"🧟 You spot the wook first and slip past. Found $6 they dropped.",effect:{cash:6}},
  {text:"🧟 Wook tries to trade you a crystal. You flip it to the next guy for $15.",effect:{cash:15,vibe:5}},
  {text:"🧟 You out-weird the wook. They back off, dropping a $10 bill.",effect:{cash:10}},
];

const pf = `@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');`;

interface ItemEffect { hydration?: number; energy?: number; vibe?: number; cash?: number; }
interface Item { id: string; name: string; emoji: string; risk: number; riskLabel: string; weight: number; effect: ItemEffect; price: number; desc: string; uid?: number; }
type Dir = "right"|"left"|"down"|"up";
interface Guard { id: number; pathIdx: number; pathDir: number; x: number; y: number; path: number[][]; dir: Dir; }
interface Wook { id: number; x: number; y: number; }
interface Dealer { id: number; x: number; y: number; }
interface WookEffect { cash?: number; vibe?: number; hydration?: number; steps?: number; }
interface WookEncounterType { text: string; effect: WookEffect; }
interface Stats { hydration: number; energy: number; vibe: number; cash: number; }
interface HomieOption { label: string; desc: string; effect: Partial<Stats>; log?: string; riskAdd?: Item; shield?: boolean; }
type Modal =
  | { type: "wook"; enc: WookEncounterType }
  | { type: "security"; severity: string; item?: Item; newStrikes?: number }
  | { type: "tile"; tile: number }
  | { type: "dealer"; dealer: Dealer }
  | { type: "stage"; text: string }
  | { type: "homie"; homie: string; options: HomieOption[] }
  | { type: "accident" }
  | { type: "pause" }
  | { type: "vibemilestone"; threshold: number; bonus: number }
  | { type: "boredom"; idx: number }
  | { type: "surprise"; text: string; headyDelta: number; vibeDelta: number };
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
    if (nx<0||nx>=COLS||ny<0||ny>=ROWS) continue;
    if (map[ny][nx]===T.WALL) continue;
    const steps = Math.max(Math.abs(d.dx), Math.abs(d.dy));
    let blocked = false;
    for (let s=1; s<steps; s++) {
      const ix=Math.round(x+(d.dx/steps)*s), iy=Math.round(y+(d.dy/steps)*s);
      if (ix>=0&&ix<COLS&&iy>=0&&iy<ROWS&&map[iy][ix]===T.WALL) { blocked=true; break; }
    }
    if (!blocked) cells.push({x:nx,y:ny});
  }
  return cells;
}

function getAdjacentTile(map: number[][], px: number, py: number) {
  const checks = [{x:px,y:py-1},{x:px,y:py+1},{x:px-1,y:py},{x:px+1,y:py}];
  for (const c of checks) {
    if (c.y>=0&&c.y<ROWS&&c.x>=0&&c.x<COLS) {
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
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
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

// ---- CANVAS RENDERING ----

interface Particle { x:number; y:number; vx:number; vy:number; life:number; color:string; size:number; }
interface AnimState { walkTick:number; walkFrame:number; lastDir:Dir; wookBob:number; guardBob:number; auraTick:number; particles:Particle[]; }
interface RenderData { venue:VenueData|null; playerPos:{x:number,y:number}; guards:Guard[]; wooks:Wook[]; dealers:Dealer[]; avatar:AvatarData|null; coneSet:Set<string>; }

function drawTileCanvas(ctx:CanvasRenderingContext2D, tile:number, x:number, y:number, inCone:boolean, hasEntity:boolean){
  const px=x*TS, py=y*TS;
  ctx.fillStyle=TC[tile]; ctx.fillRect(px,py,TS,TS);
  if(inCone){ ctx.fillStyle="rgba(255,50,50,0.18)"; ctx.fillRect(px,py,TS,TS); }
  if(tile!==T.WALL){ ctx.strokeStyle="rgba(255,255,255,0.03)"; ctx.lineWidth=1; ctx.strokeRect(px+0.5,py+0.5,TS-1,TS-1); }
  if(!hasEntity){ const e=TE[tile]; if(e){ ctx.font="14px serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(e,px+TS/2,py+TS/2); } }
}

function drawStageAura(ctx:CanvasRenderingContext2D, map:number[][], t:number){
  let sx=0, sy=0, n=0;
  for(let y=0;y<ROWS;y++) for(let x=0;x<COLS;x++) if(map[y][x]===T.STAGE){ sx+=x; sy+=y; n++; }
  if(n===0) return;
  sx/=n; sy/=n;
  const cx=sx*TS+TS/2, cy=(sy+2)*TS+TS/2;
  const pulse=0.12+0.06*Math.sin(t*0.05);
  const grad=ctx.createRadialGradient(cx,cy,TS,cx,cy,TS*6);
  grad.addColorStop(0, `rgba(255,140,0,${pulse.toFixed(3)})`);
  grad.addColorStop(1, "rgba(255,140,0,0)");
  ctx.save();
  ctx.fillStyle=grad;
  ctx.fillRect(0,0,COLS*TS,ROWS*TS);
  ctx.restore();
}

function drawPlayerCanvas(ctx:CanvasRenderingContext2D, pos:{x:number,y:number}, av:AvatarData|null, anim:AnimState){
  const S=2, cx=pos.x*TS+TS/2, cy=pos.y*TS+TS/2;
  const ox=Math.floor(cx-4*S), oy=Math.floor(cy-7*S);
  const id=av?.id||"dreads";
  const bodyC=id==="dreads"?"#cc6600":id==="hippie"?"#dd7799":id==="raver"?"#003388":id==="deadhead"?"#333344":id==="cowboy"?"#664411":"#cc6600";
  const hairC=id==="dreads"?"#553300":id==="hippie"?"#228822":id==="raver"?"#cc00ff":id==="deadhead"?"#111":id==="cowboy"?"#3a2200":"#553300";
  ctx.save();
  ctx.shadowColor="#00ff88"; ctx.shadowBlur=10;
  ctx.fillStyle=hairC;
  if(id==="cowboy"){ ctx.fillRect(ox-S,oy+S,10*S,S); ctx.fillRect(ox+S,oy-S,6*S,2*S); }
  else { ctx.fillRect(ox,oy,8*S,2*S); }
  ctx.fillStyle="#f0c070"; ctx.fillRect(ox+S,oy+2*S,6*S,4*S);
  ctx.fillStyle="#222"; ctx.fillRect(ox+2*S,oy+3*S,S,S); ctx.fillRect(ox+5*S,oy+3*S,S,S);
  ctx.fillStyle=bodyC; ctx.fillRect(ox,oy+6*S,8*S,4*S);
  ctx.fillStyle="#1a1a2e";
  if(anim.walkFrame===0){ ctx.fillRect(ox+S,oy+10*S,2*S,4*S); ctx.fillRect(ox+5*S,oy+10*S,2*S,4*S); }
  else { ctx.fillRect(ox+S,oy+10*S,2*S,5*S); ctx.fillRect(ox+5*S,oy+11*S,2*S,3*S); }
  ctx.fillStyle="#111"; ctx.fillRect(ox+S,oy+14*S,3*S,S); ctx.fillRect(ox+4*S,oy+14*S,3*S,S);
  ctx.restore();
}

function drawGuardCanvas(ctx:CanvasRenderingContext2D, g:Guard, anim:AnimState){
  const S=2, cx=g.x*TS+TS/2, cy=g.y*TS+TS/2;
  const ox=Math.floor(cx-4*S), oy=Math.floor(cy-7*S);
  ctx.save();
  ctx.shadowColor="#ff4444"; ctx.shadowBlur=6;
  ctx.fillStyle="#1a1a4e"; ctx.fillRect(ox-S,oy+S,10*S,S); ctx.fillRect(ox+S,oy-S,6*S,2*S);
  ctx.fillStyle="#ffcc00"; ctx.fillRect(ox+3*S,oy,2*S,S);
  ctx.fillStyle="#f0c070"; ctx.fillRect(ox+S,oy+2*S,6*S,4*S);
  ctx.fillStyle="#222"; ctx.fillRect(ox+2*S,oy+3*S,S,S); ctx.fillRect(ox+5*S,oy+3*S,S,S);
  ctx.fillStyle="#1a1a4e"; ctx.fillRect(ox,oy+6*S,8*S,4*S);
  ctx.fillStyle="rgba(255,255,255,0.15)"; ctx.fillRect(ox,oy+7*S,8*S,S);
  ctx.fillStyle="#111";
  if(anim.walkFrame===0){ ctx.fillRect(ox+S,oy+10*S,2*S,4*S); ctx.fillRect(ox+5*S,oy+10*S,2*S,4*S); }
  else { ctx.fillRect(ox+S,oy+10*S,2*S,5*S); ctx.fillRect(ox+5*S,oy+11*S,2*S,3*S); }
  ctx.restore();
}

function drawWookCanvas(ctx:CanvasRenderingContext2D, w:Wook, anim:AnimState){
  const S=2, cx=w.x*TS+TS/2;
  const bob=Math.sin(anim.wookBob*0.05*Math.PI)*2;
  const cy=w.y*TS+TS/2+bob;
  const ox=Math.floor(cx-4*S), oy=Math.floor(cy-7*S);
  ctx.save();
  ctx.fillStyle="#5c3d00";
  ctx.fillRect(ox,oy-2*S,S,3*S); ctx.fillRect(ox+2*S,oy-3*S,S,4*S);
  ctx.fillRect(ox+4*S,oy-2*S,S,3*S); ctx.fillRect(ox+6*S,oy-3*S,S,4*S);
  ctx.fillRect(ox,oy,8*S,S);
  ctx.fillStyle="#b8c880"; ctx.fillRect(ox+S,oy+2*S,6*S,4*S);
  ctx.fillStyle="#222"; ctx.fillRect(ox+2*S,oy+3*S,S,S); ctx.fillRect(ox+5*S,oy+3*S,S,S);
  ctx.fillStyle="#443322"; ctx.fillRect(ox+3*S,oy+5*S,2*S,S);
  ctx.fillStyle="#664400"; ctx.fillRect(ox,oy+6*S,8*S,4*S);
  ctx.fillStyle="#3d2900"; ctx.fillRect(ox+S,oy+10*S,2*S,4*S); ctx.fillRect(ox+5*S,oy+10*S,2*S,4*S);
  ctx.restore();
}

function drawDealerCanvas(ctx:CanvasRenderingContext2D, d:Dealer, anim:AnimState){
  const S=2, cx=d.x*TS+TS/2, cy=d.y*TS+TS/2;
  const ox=Math.floor(cx-4*S), oy=Math.floor(cy-7*S);
  const pulse=0.4+0.3*Math.sin(anim.guardBob*0.03*Math.PI);
  ctx.save();
  ctx.shadowColor="#9933ff"; ctx.shadowBlur=12+pulse*8;
  ctx.fillStyle="#2a0044"; ctx.fillRect(ox-S,oy+S,10*S,S); ctx.fillRect(ox,oy-S,8*S,2*S);
  ctx.fillStyle="#1a0a2e"; ctx.fillRect(ox+S,oy+2*S,6*S,4*S);
  ctx.fillStyle=`rgba(153,51,255,${(0.7+pulse*0.3).toFixed(2)})`;
  ctx.fillRect(ox+2*S,oy+3*S,S,S); ctx.fillRect(ox+5*S,oy+3*S,S,S);
  ctx.fillStyle="#1a0033"; ctx.fillRect(ox-S,oy+6*S,10*S,5*S); ctx.fillRect(ox,oy+11*S,8*S,3*S);
  ctx.restore();
}

function spawnStageParticle(px:number, py:number, particles:Particle[]){
  if(particles.length>80) return;
  const colors=["#9933ff","#ff6b35","#00ff88","#00aaff","#ffcc00","#ff4488"];
  particles.push({ x:px*TS+Math.random()*TS, y:py*TS+Math.random()*TS, vx:(Math.random()-0.5)*1.5, vy:-Math.random()*2-0.5, life:1, color:colors[Math.floor(Math.random()*colors.length)], size:1+Math.random()*2 });
}

function updateParticles(particles:Particle[]){
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];
    p.x+=p.vx; p.y+=p.vy; p.vy+=0.06; p.life-=0.018;
    if(p.life<=0) particles.splice(i,1);
  }
}

function drawParticles(ctx:CanvasRenderingContext2D, particles:Particle[]){
  for(const p of particles){
    ctx.save();
    ctx.globalAlpha=Math.max(0,p.life);
    ctx.fillStyle=p.color; ctx.shadowColor=p.color; ctx.shadowBlur=4;
    ctx.fillRect(p.x-p.size/2,p.y-p.size/2,p.size,p.size);
    ctx.restore();
  }
}

function drawGame(ctx:CanvasRenderingContext2D, data:RenderData, anim:AnimState){
  const {venue,playerPos,guards,wooks,dealers,avatar,coneSet}=data;
  if(!venue) return;
  const guardSet=new Set(guards.map(g=>`${g.x},${g.y}`));
  const wookSet=new Set(wooks.map(w=>`${w.x},${w.y}`));
  const dealerSet=new Set(dealers.map(d=>`${d.x},${d.y}`));
  const playerKey=`${playerPos.x},${playerPos.y}`;
  for(let y=0;y<ROWS;y++) for(let x=0;x<COLS;x++){
    const inCone=coneSet.has(`${x},${y}`);
    const k=`${x},${y}`;
    const hasEnt=playerKey===k||guardSet.has(k)||wookSet.has(k)||dealerSet.has(k);
    drawTileCanvas(ctx,venue.map[y][x],x,y,inCone,hasEnt);
  }
  drawStageAura(ctx,venue.map,anim.auraTick);
  drawParticles(ctx,anim.particles);
  for(const d of dealers) drawDealerCanvas(ctx,d,anim);
  for(const w of wooks) drawWookCanvas(ctx,w,anim);
  for(const g of guards) drawGuardCanvas(ctx,g,anim);
  drawPlayerCanvas(ctx,playerPos,avatar,anim);
}

export default function FestivalSurvivor() {
  const [screen, setScreen] = useState("title");
  const [avatar, setAvatar] = useState<AvatarData | null>(null);
  const [crew, setCrew] = useState<string[]>([]);
  const [crewInput, setCrewInput] = useState(["","","",""]);
  const [homieCooldown, setHomieCooldown] = useState(0);
  const [crewShield, setCrewShield] = useState(false);
  const [rep, setRep] = useState(0);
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
  const [log, setLog] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const [modalCursor, setModalCursor] = useState(0);
  const [inventoryCursor, setInventoryCursor] = useState(0);
  const [bladder, setBladder] = useState(0);
  const [headyPoints, setHeadyPoints] = useState(0);
  const [currentPhase, setCurrentPhase] = useState<SetPhase | null>(null);
  const [arrivalStep, setArrivalStep] = useState<number | null>(null);
  const [inStageZone, setInStageZone] = useState(false);
  const [positionQuality, setPositionQuality] = useState(0);
  const gameRef = useRef<HTMLDivElement>(null);
  const vibeMilestonesRef = useRef<Set<number>>(new Set());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const animRef = useRef<AnimState>({walkTick:0,walkFrame:0,lastDir:"down",wookBob:0,guardBob:0,auraTick:0,particles:[]});
  const renderDataRef = useRef<RenderData>({venue:null,playerPos:{x:10,y:8},guards:[],wooks:[],dealers:[],avatar:null,coneSet:new Set()});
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

  useEffect(()=>{ statsRef.current=stats; },[stats]);
  useEffect(()=>{ posRef.current=playerPos; },[playerPos]);
  useEffect(()=>{ crewShieldRef.current=crewShield; },[crewShield]);
  useEffect(()=>{ modalRef.current=modal; },[modal]);
  useEffect(()=>{ setCursor(0); },[screen]);
  useEffect(()=>{ setModalCursor(0); },[modal]);
  useEffect(()=>{ setInventoryCursor(0); },[showInventory]);

  useEffect(()=>{
    const cs=venue?new Set(guards.flatMap(g=>getConePositions(g,venue.map)).map(c=>`${c.x},${c.y}`)):new Set<string>();
    renderDataRef.current={venue,playerPos,guards,wooks,dealers,avatar,coneSet:cs};
  },[venue,playerPos,guards,wooks,dealers,avatar]);

  useEffect(()=>{
    if(screen!=="game"){ cancelAnimationFrame(rafRef.current); return; }
    const canvas=canvasRef.current; if(!canvas) return;
    const ctx=canvas.getContext("2d"); if(!ctx) return;
    let tick=0;
    const loop=()=>{
      tick++;
      const anim=animRef.current;
      anim.walkTick++; if(anim.walkTick%8===0) anim.walkFrame=(anim.walkFrame+1)%2;
      anim.wookBob++; anim.guardBob++; anim.auraTick++;
      const data=renderDataRef.current;
      if(data.venue&&tick%3===0){
        for(let y=0;y<ROWS;y++) for(let x=0;x<COLS;x++){
          if(data.venue.map[y][x]===T.STAGE&&Math.abs(x-data.playerPos.x)<=7&&Math.abs(y-data.playerPos.y)<=7&&Math.random()<0.25)
            spawnStageParticle(x,y,anim.particles);
        }
      }
      updateParticles(anim.particles);
      drawGame(ctx,data,anim);
      rafRef.current=requestAnimationFrame(loop);
    };
    rafRef.current=requestAnimationFrame(loop);
    return()=>cancelAnimationFrame(rafRef.current);
  },[screen]);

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

  const addLog = (msg: string) => setLog(p=>[msg,...p].slice(0,5));

  const initVenue = (key: VenueKey) => {
    const v = VENUES[key];
    setVenue({...v,key});
    setPlayerPos({...v.startPos});
    posRef.current={...v.startPos};
    const initStats={hydration:80,energy:80,vibe:60,cash:120};
    setStats(initStats);
    statsRef.current=initStats;
    setInventory([]);
    setStrikes(0);
    setSteps(0);
    stepRef.current=0;
    setSetStreak(0);
    setHomieCooldown(0);
    setCrewShield(false);
    setBladder(0);
    vibeMilestonesRef.current=new Set();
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
    setLog([`🎪 Welcome to ${v.name}!`,`Space/Enter near tiles to interact. I = inventory.`]);
    setGuards(v.securityPaths.map((path,i)=>({
      id:i, pathIdx:0, pathDir:1,
      x:path[0][0], y:path[0][1], path, dir:"right",
    })));
    const ws = Array.from({length:v.wookCount},(_,i)=>{
      let wx,wy;
      do { wx=1+Math.floor(Math.random()*(COLS-2)); wy=1+Math.floor(Math.random()*(ROWS-2)); }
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
      setGuards(prev=>prev.map(g=>{
        const path=g.path;
        let ni=g.pathIdx+g.pathDir;
        if(ni>=path.length){ni=path.length-2; return {...g,pathIdx:ni,pathDir:-1,x:path[ni][0],y:path[ni][1],dir:"left"};}
        if(ni<0){ni=1; return {...g,pathIdx:ni,pathDir:1,x:path[ni][0],y:path[ni][1],dir:"right"};}
        const [nx,ny]=path[ni];
        const dx=nx-g.x, dy=ny-g.y;
        const dir=dx>0?"right":dx<0?"left":dy>0?"down":"up";
        return {...g,pathIdx:ni,x:nx,y:ny,dir};
      }));
    },1800);
    return ()=>clearInterval(tick);
  },[screen,venue]);

  // Wook wander
  useEffect(()=>{
    if(screen!=="game"||!venue) return;
    const tick = setInterval(()=>{
      setWooks(prev=>prev.map(w=>{
        const dirs=[{dx:0,dy:0},{dx:1,dy:0},{dx:-1,dy:0},{dx:0,dy:1},{dx:0,dy:-1}];
        const d=dirs[Math.floor(Math.random()*dirs.length)];
        const nx=w.x+d.dx, ny=w.y+d.dy;
        if(nx<1||nx>=COLS-1||ny<1||ny>=ROWS-1) return w;
        if(venue.map[ny][nx]===T.WALL) return w;
        return {...w,x:nx,y:ny};
      }));
    },900);
    return ()=>clearInterval(tick);
  },[screen,venue]);

  // Guard cone check
  useEffect(()=>{
    if(screen!=="game"||!venue||modal) return;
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
    if(screen!=="game"||!venue||modal) return;
    for(const w of wooks){
      if(w.x===playerPos.x&&w.y===playerPos.y){
        if(crewShield){
          setCrewShield(false);
          addLog("🛡️ Your crew blocked the wook! Shield used up.");
          setWooks(prev=>prev.map(wk=>wk.id===w.id?{...wk,x:1+Math.floor(Math.random()*(COLS-2)),y:1+Math.floor(Math.random()*(ROWS-2))}:wk));
          return;
        }
        const resist=avatar?.id==="hippie"&&Math.random()<0.2;
        if(!resist){
          const enc=WOOK_ENCOUNTERS[Math.floor(Math.random()*WOOK_ENCOUNTERS.length)];
          setModal({type:"wook",enc});
        }
        setWooks(prev=>prev.map(wk=>wk.id===w.id?{...wk,x:1+Math.floor(Math.random()*(COLS-2)),y:1+Math.floor(Math.random()*(ROWS-2))}:wk));
        return;
      }
    }
  },[wooks,playerPos]);

  const handleSecurityCheck = () => {
    if(modal) return;
    const redItems=inventory.filter(i=>i.risk===2);
    const yellowItems=inventory.filter(i=>i.risk===1);
    if(redItems.length>0){
      const newStrikes=strikes+1;
      setStrikes(newStrikes);
      setModal({type:"security",severity:"red",item:redItems[0],newStrikes});
    } else if(yellowItems.length>0){
      setModal({type:"security",severity:"yellow",item:yellowItems[0]});
    } else {
      setModal({type:"security",severity:"green"});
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
      {label:"🍺 Beer",desc:`${homie} grabs you a cold one`,effect:{vibe:10,hydration:-8},log:`🍺 ${homie} brought beers! +10 vibe`},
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
    setModal({type:"homie",homie,options});
    setHomieCooldown(20);
  };

  const resolveHomie = (option: HomieOption) => {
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
    if(e.key==="i"||e.key==="I"){ setShowInventory(p=>!p); return; }
    if(e.key==="p"||e.key==="P"){ if(!modal) setModal({type:"pause"}); return; }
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
              if(ev.yesMove){setPlayerPos(p=>({...p,y:Math.min(ROWS-1,p.y+1)}));addLog("🚶 You moved back a bit.");}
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
        e.preventDefault(); setModalCursor(c=>Math.max(0,c-1)); return;
      }
      if(e.key==="ArrowDown"||e.key==="s"){
        e.preventDefault();
        let max=0;
        if(modal.type==="tile") max=getTileActions(modal.tile).length-1;
        else if(modal.type==="dealer"&&venue) max=(VENUE_ITEMS[venue.key as keyof typeof VENUE_ITEMS]||[]).length+inventory.length;
        else if(modal.type==="homie") max=modal.options.length;
        else if(modal.type==="boredom"){const ev=BOREDOM_EVENTS[modal.idx];if(ev.yesStats||ev.yesMove||ev.noSecurity) max=1;}
        setModalCursor(c=>Math.min(max,c+1)); return;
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
          if(bd) setBladder(b=>Math.max(0,Math.min(100,b+bd)));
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
    setPlayerPos(prev=>{
      const newX=prev.x+dir.dx, newY=prev.y+dir.dy;
      if(newX<0||newX>=COLS||newY<0||newY>=ROWS) return prev;
      if(!venue||venue.map[newY][newX]===T.WALL) return prev;
      const ns=stepRef.current+1;
      stepRef.current=ns;
      setSteps(ns);
      // Stage zone tracking
      const stageDist=distToNearestStage(venue.map,newX,newY);
      const isInZone=stageDist<=5;
      setInStageZone(isInZone);
      inStageZoneRef.current=isInZone;
      if(isInZone&&arrivalStepRef.current===null){
        setArrivalStep(ns);
        arrivalStepRef.current=ns;
      }
      const atStage=venue.map[newY][newX]===T.STAGE||venue.map[newY][newX]===T.CROWD;
      setSetStreak(streak=>{
        const next=atStage?streak+1:0;
        const mult=Math.min(5,1+Math.floor(next/4));
        const baseDrain=venue.heat>85?0.5:0.2;
        const crowdMult=atStage?1+(next/10):1;
        const hd=baseDrain*crowdMult;
        const ed=(avatar?.id==="raver"?0.15:0.2)*(atStage?1+(next/12):1);
        const vibeGain=atStage?0.1*mult:-0.05;
        setStats(p=>({
          ...p,
          hydration:Math.max(0,p.hydration-hd),
          energy:Math.max(0,p.energy-ed),
          vibe:Math.max(0,Math.min(100,p.vibe+vibeGain)),
        }));
        return next;
      });
      if(venue&&venue.map[newY][newX]===T.STAGE&&ns%25<2){
        const sm=STAGE_MOMENTS[Math.floor(Math.random()*STAGE_MOMENTS.length)];
        setModal({type:"stage",text:sm});
        setStats(p=>({...p,vibe:Math.min(100,p.vibe+15)}));
      }
      // Grass cash find — ~2.5% chance per step on grass
      if(venue.map[newY][newX]===T.GRASS&&Math.random()<0.025){
        const found=1+Math.floor(Math.random()*5);
        setStats(p=>({...p,cash:p.cash+found}));
        addLog(`💵 Found $${found} crumpled in the grass!`);
      }
      return {x:newX,y:newY};
    });
  },[modal,showInventory,venue,dealers,avatar,modalCursor,inventory,inventoryCursor]);

  const resolveModal = () => {
    if(!modal) return;
    if(modal.type==="wook"){
      const enc=modal.enc;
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
    if(modal.type==="security"){
      if(modal.severity==="red"){
        setInventory(p=>p.filter(i=>i.risk<2));
        addLog(`👮 Strike ${modal.newStrikes}/3. Red items confiscated.`);
        if((modal.newStrikes??0)>=3){ setModal(null); setScreen("busted"); return; }
      } else if(modal.severity==="yellow"){
        setInventory(p=>p.filter(i=>i.id!==modal.item?.id));
        setStats(p=>({...p,cash:Math.max(0,p.cash-30)}));
        addLog(`👮 Fined $30. ${modal.item?.name} confiscated.`);
      } else {
        addLog("👮 Security let you go. Stay clean.");
      }
    }
    if(modal.type==="stage") addLog(modal.text);
    if(modal.type==="boredom"){
      const ev=BOREDOM_EVENTS[modal.idx];
      if(ev.autoStats){
        setStats(p=>{const n={...p} as Record<string,number>;(Object.entries(ev.autoStats!) as [string,number][]).forEach(([k,v])=>{n[k]=Math.max(0,Math.min(k==="cash"?9999:100,(n[k]||0)+v));});return n as unknown as Stats;});
      }
      if(ev.autoHeady!==undefined) setHeadyPoints(p=>Math.min(100,p+ev.autoHeady!));
    }
    if(modal.type==="surprise"){
      setHeadyPoints(p=>Math.min(100,p+modal.headyDelta));
      if(modal.vibeDelta>0) setStats(p=>({...p,vibe:Math.min(100,p.vibe+modal.vibeDelta)}));
      addLog(`⚡ ${modal.text}`);
    }
    setModal(null);
    setTimeout(()=>{
      if(statsRef.current.hydration<=0||statsRef.current.energy<=0) setScreen("gameover");
      if(stepRef.current>=(venue?.stepGoal||150)) setScreen("win");
    },100);
  };

  const handleTileInteract = (action: string) => {
    if(!modal||modal.type!=="tile") return;
    const tile=modal.tile;
    if(tile===T.WATER&&action==="drink"){
      setStats(p=>({...p,hydration:Math.min(100,p.hydration+40)}));
      setBladder(b=>Math.min(100,b+20));
      addLog("💧 Refilled at the water station! +40 hydration");
    }
    if(tile===T.VENDOR&&action==="burrito"){
      const cost=avatar?.id==="cowboy"?6:8;
      if(statsRef.current.cash>=cost){ setStats(p=>({...p,energy:Math.min(100,p.energy+20),cash:p.cash-cost})); addLog(`🌮 Burrito! +20 energy, -$${cost}`); }
      else addLog("😬 Not enough cash.");
    }
    if(tile===T.VENDOR&&action==="beer"){
      if(statsRef.current.cash>=14){ setStats(p=>({...p,vibe:Math.min(100,p.vibe+10),hydration:Math.max(0,p.hydration-10),cash:p.cash-14})); setBladder(b=>Math.min(100,b+25)); addLog("🍺 Beer! +10 vibe, -$14 🚽↑"); }
      else addLog("😬 Not enough cash.");
    }
    if(tile===T.TENT&&action==="rest"){
      setStats(p=>({...p,energy:Math.min(100,p.energy+25)}));
      setBladder(b=>Math.max(0,b-30));
      addLog("⛺ Rested at camp. +25 energy.");
    }
    if(tile===T.PORTA&&action==="use"){
      const msg=bladder>70?"🚽 Made it just in time. Full relief!":"🚽 Precautionary trip. Smart thinking.";
      setBladder(0);
      setStats(p=>({...p,energy:Math.min(100,p.energy+5)}));
      addLog(msg);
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
      addLog(`🎸 Worked the lot! Sold a miracle — +$${earned}, -12 energy`);
    }
    setModal(null);
  };

  const handleBuyItem = (itemId: string) => {
    const item=ITEMS.find(i=>i.id===itemId);
    if(!item) return;
    const disc=(avatar?.id==="dreads"&&item.risk>0)||(avatar?.id==="cowboy"&&item.risk===0)?0.9:1;
    const price=Math.round(item.price*disc);
    if(statsRef.current.cash<price){ addLog("💸 Not enough cash."); return; }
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
    if(bd) setBladder(b=>Math.max(0,Math.min(100,b+bd)));
    addLog(`${item.emoji} Bought ${item.name} for $${price}`);
  };

  const handleSellItem = (item: Item) => {
    const mult=avatar?.id==="dreads"?0.6:0.5;
    const earned=Math.max(1,Math.round(item.price*mult));
    setInventory(p=>p.filter(i=>i.uid!==item.uid));
    setStats(p=>({...p,cash:p.cash+earned}));
    addLog(`${item.emoji} Sold ${item.name} to dealer — +$${earned}`);
  };

  const handleWin = () => {
    const earned=(venue?.repReward??0)+(strikes===0?15:0)+(stats.vibe>70?10:0)+(stats.cash>60?5:0);
    setRep(p=>p+earned);
    document.body.style.transition="opacity 0.2s linear";
    document.body.style.opacity="0";
    setTimeout(()=>{ setScreen("win"); document.body.style.opacity="1"; },200);
  };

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
    setBladder(b=>Math.min(100,b+0.35+heatBonus+shroomSpike));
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
    const phase=schedule.find(p=>steps>=p.startStep&&steps<p.endStep)||null;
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
      const gain=(pq/100)*phase.headyMult*(crewShieldRef.current?1.3:1.0)*0.5;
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
        setModal({type:"boredom",idx});
      }
    }

    // Surprise events — once per phase, based on surpriseChance
    if(phase&&phase.surpriseChance&&!surpriseFiredRef.current.has(phase.startStep)){
      if(Math.random()<phase.surpriseChance){
        surpriseFiredRef.current.add(phase.startStep);
        const isOpener=!phase.isHeadliner&&phase.headyMult>0;
        const pool=isOpener?OPENER_SURPRISES:HEADLINER_SURPRISES;
        const ev=pool[Math.floor(Math.random()*pool.length)];
        setModal({type:"surprise",text:ev.text,headyDelta:ev.headyDelta,vibeDelta:ev.vibeDelta});
      }
    }
  },[steps]);

  useEffect(()=>{
    if(screen==="game"&&venue){
      if(stats.hydration<=0||stats.energy<=0) setScreen("gameover");
      if(steps>=venue.stepGoal) handleWin();
      if(bladder>=100&&!modal){
        setBladder(0);
        setStats(p=>({...p,vibe:Math.max(0,p.vibe-40),cash:Math.max(0,p.cash-15)}));
        setModal({type:"accident"});
      }
      // Vibe milestones — one-time cash rewards per run
      if(!modal){
        const milestones=[{t:50,b:8},{t:75,b:15},{t:90,b:25},{t:100,b:40}];
        for(const {t,b} of milestones){
          if(stats.vibe>=t&&!vibeMilestonesRef.current.has(t)){
            vibeMilestonesRef.current.add(t);
            setStats(p=>({...p,cash:p.cash+b}));
            setModal({type:"vibemilestone",threshold:t,bonus:b});
            break;
          }
        }
      }
    }
  },[stats,steps,bladder]);

  useEffect(()=>{ if(screen==="game") gameRef.current?.focus(); },[screen]);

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
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",animation:"fadeIn 0.3s ease"}}>
      <style>{`${pf} @keyframes flicker{0%,100%{opacity:1}92%{opacity:1}93%{opacity:.4}95%{opacity:1}97%{opacity:.7}} @keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{textAlign:"center",padding:40}}>
        <div style={{fontSize:56,marginBottom:16,animation:"pulse 2s infinite"}}>🎪</div>
        <h1 style={{color:"#00ff88",fontSize:20,letterSpacing:2,animation:"flicker 4s infinite",marginBottom:8,textShadow:"0 0 20px #00ff88"}}>FESTIVAL</h1>
        <h1 style={{color:"#ff6b35",fontSize:14,letterSpacing:4,marginBottom:40,textShadow:"0 0 20px #ff6b35"}}>SURVIVOR</h1>
        <p style={{color:"#666",fontSize:8,marginBottom:40,lineHeight:2}}>NAVIGATE THE GROUNDS<br/>AVOID WOOKS & SECURITY<br/>SURVIVE THE WEEKEND</p>
        <button onClick={()=>goTo("avatar")} style={{background:"transparent",border:"2px solid #00ff88",color:"#00ff88",padding:"12px 32px",fontSize:10,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",letterSpacing:2,textShadow:"0 0 10px #00ff88",boxShadow:"0 0 20px #00ff8844"}}>▶ PRESS START</button>
        <p style={{color:"#333",fontSize:7,marginTop:40}}>WASD/arrows • Space/Enter to interact • I = inventory</p>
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
        </div>
      </div>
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
                  style={{background:isSelected?"#0d1a0d":"#111",border:`2px solid ${isSelected?"#00ff88":"#333"}`,padding:16,width:175,cursor:"pointer",transition:"all 0.2s"}}>
                  <div style={{fontSize:28,marginBottom:8}}>{v.emoji}</div>
                  <div style={{color:isSelected?"#00ff88":"#fff",fontSize:9,marginBottom:4}}>{isSelected?"▶ ":""}{v.name}</div>
                  <div style={{color:"#888",fontSize:7,marginBottom:8}}>{v.location}</div>
                  <div style={{color:"#aaa",fontSize:6,lineHeight:1.8,marginBottom:8}}>{v.desc}</div>
                  <div style={{display:"flex",gap:2,marginBottom:8}}>
                    {Array.from({length:4}).map((_,i)=><span key={i} style={{color:i<v.difficulty?"#ff6b35":"#222",fontSize:10}}>⚡</span>)}
                  </div>
                  <div style={{color:"#00ff88",fontSize:6}}>+{v.repReward} rep on win</div>
                </div>
                );
              })}
            </div>
          </div>
        );
      }); })()}
      <button onClick={()=>goTo("crew")} style={{marginTop:8,background:"transparent",border:"1px solid #333",color:"#555",padding:"8px 20px",fontSize:8,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>← BACK</button>
    </div>
  );

  if(screen==="busted") return (
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",animation:"fadeIn 0.3s ease"}}>
      <style>{`${pf} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{fontSize:64,marginBottom:24}}>🚔</div>
      <h1 style={{color:"#ff4444",fontSize:16,marginBottom:16,textShadow:"0 0 20px #ff4444"}}>BUSTED</h1>
      <p style={{color:"#666",fontSize:9,marginBottom:8}}>3 strikes. Security escorted you out.</p>
      <p style={{color:"#444",fontSize:8,marginBottom:40}}>You lasted {steps} steps.</p>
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
      <p style={{color:"#444",fontSize:8,marginBottom:40}}>Steps: {steps}</p>
      <div style={{display:"flex",gap:16}}>
        <button onClick={()=>{setCursor(0);if(venue) goToVenue(venue.key);}} style={{background:"transparent",border:`2px solid ${cursor===0?"#ff4444":"#333"}`,color:cursor===0?"#ff4444":"#555",padding:"10px 24px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>{cursor===0?"▶ ":""}↺ TRY AGAIN</button>
        <button onClick={()=>{setCursor(1);goTo("select");}} style={{background:"transparent",border:`2px solid ${cursor===1?"#aaa":"#333"}`,color:cursor===1?"#aaa":"#555",padding:"10px 24px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer"}}>{cursor===1?"▶ ":""}⇐ SELECT</button>
      </div>
    </div>
  );

  if(screen==="win") return (
    <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"'Press Start 2P',monospace",animation:"fadeIn 0.3s ease"}}>
      <style>{`${pf} @keyframes rainbow{0%{color:#ff6b35}33%{color:#00ff88}66%{color:#00aaff}100%{color:#ff6b35}} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{fontSize:64,marginBottom:24}}>🎉</div>
      <h1 style={{fontSize:16,marginBottom:16,animation:"rainbow 2s infinite"}}>YOU SURVIVED!</h1>
      <p style={{color:"#00ff88",fontSize:9,marginBottom:8}}>{venue?.name} — COMPLETE</p>
      <p style={{color:"#666",fontSize:8,marginBottom:4}}>Vibe: {Math.round(stats.vibe)}% | Cash: ${stats.cash} | Strikes: {strikes}</p>
      <p style={{color:"#ff6b35",fontSize:9,marginBottom:16}}>REP: {rep} pts</p>
      {headyPoints>0&&(()=>{
        const rating=headyPoints>=90?"All-time show 🌟":headyPoints>=70?"Rail life 🤘":headyPoints>=50?"Front 20 🎵":headyPoints>=30?"Mid-crowd vibes 😐":"Were you really there? 🤷";
        const col=headyPoints>=90?"#aa44ff":headyPoints>=70?"#9933ff":headyPoints>=50?"#7722cc":headyPoints>=30?"#555":"#333";
        return <div style={{textAlign:"center",marginBottom:28,padding:"12px 24px",border:`2px solid ${col}`,boxShadow:`0 0 20px ${col}44`}}>
          <div style={{color:"#aa44ff",fontSize:7,marginBottom:8,letterSpacing:2}}>✨ HEADY SCORE</div>
          <div style={{color:col,fontSize:11,marginBottom:4}}>{headyPoints} pts</div>
          <div style={{color:"#aaa",fontSize:8}}>{rating}</div>
        </div>;
      })()}
      <button onClick={()=>goTo("select")} style={{background:"transparent",border:"2px solid #00ff88",color:"#00ff88",padding:"12px 28px",fontSize:9,fontFamily:"'Press Start 2P',monospace",cursor:"pointer",textShadow:"0 0 10px #00ff88"}}>▶ PLAY AGAIN</button>
    </div>
  );

  if(screen==="game"&&venue){
    const streakMult=Math.min(5,1+Math.floor(setStreak/4));

    return (
      <div style={{width:"100%",minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",padding:10,fontFamily:"'Press Start 2P',monospace"}}
        tabIndex={0} ref={gameRef} onKeyDown={handleKey}>
        <style>{`${pf} @keyframes blink{0%,100%{opacity:1}50%{opacity:.3}} @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>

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
            <canvas ref={canvasRef} width={COLS*TS} height={ROWS*TS} onClick={()=>gameRef.current?.focus()} style={{display:"block",border:"2px solid #222"}}/>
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
            </div>
          </div>

          {/* Sidebar */}
          <div style={{flex:1,display:"flex",flexDirection:"column",gap:8}}>
            <div style={{background:"#111",border:"1px solid #222",padding:10}}>
              <div style={{color:"#666",fontSize:7,marginBottom:8,letterSpacing:2}}>SURVIVAL STATS</div>
              <StatBar label="💧 HYDRATION" value={stats.hydration} color={stats.hydration<25?"#ff4444":stats.hydration<50?"#ffaa00":"#00aaff"} thick={true}/>
              <StatBar label="⚡ ENERGY" value={stats.energy} color={stats.energy<25?"#ff4444":"#ffcc00"}/>
              <StatBar label="🎵 VIBE" value={stats.vibe} color="#00ff88"/>
              <StatBar label="🚽 BLADDER" value={bladder} color={bladder>=90?"#ff4444":bladder>=70?"#ffaa00":"#4499ff"}/>
              <StatBar label="✨ HEADY" value={headyPoints} color="#aa44ff"/>
              <div style={{marginTop:6,display:"flex",flexDirection:"column",gap:3}}>
                <div style={{color:"#555",fontSize:7}}>progress: {steps}/{venue.stepGoal}</div>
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
                    if(bd) setBladder(b=>Math.max(0,Math.min(100,b+bd)));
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

        {/* WOOK MODAL */}
        {modal?.type==="wook"&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.85)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}}>
            <div style={{background:"#111",border:"2px solid #888",padding:28,maxWidth:340,textAlign:"center"}}>
              <div style={{fontSize:36,marginBottom:12}}>🧟</div>
              <div style={{color:"#aaa",fontSize:8,lineHeight:2,marginBottom:20}}>{modal.enc.text}</div>
              <button onClick={resolveModal} style={{...btnStyle("#888"),animation:"blink 1.5s infinite"}}>OK [ENTER]</button>
            </div>
          </div>
        )}

        {/* SECURITY MODAL */}
        {modal?.type==="security"&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.88)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}}>
            <div style={{background:"#0a0000",border:`2px solid ${modal.severity==="red"?"#ff4444":modal.severity==="yellow"?"#ffaa00":"#888"}`,padding:28,maxWidth:360,textAlign:"center"}}>
              <div style={{fontSize:36,marginBottom:12}}>👮</div>
              <div style={{color:modal.severity==="red"?"#ff4444":modal.severity==="yellow"?"#ffaa00":"#888",fontSize:9,marginBottom:12,letterSpacing:2}}>
                {modal.severity==="red"?"BUSTED — STRIKE "+(modal.newStrikes??"")+"/3":modal.severity==="yellow"?"FINED":"LET GO"}
              </div>
              <div style={{color:"#aaa",fontSize:8,lineHeight:2,marginBottom:20}}>
                {modal.severity==="red"?`Found your ${modal.item?.name}. Confiscated. ${(modal.newStrikes??0)>=3?"You're out.":"One more strike and you're out."}`:modal.severity==="yellow"?`Your ${modal.item?.name} is confiscated. $30 fine.`:"You're clean. Move along."}
              </div>
              <button onClick={resolveModal} style={btnStyle(modal.severity==="red"?"#ff4444":modal.severity==="yellow"?"#ffaa00":"#888")}>OK [ENTER]</button>
            </div>
          </div>
        )}

        {/* STAGE MOMENT MODAL */}
        {modal?.type==="stage"&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.85)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}}>
            <div style={{background:"#0d0020",border:"2px solid #9933ff",padding:28,maxWidth:360,textAlign:"center",boxShadow:"0 0 40px #9933ff44"}}>
              <div style={{fontSize:32,marginBottom:12}}>🎸</div>
              <div style={{color:"#9933ff",fontSize:8,marginBottom:12,letterSpacing:2}}>STAGE MOMENT</div>
              <div style={{color:"#fff",fontSize:8,lineHeight:2,marginBottom:16}}>{modal.text}</div>
              <div style={{color:"#00ff88",fontSize:8,marginBottom:16}}>+15 VIBE</div>
              <button onClick={resolveModal} style={btnStyle("#9933ff")}>🤘 HELL YEAH [ENTER]</button>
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

        {/* ACCIDENT MODAL */}
        {modal?.type==="accident"&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.92)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}}>
            <div style={{background:"#0a001a",border:"2px solid #00aaff",padding:28,maxWidth:380,textAlign:"center",boxShadow:"0 0 40px #00aaff22"}}>
              <div style={{fontSize:36,marginBottom:12}}>💦</div>
              <div style={{color:"#00aaff",fontSize:9,marginBottom:12,letterSpacing:2}}>NATURE CALLED.</div>
              <div style={{color:"#aaa",fontSize:8,lineHeight:2,marginBottom:16}}>
                Couldn't make it to a porta-john in time.<br/>The crowd noticed.
              </div>
              <div style={{color:"#ff4444",fontSize:8,marginBottom:20}}>-40 VIBE  -$15 (emergency shorts)</div>
              <button onClick={resolveModal} style={btnStyle("#00aaff")}>WALK OF SHAME [ENTER]</button>
            </div>
          </div>
        )}

        {/* VIBE MILESTONE MODAL */}
        {modal?.type==="vibemilestone"&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.85)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}}>
            <div style={{background:"#0a1a0a",border:"2px solid #00ff88",padding:28,maxWidth:340,textAlign:"center",boxShadow:"0 0 40px #00ff8833"}}>
              <div style={{fontSize:36,marginBottom:12}}>🎵</div>
              <div style={{color:"#00ff88",fontSize:9,marginBottom:12,letterSpacing:2}}>VIBE MILESTONE</div>
              <div style={{color:"#fff",fontSize:8,lineHeight:2,marginBottom:8}}>{modal.threshold}% VIBE ACHIEVED</div>
              <div style={{color:"#ff6b35",fontSize:9,marginBottom:20}}>+${modal.bonus} VIBES PAY THE BILLS</div>
              <button onClick={resolveModal} style={btnStyle("#00ff88")}>🤘 LET'S GO [ENTER]</button>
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

        {/* SURPRISE MODAL */}
        {modal?.type==="surprise"&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.85)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100}}>
            <div style={{background:"#0d0020",border:"2px solid #aa44ff",padding:28,maxWidth:360,textAlign:"center",boxShadow:"0 0 40px #aa44ff44"}}>
              <div style={{fontSize:32,marginBottom:12}}>✨</div>
              <div style={{color:"#aa44ff",fontSize:8,letterSpacing:2,marginBottom:12}}>SURPRISE MOMENT</div>
              <div style={{color:"#fff",fontSize:7,lineHeight:2,marginBottom:16}}>{modal.text}</div>
              <div style={{display:"flex",justifyContent:"center",gap:16,marginBottom:20}}>
                {modal.headyDelta!==0&&<div style={{color:modal.headyDelta>0?"#aa44ff":"#ff4444",fontSize:8}}>{modal.headyDelta>0?"+":""}{modal.headyDelta} HEADY</div>}
                {modal.vibeDelta!==0&&<div style={{color:modal.vibeDelta>0?"#00ff88":"#ff4444",fontSize:8}}>{modal.vibeDelta>0?"+":""}{modal.vibeDelta} VIBE</div>}
              </div>
              <button onClick={resolveModal} style={btnStyle("#aa44ff")}>✨ NOTED [ENTER]</button>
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
              <button onClick={()=>setModal(null)} style={btnStyle("#555","#999")}>▶ RESUME</button>
            </div>
          </div>
        )}

        {/* HUD HINTS */}
        <div style={{width:"100%",maxWidth:900,marginTop:4,display:"flex",justifyContent:"center",gap:16,color:"#2a2a2a",fontSize:6,fontFamily:"'Press Start 2P',monospace",letterSpacing:1}}>
          <span>[↑↓←→] MOVE</span>
          <span>[SPC] INTERACT</span>
          <span>[I] INVENTORY</span>
          <span>[P] PAUSE</span>
        </div>
      </div>
    );
  }

  return null;
}
