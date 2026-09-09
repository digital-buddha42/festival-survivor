import type { EventCard } from "./types";

/**
 * Conversations. These are never drawn by the timed deck — they fire only when
 * you walk up to someone and talk to them, so `phases` is permissive and the
 * NPC's own phase list does the gating.
 */

const EVERYWHERE = ["lot", "entry", "setOne", "setBreak", "setTwo", "encore"] as const;
const P = [...EVERYWHERE];

export const NPC_CARDS: EventCard[] = [
  // ---- Kyle -------------------------------------------------------------
  {
    id: "npc.kyle.story",
    phases: P,
    conversation: true,
    flavor: "bit",
    emoji: "🧟",
    title: "KYLE HAS A STORY",
    body: "It's about a show in 1997. You have heard the opening of this story before, possibly from Kyle, possibly today. He is standing slightly too close and has already started.",
    choices: [
      {
        label: "Let him finish",
        hint: "it takes a while",
        outcomes: [
          {
            weight: 2,
            text: "Four minutes. The story has no ending — it just stops. But he was so happy telling it that you feel weirdly good about the whole thing.",
            effect: { sanity: -6, vibe: 12 },
          },
          {
            weight: 2,
            text: "It goes nowhere. It goes nowhere for a long time. You lose something you will not get back.",
            effect: { sanity: -14 },
          },
          {
            weight: 1,
            text: "It turns out to be an actual, structurally sound anecdote with a payoff. You are genuinely delighted. Kyle contains multitudes.",
            effect: { sanity: 10, vibe: 16 },
          },
        ],
      },
      {
        label: "\"Kyle. Kyle. I have to go.\"",
        hint: "clean escape",
        outcomes: [
          {
            weight: 3,
            text: "He takes it well. He always takes it well. That's somehow worse.",
            effect: { sanity: -3 },
          },
          {
            weight: 1,
            text: "He follows you for eleven steps still talking, then peels off toward someone else. The cycle continues.",
            effect: { sanity: -7 },
          },
        ],
      },
    ],
  },
  {
    id: "npc.kyle.borrow",
    phases: P,
    conversation: true,
    flavor: "trap",
    emoji: "🧟",
    title: "KYLE NEEDS TEN DOLLARS",
    body: "He needs ten dollars. He will pay you back. He is extremely specific about the mechanism by which he will pay you back, which involves a friend named Sprout and a van.",
    choices: [
      {
        label: "Give him the ten",
        hint: "$10",
        requires: { minCash: 10 },
        outcomes: [
          {
            weight: 3,
            text: "Gone. Obviously gone. You knew it was gone when you handed it over and you did it anyway, which says something about you.",
            effect: { cash: -10, sanity: -4 },
          },
          {
            weight: 1,
            text: "Two hours later he finds you in a crowd of nine thousand people and hands you ten dollars. You have no idea how. Nobody does.",
            effect: { cash: -10, vibe: 20, sanity: 12 },
          },
        ],
      },
      {
        label: "\"I've got nothing on me.\"",
        hint: "he can tell",
        outcomes: [
          {
            text: "He can tell. He doesn't push. He wanders off and you feel like the villain in a story about a man named Kyle.",
            effect: { sanity: -6, vibe: -4 },
          },
        ],
      },
    ],
  },
  {
    id: "npc.kyle.miracle",
    phases: P,
    conversation: true,
    flavor: "clutch",
    emoji: "🧟",
    title: "KYLE HAS WATER",
    body: "Kyle is holding four bottles of water. Nobody knows where Kyle gets anything. He is offering you one with the air of a man who has never once considered that this might be strange.",
    choices: [
      {
        label: "Take the water",
        hint: "don't ask",
        outcomes: [
          {
            weight: 4,
            text: "Cold. Sealed. Perfect. He refuses money. He says 'the lot provides' and means it completely.",
            effect: { hydration: 34, vibe: 8, bladder: 12 },
          },
          {
            weight: 1,
            text: "It's warm and the seal is already broken. You drink it anyway because you are not in a position to be principled.",
            effect: { hydration: 16, sanity: -5, bladder: 12 },
          },
        ],
      },
      {
        label: "Politely decline",
        hint: "you have questions",
        outcomes: [
          {
            text: "He shrugs and gives it to the next person. You watch that person's night get slightly better and think about your choices.",
            effect: { sanity: -3 },
          },
        ],
      },
    ],
  },
  {
    id: "npc.kyle.crystal",
    phases: P,
    conversation: true,
    flavor: "gamble",
    emoji: "🔮",
    title: "KYLE WANTS TO TRADE",
    body: "He is holding a cloudy quartz crystal the size of a plum. He wants to trade it for 'whatever feels right.' He is watching your face very carefully to determine what feels right.",
    choices: [
      {
        label: "Trade him five dollars",
        hint: "$5",
        requires: { minCash: 5 },
        outcomes: [
          {
            weight: 2,
            text: "You now own a rock. You will carry this rock for the rest of the night and, later, for years.",
            effect: { cash: -5, vibe: 10, sanity: 4 },
          },
          {
            weight: 2,
            text: "Forty minutes later you flip it to a guy in a poncho for twenty dollars. The lot provides. You are the lot now.",
            effect: { cash: 15, vibe: 14 },
          },
        ],
      },
      {
        label: "Trade him nothing, take nothing",
        hint: "walk away",
        outcomes: [
          {
            text: "He nods like you've passed a test neither of you agreed to take, and presses the crystal into your hand anyway.",
            effect: { vibe: 6, sanity: 5 },
          },
        ],
      },
    ],
  },

  // ---- Officer Henderson ------------------------------------------------
  {
    id: "npc.henderson.chat",
    phases: P,
    conversation: true,
    flavor: "bit",
    emoji: "👮",
    title: "OFFICER HENDERSON",
    body: "He's leaning against a barricade with the posture of a man forty minutes from the end of a double. He nods at you. It is not a threatening nod. It is barely a nod.",
    choices: [
      {
        label: "Ask how his night's going",
        hint: "he'll tell you",
        outcomes: [
          {
            weight: 3,
            text: "He tells you. At length. Somebody threw a shoe. He's not mad about the shoe, he's mad about what the shoe represents. You part as something like friends.",
            effect: { sanity: 12, vibe: 6 },
          },
          {
            weight: 1,
            text: "\"It's going.\" That's the whole answer. Somehow it's enough. You both stand there a moment and then you move on.",
            effect: { sanity: 6 },
          },
        ],
      },
      {
        label: "Nod back and keep walking",
        hint: "correct",
        outcomes: [
          {
            text: "Perfect transaction. Two adults acknowledging each other's existence and requiring nothing further.",
            effect: { sanity: 4 },
          },
        ],
      },
    ],
  },
  {
    id: "npc.henderson.bagcheck",
    phases: P,
    conversation: true,
    flavor: "trap",
    emoji: "👮",
    title: "\"MIND IF I TAKE A LOOK?\"",
    body: "Not a real question, but he's asking it politely, which is more than he has to do. He's already looking at the way you're standing.",
    choices: [
      {
        label: "Open the bag",
        hint: "depends what's in it",
        outcomes: [
          {
            weight: 3,
            text: "He glances in, sees nothing interesting, and waves you through. 'Have a good one. Drink water.'",
            effect: { sanity: 8 },
          },
          {
            weight: 2,
            text: "He finds it. He looks at it, then at you, with an expression of enormous weariness. It goes in the bin. You get a warning.",
            effect: { dropRisk: "hot", strike: 1, sanity: -12 },
          },
        ],
      },
      {
        label: "\"I'd rather not.\"",
        hint: "bold",
        outcomes: [
          {
            weight: 3,
            text: "\"Then I'd rather you didn't come in.\" You go through the whole thing anyway, slower, and with an audience.",
            effect: { strike: 1, sanity: -16, vibe: -8 },
          },
          {
            weight: 1,
            text: "He looks at you for a long three seconds, decides he does not have the energy for this, and waves you on.",
            effect: { sanity: -6, vibe: 10 },
          },
        ],
      },
    ],
  },
  {
    id: "npc.henderson.tired",
    phases: P,
    conversation: true,
    flavor: "clutch",
    emoji: "👮",
    title: "HE'S SEEN YOU BEFORE",
    body: "\"You were out by the fence earlier. You alright? You don't look alright.\" He is not being a cop right now. He is being a guy who has watched a lot of people have a bad night.",
    requires: { sanityBelow: 45 },
    choices: [
      {
        label: "Admit you're struggling",
        hint: "he's asking sincerely",
        outcomes: [
          {
            text: "He walks you to a medical tent, gets you a water and an electrolyte packet, and does not make it a thing. Then he goes back to work.",
            effect: { sanity: 30, hydration: 25, energy: 10, bladder: 10 },
          },
        ],
      },
      {
        label: "\"I'm good, thanks.\"",
        hint: "you are not good",
        outcomes: [
          {
            text: "\"Sure.\" He hands you a water anyway and walks off before you can refuse it.",
            effect: { hydration: 18, sanity: 8, bladder: 8 },
          },
        ],
      },
    ],
  },

  // ---- Zara -------------------------------------------------------------
  {
    id: "npc.zara.menu",
    phases: P,
    conversation: true,
    flavor: "clutch",
    emoji: "🌮",
    title: "ZARA'S CART",
    body: "Handwritten menu, four items, all of them good. She's been doing this longer than most of the bands have existed and she has never once burned anything.",
    choices: [
      {
        label: "The burrito ($12)",
        hint: "$12 · the real move",
        requires: { minCash: 12 },
        outcomes: [
          {
            text: "It is enormous and it is perfect and it costs twelve dollars, which is a bargain and both of you know it.",
            effect: { cash: -12, energy: 42, sanity: 14, bladder: 8 },
          },
        ],
      },
      {
        label: "Just a coffee ($4)",
        hint: "$4 · cheap fix",
        requires: { minCash: 4 },
        outcomes: [
          {
            text: "Strong, scalding, served in a cup that is too thin for it. Exactly what you needed.",
            effect: { cash: -4, energy: 22, bladder: 14 },
          },
        ],
      },
      {
        label: "Just chat",
        hint: "free",
        outcomes: [
          {
            text: "She tells you which of tonight's food carts to avoid and why. The information is specific, actionable, and slightly horrifying.",
            effect: { sanity: 10, vibe: 5 },
          },
        ],
      },
    ],
  },
  {
    id: "npc.zara.regular",
    phases: P,
    conversation: true,
    flavor: "clutch",
    emoji: "🌮",
    title: "\"YOU AGAIN.\"",
    body: "She says it the way people say it when they've decided they like you. There is already food in her hand and it is already moving toward you.",
    choices: [
      {
        label: "Take it",
        hint: "she insists",
        outcomes: [
          {
            text: "On the house. She won't discuss it. You are now a regular, which at a festival is a kind of citizenship.",
            effect: { energy: 34, sanity: 16, vibe: 10, bladder: 6 },
          },
        ],
      },
      {
        label: "Pay her anyway",
        hint: "$12",
        requires: { minCash: 12 },
        outcomes: [
          {
            text: "She takes the money, rolls her eyes, and gives you a second one for free. You have made a friend and lost the argument.",
            effect: { cash: -12, energy: 44, sanity: 20, vibe: 14, bladder: 8 },
          },
        ],
      },
    ],
  },

  // ---- Deb --------------------------------------------------------------
  {
    id: "npc.deb.advice",
    phases: P,
    conversation: true,
    flavor: "gamble",
    emoji: "🎻",
    title: "DEB HAS ADVICE",
    body: "She's been on tour since '94. She delivers priceless wisdom and total nonsense in exactly the same tone, and she will not indicate which is which.",
    choices: [
      {
        label: "Take the advice",
        hint: "coin flip",
        outcomes: [
          {
            weight: 2,
            text: "\"Drink before you're thirsty, sit before you're tired, leave before it's over.\" It reorganises your entire approach to the night.",
            effect: { sanity: 22, energy: 14, vibe: 10 },
          },
          {
            weight: 2,
            text: "\"Never stand downwind of a man in a wizard hat.\" You follow this advice. You will never know if it helped.",
            effect: { sanity: 6, vibe: 8 },
          },
          {
            weight: 1,
            text: "\"The second set is a lie told by the first set.\" You think about this for forty minutes instead of watching the band.",
            effect: { sanity: -12, vibe: -8 },
          },
        ],
      },
      {
        label: "Ask what she's seen tonight",
        hint: "safer",
        outcomes: [
          {
            text: "She lists four things. Two are impossible. She is completely calm about all four.",
            effect: { vibe: 12, sanity: 5 },
          },
        ],
      },
    ],
  },
  {
    id: "npc.deb.setlist",
    phases: P,
    conversation: true,
    flavor: "clutch",
    emoji: "🎻",
    title: "DEB KNOWS THE SETLIST",
    body: "She doesn't have the setlist. She has never had the setlist. She is going to tell you the setlist and she is going to be roughly seventy percent correct, which is better than anyone else.",
    choices: [
      {
        label: "Listen",
        hint: "worth it",
        outcomes: [
          {
            weight: 3,
            text: "She's right about the opener and right about the encore. When it happens you turn around and she's already looking at you.",
            effect: { vibe: 26, sanity: 8 },
          },
          {
            weight: 1,
            text: "She's completely wrong, confidently, about everything. The show is better than what she predicted.",
            effect: { vibe: 14 },
          },
        ],
      },
    ],
  },
  {
    id: "npc.deb.94",
    phases: P,
    conversation: true,
    flavor: "bit",
    emoji: "🎻",
    title: "\"THIS IS NOTHING.\"",
    body: "You mentioned it was crowded. This was a mistake. She is now describing a field in Ohio in 1994 in which, by her account, there were no rules of any kind.",
    choices: [
      {
        label: "Ask what happened in Ohio",
        hint: "you've committed now",
        outcomes: [
          {
            weight: 2,
            text: "Eleven minutes. Three separate arrests, none of them hers. A tractor. You come away changed and slightly frightened of her.",
            effect: { sanity: -8, vibe: 24 },
          },
          {
            weight: 1,
            text: "She stops halfway through, says 'you had to be there,' and refuses to continue. This is the worst possible outcome.",
            effect: { sanity: -12, vibe: 4 },
          },
        ],
      },
      {
        label: "\"Sounds like Ohio.\"",
        hint: "she'll respect it",
        outcomes: [
          {
            text: "She laughs for a genuinely long time and tells you you'll be fine tonight. Coming from Deb, that's a weather forecast.",
            effect: { sanity: 16, vibe: 10 },
          },
        ],
      },
    ],
  },

  // ---- The Guy ----------------------------------------------------------
  {
    id: "npc.guy.offer",
    phases: P,
    conversation: true,
    flavor: "gamble",
    emoji: "🕶️",
    title: "THE GUY",
    body: "You did not see him arrive. He's standing at a conversational distance with his hands in his hoodie and he has already assessed your entire financial situation.",
    choices: [
      {
        label: "See what he's got ($20)",
        hint: "$20 · zero warranty",
        requires: { minCash: 20 },
        outcomes: [
          {
            weight: 2,
            text: "It's exactly what he said it was. Rare, in this economy. The night takes on a pleasant shimmer.",
            effect: { cash: -20, vibe: 30, sanity: -8, addItem: "powder" },
          },
          {
            weight: 2,
            text: "It is not what he said it was. It is not close to what he said it was. You have been sold a small amount of nothing.",
            effect: { cash: -20, sanity: -14, vibe: -6 },
          },
        ],
      },
      {
        label: "\"I'm alright, man.\"",
        hint: "free",
        outcomes: [
          {
            text: "He's already looking past you at someone else. You were never really the point.",
            effect: {},
          },
        ],
      },
    ],
  },
  {
    id: "npc.guy.discount",
    phases: P,
    conversation: true,
    flavor: "trap",
    emoji: "🕶️",
    title: "\"SPECIAL PRICE FOR YOU.\"",
    body: "There is no reason for the price to be special. You have never met. He is saying it with total conviction and the price genuinely is lower, which is the part that worries you.",
    choices: [
      {
        label: "Take the deal ($10)",
        hint: "$10 · suspiciously cheap",
        requires: { minCash: 10 },
        outcomes: [
          {
            weight: 1,
            text: "Best ten dollars you have ever spent. You will look for him at every show for the next four years and never find him.",
            effect: { cash: -10, vibe: 34, sanity: 8 },
          },
          {
            weight: 3,
            text: "There was a reason it was cheap. The reason arrives about twenty minutes later and stays for a while.",
            effect: { cash: -10, sanity: -20, energy: -12, vibe: 8 },
          },
        ],
      },
      {
        label: "Walk away",
        hint: "correct, probably",
        outcomes: [
          {
            text: "You walk. Behind you he makes the same offer to someone else at a different price. You made the right call. Probably.",
            effect: { sanity: 4 },
          },
        ],
      },
    ],
  },
];
