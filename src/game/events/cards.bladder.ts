import type { EventCard } from "./types";

/**
 * Cards that only exist because the bladder does. Every one is gated on
 * `bladderAbove`, so they never fire at someone who's comfortable — the joke
 * lands because the game already knows you're in trouble.
 */
export const BLADDER_CARDS: EventCard[] = [
  {
    id: "porta-line-math",
    phases: ["lot", "setOne", "setTwo"],
    flavor: "trap",
    weight: 1.3,
    emoji: "🚽",
    title: "THE LINE",
    body: "Fourteen people deep. One of the four units has been roped off with a bandana, which is festival for 'do not open this under any circumstances.' A guy near the front is doing a small involuntary dance.",
    requires: { bladderAbove: 60 },
    choices: [
      {
        label: "Wait it out",
        hint: "the slow correct thing",
        outcomes: [
          {
            weight: 3,
            text: "Nine minutes. You miss a song you like. You emerge fully operational and weirdly serene.",
            effect: { sanity: 12, vibe: -6, bladder: -100 },
          },
          {
            weight: 1,
            text: "The line moves fast because two units free up at once. You're back before the song ends.",
            effect: { sanity: 14, bladder: -100 },
          },
        ],
      },
      {
        label: "Try the roped-off one",
        hint: "there was a reason",
        outcomes: [
          {
            weight: 3,
            text: "There was a reason. You will not be describing it. You use it anyway, because you have to.",
            effect: { sanity: -14, bladder: -100 },
          },
          {
            weight: 1,
            text: "Someone roped it off to save it for their friend. Their friend is not here. It's pristine. You've won something today.",
            effect: { sanity: 16, vibe: 5, bladder: -100 },
          },
        ],
      },
      {
        label: "Find a tree instead",
        hint: "risky, fast",
        outcomes: [
          {
            weight: 2,
            text: "You find a tree with a surprising amount of privacy. Efficient. Dignified, even. Nobody needs to know.",
            effect: { bladder: -100, vibe: 3 },
          },
          {
            weight: 2,
            text: "A staff member with a flashlight explains that this is exactly what the four hundred porta-potties are for.",
            effect: { sanity: -10, bladder: -100, strike: 1 },
          },
        ],
      },
    ],
  },
  {
    id: "porta-headlamp",
    phases: ["setOne", "setTwo", "encore"],
    flavor: "bit",
    emoji: "🔦",
    title: "SOMEONE LEFT A HEADLAMP",
    body: "Hanging on the hook inside. Still on. Whoever left it did you a genuine kindness and also, in a deeper sense, a terrible one, because now you can see.",
    requires: { bladderAbove: 50 },
    choices: [
      {
        label: "Take the headlamp",
        hint: "pay it forward later",
        outcomes: [
          {
            text: "You pocket it. Three hours later you'll use it to find your car and think about that stranger with real affection.",
            effect: { sanity: 8, vibe: 6, bladder: -100 },
          },
        ],
      },
      {
        label: "Leave it for the next person",
        hint: "the lot provides",
        outcomes: [
          {
            text: "You leave it on. The lot provides. Someone will need it more than you and that's the whole deal.",
            effect: { sanity: 14, vibe: 8, bladder: -100 },
          },
        ],
      },
    ],
  },
  {
    id: "porta-during-the-one",
    phases: ["setTwo", "encore"],
    flavor: "gamble",
    weight: 1.4,
    emoji: "🎸",
    title: "THEY START THE ONE",
    body: "The opening notes of the song you drove six hours for. You are eleven minutes past the point where this was a manageable situation. Both of these facts are true at the same time.",
    requires: { bladderAbove: 78 },
    choices: [
      {
        label: "Hold. Absolutely hold.",
        hint: "for the song",
        outcomes: [
          {
            weight: 2,
            text: "You hold. It is the best version you have ever heard and you experience roughly forty percent of it.",
            effect: { vibe: 22, sanity: -18 },
          },
          {
            weight: 2,
            text: "You hold and your body files a formal complaint. You remember the song mainly as a physical ordeal.",
            effect: { vibe: 10, sanity: -26 },
          },
        ],
      },
      {
        label: "Go. Now. Sprint.",
        hint: "lose the song, keep the night",
        outcomes: [
          {
            weight: 3,
            text: "You sprint, you handle it, you sprint back. You catch the last four minutes and they are enough. Correct call.",
            effect: { sanity: 18, vibe: -10, energy: -8, bladder: -100 },
          },
          {
            weight: 1,
            text: "You get back as the song ends. A stranger sees your face and says 'oh no, man.' He means it kindly. It does not help.",
            effect: { sanity: 10, vibe: -20, energy: -8, bladder: -100 },
          },
        ],
      },
    ],
  },
  {
    id: "porta-kyle-door",
    phases: ["lot", "setOne", "setTwo"],
    flavor: "bit",
    emoji: "🧟",
    title: "KYLE IS AT THE DOOR",
    body: "You have finally reached the front of the line. Kyle is standing beside the unit, not in the line, just near it. He wants to tell you about a show in 1997. He has correctly identified that you cannot leave.",
    requires: { bladderAbove: 68 },
    choices: [
      {
        label: "Listen to the whole story",
        hint: "you are trapped",
        outcomes: [
          {
            text: "It takes four minutes. It is, against all odds, a genuinely great story. You go in, come out, and he's gone.",
            effect: { sanity: 4, vibe: 10, bladder: -100 },
          },
        ],
      },
      {
        label: "Hold up one finger and go in",
        hint: "he will wait",
        outcomes: [
          {
            weight: 3,
            text: "He waits. He is still talking when you come out. He did not stop while you were inside.",
            effect: { sanity: 8, vibe: -3, bladder: -100 },
          },
          {
            weight: 1,
            text: "He waits, finishes the story, and hands you a cold water from somewhere. Kyle contains multitudes.",
            effect: { sanity: 14, hydration: 20, bladder: -100 },
          },
        ],
      },
    ],
  },
];
