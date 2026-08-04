import type { EventCard } from "./types";

export const ENTRY_CARDS: EventCard[] = [
  {
    id: "entry.henderson.clean",
    phases: ["entry"],
    flavor: "clutch",
    weight: 3,
    emoji: "👮",
    title: "Officer Henderson",
    body: "He is fifty-six years old, he has been standing on hot asphalt for nine hours, and he does not want to find anything. He wants to go home. His body language is begging you not to make today complicated.",
    choices: [
      {
        label: "Open the bag, make eye contact",
        hint: "confidence is the product",
        outcomes: [
          {
            weight: 4,
            text: "He glances in, sees a water bottle and a poncho, and waves you through in under three seconds. \"Have a good show, bud.\" You have never felt more like a functioning adult.",
            effect: { sanity: 10, vibe: 5 },
          },
          {
            weight: 1,
            text: "He digs. He really digs. He finds a receipt from 2019 and looks at it for longer than seems necessary. Then he sighs and waves you through. Nothing happened. Your heart rate says otherwise.",
            effect: { sanity: -12, vibe: 3 },
          },
        ],
      },
      {
        label: "Try the other line",
        hint: "the shorter one, suspiciously",
        outcomes: [
          {
            weight: 2,
            text: "The other line is shorter because it is the line with the dogs in it. You are in the dog line now. You cannot leave the dog line without it meaning something.",
            effect: { sanity: -18, energy: -5 },
          },
          {
            weight: 2,
            text: "The other line is shorter because that guard is fast. You are inside in ninety seconds. Sometimes the shortcut is just a shortcut.",
            effect: { sanity: 8, energy: 5 },
          },
        ],
      },
    ],
  },
  {
    id: "entry.hot.search",
    phases: ["entry"],
    flavor: "trap",
    weight: 4,
    emoji: "🚨",
    title: "You Are Carrying",
    body: "You've got something hot in the bag and the line is moving and there is a folding table with a bright light over it about forty feet ahead. You have roughly ninety seconds to decide who you are.",
    requires: { hasRisk: "hot" },
    choices: [
      {
        label: "Walk through like you own the place",
        hint: "🎲 real risk",
        outcomes: [
          {
            weight: 3,
            text: "You walk. He waves you through without looking up. You get maybe eight steps past the table before your legs remember they're legs. Absolutely worth it. Never again. You will do it again.",
            effect: { vibe: 20, sanity: -10 },
          },
          {
            weight: 2,
            text: "Henderson finds it in eleven seconds. He is not angry. He is disappointed, which is significantly worse. Confiscated, strike one, and a short speech about choices.",
            effect: { strike: 1, dropRisk: "hot", sanity: -20, vibe: -10 },
          },
        ],
      },
      {
        label: "Ditch it in the bushes",
        hint: "lose the item, keep the record",
        outcomes: [
          {
            text: "You execute a maneuver that is somewhere between a stretch and a crime. It's gone. You're clean. You are also thirty-five dollars poorer and you will absolutely not find it again after the show.",
            effect: { dropRisk: "hot", sanity: 5, vibe: -12 },
          },
        ],
      },
      {
        label: "Consume the evidence",
        hint: "immediately, in a line, at 6pm",
        outcomes: [
          {
            text: "Problem solved. New problem created. The new problem will introduce itself in about forty minutes and it will be very hard to explain to Officer Henderson if you're still in this line.",
            effect: { dropRisk: "hot", vibe: 35, sanity: -25, energy: 10 },
          },
        ],
      },
    ],
  },
  {
    id: "entry.grey.flask",
    phases: ["entry"],
    flavor: "gamble",
    weight: 3,
    emoji: "🥃",
    title: "The Flask Question",
    body: "It's shaped like a phone. It has a phone case on it. It is not a phone and everyone who has ever worked a bag check knows exactly what it is.",
    requires: { hasRisk: "grey" },
    choices: [
      {
        label: "Phone pocket, act natural",
        hint: "🎲 it's worked before",
        outcomes: [
          {
            weight: 2,
            text: "Straight through. The phone case is doing heroic work. You will recommend this method to strangers for the rest of your life.",
            effect: { vibe: 12, sanity: 5 },
          },
          {
            weight: 2,
            text: "\"That's not a phone.\" It is not a phone. He pours it out into a trash can with real ceremony while you watch, and charges you nothing, which somehow makes it worse.",
            effect: { dropRisk: "grey", vibe: -15, sanity: -10 },
          },
        ],
      },
      {
        label: "Drink it in the line",
        hint: "no evidence, no crime",
        outcomes: [
          {
            text: "You do the whole thing in the queue like a man taking medicine. The couple behind you applaud. You are through security in four minutes and extremely, extremely present.",
            effect: { dropRisk: "grey", vibe: 22, hydration: -18, sanity: -8 },
          },
        ],
      },
    ],
  },
  {
    id: "entry.line",
    phases: ["entry"],
    flavor: "bit",
    weight: 2,
    emoji: "🚧",
    title: "The Line Is Not Moving",
    body: "There are two thousand people here and four working metal detectors. Somewhere ahead of you a man is arguing about a chair. The sun is directly overhead. You can hear soundcheck.",
    choices: [
      {
        label: "Hold your place",
        hint: "patience",
        outcomes: [
          {
            text: "Twenty-five minutes of shuffling. You make small talk with a woman named Pat who has seen this band ninety-one times and is not bragging, just answering the question. It's fine. It's all fine.",
            effect: { hydration: -12, sanity: -6, vibe: 6 },
          },
        ],
      },
      {
        label: "Drink water while you wait",
        hint: "actually smart",
        requires: { hasItem: "nalgene" },
        outcomes: [
          {
            text: "You use twenty-five dead minutes to solve a problem you'd otherwise have at 10pm. This is the least fun and most correct decision available to you.",
            effect: { hydration: 30, dropItem: "nalgene", sanity: 5 },
          },
        ],
      },
      {
        label: "Push forward through the crowd",
        hint: "everyone will hate you",
        outcomes: [
          {
            text: "You gain maybe fifteen feet and acquire the open hostility of roughly forty people. One of them will end up standing next to you for the entire second set.",
            effect: { energy: -10, sanity: -14, vibe: -5 },
          },
        ],
      },
    ],
  },
  {
    id: "entry.wristband",
    phases: ["entry"],
    flavor: "bit",
    weight: 2,
    emoji: "🎫",
    title: "Wristband Application",
    body: "A nineteen-year-old volunteer is applying your wristband with the focus of a surgeon. She pulls it one click too tight. She looks up at you. You both know.",
    choices: [
      {
        label: "Say nothing",
        hint: "conflict avoidance",
        outcomes: [
          {
            text: "Your hand will be slightly purple for eleven hours. You will think about this wristband more than you think about the encore.",
            effect: { sanity: -10, energy: -3 },
          },
        ],
      },
      {
        label: "Ask her to redo it",
        hint: "use your words",
        outcomes: [
          {
            text: "She redoes it instantly and cheerfully and is glad you said something. The entire interaction takes six seconds. There was never a problem. There was only your unwillingness to speak.",
            effect: { sanity: 12, vibe: 5 },
          },
        ],
      },
    ],
  },
  {
    id: "entry.clean.through",
    phases: ["entry"],
    flavor: "bit",
    weight: 2,
    emoji: "✅",
    title: "Nothing To Declare",
    body: "You are carrying a water bottle, a granola bar, and a poncho. You have never been so boring in your life and it is about to pay off enormously.",
    choices: [
      {
        label: "Stroll through",
        hint: "the reward for planning",
        outcomes: [
          {
            text: "Twelve seconds, table to turnstile. No pat-down, no questions, no adrenaline. The people who packed a flask are still back there. You are inside and the stage is right there.",
            effect: { sanity: 15, vibe: 10, energy: 5 },
          },
        ],
      },
    ],
  },
];
