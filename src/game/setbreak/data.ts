import type { BreakDefinition, Errand, Interruption } from "./types";

export const BREAK_TYPES: BreakDefinition[] = [
  {
    kind: "long",
    weight: 34,
    seconds: 150,
    announced: 150,
    label: "LONG BREAK",
    emoji: "🟢",
    intro:
      "Lights half up. Somebody says \"they always take twenty-five,\" and for once that's true. You have real time here. The question is whether you'll use it or waste it deciding how to use it.",
  },
  {
    kind: "short",
    weight: 30,
    seconds: 72,
    announced: 72,
    label: "SHORT BREAK",
    emoji: "🟡",
    intro:
      "The drum tech is already back out. This is a ten minute break at most and everyone in this venue had the same idea about the bathroom at the same moment. Pick two things. You get two things.",
  },
  {
    kind: "fake",
    weight: 16,
    seconds: 38,
    announced: 150,
    label: "LONG BREAK",
    emoji: "🟢",
    intro:
      "Lights half up. Someone near you announces confidently that it's a twenty-five minute break. You have all the time in the world. Go do everything.",
  },
  {
    kind: "sprint",
    weight: 20,
    seconds: 96,
    announced: 96,
    distance: 360,
    label: "CROSS-FESTIVAL SPRINT",
    emoji: "🚨",
    intro:
      "Set break here overlaps the opener across the grounds. Three hundred and sixty yards of mud, fencing, and eleven thousand people moving the other direction. Your legs already hurt. Go now or don't go.",
  },
];

export const ERRANDS: Errand[] = [
  {
    id: "water",
    label: "Water station",
    emoji: "💧",
    seconds: 25,
    blurb: "+35 hydration",
    effect: { hydration: 35, bladder: 18 },
    interruptChance: 0.35,
    done: "💧 Filled up. Cold, free, and the single best use of twenty-five seconds available.",
  },
  {
    id: "porta",
    label: "Porta line",
    emoji: "🚽",
    seconds: 40,
    blurb: "+relief, line is a gamble",
    effect: { sanity: 22, energy: 5, bladder: -100 },
    interruptChance: 0.5,
    done: "🚽 Handled. You are no longer running a background process and the difference is genuinely enormous.",
  },
  {
    id: "food",
    label: "Grab food",
    emoji: "🌯",
    seconds: 30,
    blurb: "$14 · +30 energy",
    cost: 14,
    effect: { energy: 30, cash: -14, sanity: 6 },
    interruptChance: 0.3,
    done: "🌯 Eaten standing up in ninety seconds flat. Your body sends up a small flare of gratitude.",
  },
  {
    id: "crew",
    label: "Find your crew",
    emoji: "👥",
    seconds: 35,
    blurb: "+vibe, +sanity",
    effect: { vibe: 20, sanity: 18 },
    interruptChance: 0.4,
    done: "👥 Found them. Three minutes of talking about the first set with people who also just watched it. This is the whole reason you came with other people.",
  },
  {
    id: "restock",
    label: "Find The Guy",
    emoji: "🕶️",
    seconds: 30,
    blurb: "$30 · 🔴 hot",
    cost: 30,
    effect: { cash: -30, addItem: "powder", vibe: 8 },
    interruptChance: 0.45,
    done: "🕶️ Transaction complete. You are now carrying something into a second set with security along the rail. Bold.",
  },
  {
    id: "sit",
    label: "Just sit down",
    emoji: "🪑",
    seconds: 20,
    blurb: "+energy, +sanity",
    effect: { energy: 20, sanity: 14 },
    interruptChance: 0.15,
    done: "🪑 Twenty seconds off your feet on a patch of grass. Boring. Correct. You'll feel this at 11pm.",
  },
];

export const SPRINT_ACTIONS: Errand[] = [
  {
    id: "sprint.run",
    label: "Full sprint",
    emoji: "🏃",
    seconds: 12,
    yards: 120,
    blurb: "fast · costs energy",
    effect: { energy: -11, hydration: -8 },
    interruptChance: 0.3,
    done: "🏃 You are genuinely running at a music festival. People are looking. You do not care.",
  },
  {
    id: "sprint.jog",
    label: "Steady jog",
    emoji: "🥾",
    seconds: 16,
    yards: 88,
    blurb: "balanced",
    effect: { energy: -6, hydration: -4 },
    interruptChance: 0.25,
    done: "🥾 A sustainable pace. Unglamorous. Effective.",
  },
  {
    id: "sprint.walk",
    label: "Power walk",
    emoji: "🚶",
    seconds: 20,
    yards: 60,
    blurb: "slow · cheap",
    effect: { energy: -2 },
    interruptChance: 0.2,
    done: "🚶 The speedwalk of a person who refuses to admit they are late.",
  },
  {
    id: "sprint.breathe",
    label: "Catch your breath",
    emoji: "😮‍💨",
    seconds: 14,
    yards: 0,
    blurb: "recover energy",
    effect: { energy: 18, sanity: 6 },
    interruptChance: 0.1,
    done: "😮‍💨 Hands on knees for fourteen seconds. Your heart rate comes down. The clock does not.",
  },
];

