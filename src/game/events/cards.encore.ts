import type { EventCard } from "./types";

export const ENCORE_CARDS: EventCard[] = [
  {
    id: "encore.lights",
    phases: ["encore"],
    flavor: "clutch",
    weight: 3,
    emoji: "✨",
    title: "They're Coming Back Out",
    body: "The house lights stayed down. Eleven thousand people understand this simultaneously and the noise that follows is less like cheering and more like weather.",
    choices: [
      {
        label: "Everything you have left",
        hint: "there is no later",
        outcomes: [
          {
            text: "You have nothing in reserve and you spend it all anyway, because reserves are for people who have another day. You will not be able to speak tomorrow. Correct decision.",
            effect: { vibe: 40, energy: -25, hydration: -15, sanity: 15 },
          },
        ],
      },
      {
        label: "Beat the traffic",
        hint: "the coward's alpha",
        outcomes: [
          {
            text: "You walk out during the encore and you are on the highway in eleven minutes while forty thousand people sit in a field. You are home by midnight. You will regret this specifically and repeatedly for years.",
            effect: { energy: 20, sanity: 10, vibe: -35 },
          },
        ],
      },
    ],
  },
  {
    id: "encore.ballad",
    phases: ["encore"],
    flavor: "bit",
    weight: 3,
    emoji: "🕯️",
    title: "Solo Piano",
    body: "One guy, one piano, eleven thousand people not making a sound. Someone near you is crying without any embarrassment about it whatsoever. Phones go up and then, remarkably, most of them come back down.",
    choices: [
      {
        label: "Stand in it",
        hint: "just be there",
        outcomes: [
          {
            text: "Four minutes. You will describe this to people badly for the rest of your life and none of them will get it and that will be fine, because you were there and they were not.",
            effect: { vibe: 30, sanity: 25, energy: 5 },
          },
        ],
      },
      {
        label: "Find your crew for this one",
        hint: "shared or nothing",
        outcomes: [
          {
            text: "You get to them with ninety seconds left in the song and none of you say anything and all four of you are standing shoulder to shoulder for the last chord. That's the photograph. There is no photograph.",
            effect: { vibe: 35, sanity: 20, energy: -8 },
          },
        ],
      },
    ],
  },
  {
    id: "encore.legs",
    phases: ["encore"],
    flavor: "trap",
    weight: 2,
    emoji: "🦵",
    title: "Your Body Files A Complaint",
    body: "You have been standing for nine hours. Something in your left knee has started reporting in. There is one song left and then a forty-minute walk to a car you are no longer certain you can find.",
    choices: [
      {
        label: "One more song. Stand.",
        hint: "you'll pay for it",
        outcomes: [
          {
            text: "You stand. It costs you something real. It is the last song of the night and you spend the walk back to the car in genuine discomfort and you do not regret it for one second.",
            effect: { vibe: 25, energy: -20, sanity: 8 },
          },
        ],
      },
      {
        label: "Sit down on the lawn for it",
        hint: "listen, don't watch",
        outcomes: [
          {
            text: "You sit on cold grass at the back of the lawn and listen to the last song of the night with your eyes closed and your legs out in front of you. It's a completely different show from down here. It's a good one.",
            effect: { vibe: 15, energy: 15, sanity: 18 },
          },
        ],
      },
    ],
  },
  {
    id: "encore.kyle.goodbye",
    phases: ["encore"],
    flavor: "bit",
    weight: 2,
    emoji: "🧟",
    title: "Kyle Says Goodbye",
    body: "Kyle appears one last time. He does not say anything about the show. He looks at you for a second too long and says, \"Get home safe, alright?\" and he means it more than anyone has meant anything all day.",
    choices: [
      {
        label: "\"You too, Kyle\"",
        hint: "he has a name now",
        outcomes: [
          {
            text: "He grins like you've given him something. Maybe you have. He disappears into the crowd and you never see him again and you think about him more than you'd expect.",
            effect: { vibe: 25, sanity: 22 },
          },
        ],
      },
      {
        label: "Give him your last water",
        hint: "costs you, worth it",
        requires: { hasItem: "nalgene" },
        outcomes: [
          {
            text: "He accepts it with both hands like it's a ceremony. \"I'll get you back next tour.\" He will not get you back next tour. That was never the point.",
            effect: { dropItem: "nalgene", vibe: 30, sanity: 28 },
          },
        ],
      },
    ],
  },
];