export const INTERRUPTIONS: Interruption[] = [
  {
    id: "break.kyle",
    emoji: "🧟",
    title: "Kyle Steps Into Your Path",
    body: "He has positioned himself directly in your route and he is opening with \"okay so in '97—\". The clock is running. He does not know the clock is running. He has never known the clock was running.",
    choices: [
      {
        label: "Push past him",
        hint: "fast, costs a little of your soul",
        seconds: 3,
        effect: { sanity: -10, vibe: -4 },
        text: "You go around him mid-sentence. He keeps talking to the space where you were. You will think about this later, briefly, and feel bad.",
      },
      {
        label: "Give him thirty seconds",
        hint: "expensive",
        seconds: 26,
        effect: { sanity: 8, vibe: 8 },
        text: "You give him half a minute. He tells you the second set opener, correctly, before it happens. You have no idea how he knows. He is right.",
      },
    ],
  },
  {
    id: "break.checkpoint",
    emoji: "👮",
    title: "Checkpoint Between Stages",
    body: "Officer Henderson has been redeployed to the walkway and he is doing spot checks. There is a line. You can see the water station past his shoulder.",
    choices: [
      {
        label: "Walk through",
        hint: "🎲 depends what you've got",
        seconds: 10,
        effect: { sanity: -6 },
        text: "He glances at you, decides you are not worth the paperwork, and waves you on. Ten seconds gone and nothing else.",
      },
      {
        label: "Take the long way",
        hint: "safe, slow",
        seconds: 24,
        effect: { sanity: 4 },
        text: "You loop around behind the beer tents. Nobody checks anything back there. It costs you twenty-four seconds you did not have.",
      },
    ],
  },
  {
    id: "break.portaline",
    emoji: "🚻",
    title: "Forty People Deep",
    body: "The line for the porta banks has become a civic institution. There is a man near the front who has clearly been here since before the first set ended. Nobody is moving.",
    choices: [
      {
        label: "Hold the line",
        hint: "commit",
        seconds: 30,
        effect: { sanity: 20 },
        text: "You hold. It takes thirty more seconds and it is absolutely worth it and you emerge a new person with a completely different outlook on the evening.",
      },
      {
        label: "Bail and find a tree",
        hint: "fast, undignified",
        seconds: 6,
        effect: { sanity: 6, vibe: -10 },
        text: "You make a decision that a younger version of you would have found appalling. It takes six seconds. You are not proud. You are, however, comfortable.",
        abandons: true,
      },
    ],
  },
  {
    id: "break.twenty",
    emoji: "💵",
    title: "There's A Twenty On The Ground",
    body: "Folded once, half in the mud, directly in your path. Three other people have seen it at the same instant you have.",
    choices: [
      {
        label: "Get it",
        hint: "8 seconds",
        seconds: 8,
        effect: { cash: 20, vibe: 5 },
        text: "You get there first. Twenty dollars, slightly damp, entirely yours. Small victories are still victories.",
      },
      {
        label: "Keep moving",
        hint: "free",
        seconds: 0,
        effect: { sanity: -4 },
        text: "You leave it. Someone behind you makes a delighted noise. You do not turn around.",
      },
    ],
  },
  {
    id: "break.mystery",
    emoji: "🤲",
    title: "Three Seconds To Decide",
    body: "A stranger presses something into your hand mid-stride, says \"you'll want this for set two,\" and keeps walking. You are still moving. The clock is still going.",
    choices: [
      {
        label: "Pocket it",
        hint: "🎲 you have no idea",
        seconds: 2,
        effect: { addItem: "caps", vibe: 6, sanity: -8 },
        text: "In the pocket. You'll deal with it later. Later is a second set with security along the rail, so \"later\" is doing a lot of work in that sentence.",
      },
      {
        label: "Hand it back",
        hint: "4 seconds",
        seconds: 4,
        effect: { sanity: 6 },
        text: "You catch up and return it. They seem genuinely confused. You feel like the most boring person at this festival and also the least likely to be searched.",
      },
    ],
  },
  {
    id: "break.crewsupplies",
    emoji: "🎒",
    title: "Your Crew Has The Cooler",
    body: "You spot them thirty seconds in the wrong direction. They are waving. One of them is holding up a Nalgene and pointing at it with real urgency.",
    choices: [
      {
        label: "Go get it",
        hint: "28 seconds, real payoff",
        seconds: 28,
        effect: { hydration: 30, addItem: "nalgene", vibe: 12, sanity: 10 },
        text: "Water, a granola bar, and a full Nalgene for the second set. Thirty seconds well spent. Your crew is better at this than you are.",
      },
      {
        label: "Wave and keep going",
        hint: "free",
        seconds: 0,
        effect: { vibe: -6 },
        text: "You wave. They lower the Nalgene. You will think about that Nalgene at minute forty of the second set.",
      },
    ],
  },
  {
    id: "break.mud",
    emoji: "🕳️",
    title: "The Mud Situation",
    body: "Between you and where you're going there is a section of ground that has stopped being ground. A woman ahead of you goes in to the ankle and comes out with one shoe.",
    sprintOnly: true,
    choices: [
      {
        label: "Straight through it",
        hint: "fast, gross",
        seconds: 6,
        effect: { energy: -10, sanity: -8, vibe: 4 },
        text: "You go through it. Both shoes survive. Your socks are now a permanent part of the evening's story and will remain wet until Tuesday.",
      },
      {
        label: "Around the edge",
        hint: "18 seconds",
        seconds: 18,
        effect: { sanity: 3 },
        text: "You skirt it on the gravel. Dry feet, eighteen seconds. Depending on how this ends, that will have been either wisdom or vanity.",
      },
    ],
  },
];

export const ERRAND_BY_ID = new Map(
  [...ERRANDS, ...SPRINT_ACTIONS].map((e) => [e.id, e])
);
export const INTERRUPTION_BY_ID = new Map(INTERRUPTIONS.map((i) => [i.id, i]));
