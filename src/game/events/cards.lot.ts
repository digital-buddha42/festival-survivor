import type { EventCard } from "./types";

export const LOT_CARDS: EventCard[] = [
  {
    id: "lot.kyle.intro",
    phases: ["lot"],
    flavor: "bit",
    weight: 3,
    emoji: "🧟",
    title: "Kyle Has Found You",
    body: "A wook named Kyle materializes at your left shoulder. He says he remembers you from Alpine. You have never been to Alpine. He is already telling you about the second set.",
    choices: [
      {
        label: "Let him cook",
        hint: "costs time and patience",
        outcomes: [
          {
            weight: 3,
            text: "Twenty minutes later you know Kyle's entire divorce. You also know where the free water spigot is, which he mentioned once, offhandedly, and which turns out to be the single most valuable piece of information you will receive today.",
            effect: { sanity: -12, hydration: 20 },
          },
          {
            weight: 1,
            text: "Kyle talks for a while, then abruptly says \"you're good people\" and hands you a granola bar from somewhere on his person. You decide not to think about where.",
            effect: { sanity: -8, addItem: "granola", vibe: 6 },
          },
        ],
      },
      {
        label: "\"Gotta find my people\"",
        hint: "the universal exit",
        outcomes: [
          {
            text: "It works. It always works. Kyle nods with total understanding and drifts toward his next victim. You feel a little bad. Not bad enough to go back.",
            effect: { sanity: 4, vibe: -3 },
          },
        ],
      },
    ],
  },
  {
    id: "lot.zara.burrito",
    phases: ["lot"],
    flavor: "clutch",
    weight: 3,
    emoji: "🌮",
    title: "Zara's Burrito Operation",
    body: "Zara runs a folding table, a propane burner, and a line eleven people deep. The burritos are twelve dollars and the size of a forearm. She has never once been shut down by anybody.",
    choices: [
      {
        label: "Buy a burrito — $12",
        hint: "worth it",
        requires: { minCash: 12 },
        outcomes: [
          {
            text: "It is perfect. It is warm. There is a rice-to-bean ratio here that suggests years of iteration. You eat it standing up in a parking lot and briefly understand something about happiness.",
            effect: { cash: -12, energy: 30, sanity: 10, vibe: 5 },
          },
        ],
      },
      {
        label: "Buy two — $22",
        hint: "one for later",
        requires: { minCash: 22 },
        outcomes: [
          {
            text: "Zara gives you the two-for deal without being asked, which in lot economics is a form of knighthood. One goes down now. One goes in the bag.",
            effect: { cash: -22, energy: 30, sanity: 10, addItem: "burrito" },
          },
        ],
      },
      {
        label: "Just look at it",
        hint: "free",
        outcomes: [
          {
            text: "You stand near the burritos and inhale. Zara clocks this immediately and says nothing, which is somehow worse.",
            effect: { sanity: -6, energy: -3 },
          },
        ],
      },
    ],
  },
  {
    id: "lot.miracle",
    phases: ["lot"],
    flavor: "clutch",
    weight: 2,
    emoji: "🙏",
    title: "Working The Lot",
    body: "You've got a couple hours and no cash. There's a whole economy out here if you're willing to walk Shakedown with a sign and some nerve.",
    choices: [
      {
        label: "Sell grilled cheese",
        hint: "honest work",
        outcomes: [
          {
            weight: 3,
            text: "You move eleven sandwiches at four dollars each. Your feet hurt. Your back hurts. You have forty-four dollars and the deep, uncomplicated pride of a person who made a thing and sold the thing.",
            effect: { cash: 44, energy: -18, hydration: -8 },
          },
          {
            weight: 1,
            text: "Two sandwiches in, a guy buys your entire cooler for sixty dollars because he 'has a vision.' You do not ask questions. You take the sixty dollars.",
            effect: { cash: 60, energy: -8, vibe: 8 },
          },
        ],
      },
      {
        label: "Miracle a ticket",
        hint: "finger up, hope high",
        outcomes: [
          {
            weight: 2,
            text: "Forty minutes of holding one finger in the air. Nothing. Your arm is tired and a man has told you twice that 'the universe provides.' The universe has not provided.",
            effect: { energy: -12, sanity: -14, vibe: -5 },
          },
          {
            weight: 1,
            text: "A woman walks up, presses a ticket into your hand, says \"pay it forward,\" and is gone before you can respond. You will think about this for years.",
            effect: { vibe: 25, sanity: 15, cash: 20 },
          },
        ],
      },
      {
        label: "Sit in the shade instead",
        hint: "boring, correct",
        outcomes: [
          {
            text: "You find a strip of shade behind a van and simply exist in it for a while. Nothing happens. Nothing is supposed to happen. You will be glad you did this in about four hours.",
            effect: { energy: 15, sanity: 12, hydration: 5 },
          },
        ],
      },
    ],
  },
  {
    id: "lot.theguy",
    phases: ["lot"],
    flavor: "trap",
    weight: 2,
    emoji: "🕶️",
    title: "The Guy",
    body: "A man appears beside you without walking there. He opens a jacket that seems to contain more volume than the jacket. \"I got waters, I got beers, I got the other thing.\"",
    choices: [
      {
        label: "Waters — $4",
        hint: "🟢 clean",
        requires: { minCash: 4 },
        outcomes: [
          {
            text: "Cold. Genuinely cold. You have no idea how he is keeping these cold and you decide that's his business.",
            effect: { cash: -4, addItem: "nalgene" },
          },
        ],
      },
      {
        label: "The other thing — $35",
        hint: "🔴 hot — security cares",
        requires: { minCash: 35 },
        outcomes: [
          {
            text: "He hands you a small unlabeled baggie, says \"pure vibes,\" and is gone. You look down. You look up. There is no one there. There is no plausible direction he could have gone.",
            effect: { cash: -35, addItem: "powder", vibe: 5, sanity: -5 },
          },
        ],
      },
      {
        label: "\"I'm good, man\"",
        hint: "free",
        outcomes: [
          {
            text: "He nods once, respectfully, as though you have passed a test, and evaporates into the crowd.",
            effect: { sanity: 3 },
          },
        ],
      },
    ],
  },
  {
    id: "lot.crew",
    phases: ["lot"],
    flavor: "clutch",
    weight: 2,
    emoji: "👥",
    title: "Your Crew Arrives",
    body: "Three of them, four hours late, no explanation offered. Someone brought a canopy. Someone brought a speaker that will get you asked to leave. Someone brought nothing and is already asking what you brought.",
    choices: [
      {
        label: "Set up camp properly",
        hint: "takes effort",
        outcomes: [
          {
            text: "Canopy up, chairs out, cooler in shade, a genuine base of operations. For the next few hours you are not a person at a festival, you are a person with a living room.",
            effect: { energy: -8, sanity: 22, vibe: 12, hydration: 10 },
          },
        ],
      },
      {
        label: "Skip it, start drinking",
        hint: "the classic error",
        outcomes: [
          {
            text: "Great decision for eleven minutes. The canopy stays in the bag. Later, at 3pm, with no shade and no chairs, you will remember this moment and hate it.",
            effect: { vibe: 18, hydration: -18, energy: -10, sanity: -8 },
          },
        ],
      },
    ],
  },
  {
    id: "lot.deb",
    phases: ["lot"],
    flavor: "bit",
    weight: 2,
    emoji: "🎻",
    title: "Deb Has Advice",
    body: "Deb has been on tour since 1994. She sizes you up, notes your shoes, and delivers a piece of counsel in exactly the same tone whether it is priceless or completely deranged.",
    choices: [
      {
        label: "Take the advice",
        hint: "50/50 at best",
        outcomes: [
          {
            weight: 1,
            text: "\"Drink one water for every beer and don't sit down after 9pm — once you sit down, you're done.\" This is the single best advice anyone will ever give you, delivered for free, in a parking lot.",
            effect: { hydration: 18, energy: 15, sanity: 10 },
          },
          {
            weight: 1,
            text: "\"Never trust a man who brings his own cowbell.\" You wait for more. There is no more. That was the whole thing.",
            effect: { sanity: -5, vibe: 8 },
          },
          {
            weight: 1,
            text: "\"Whatever you do, don't go to the second stage before dark.\" She won't say why. She will not elaborate. She walks away.",
            effect: { sanity: -10, vibe: 5 },
          },
        ],
      },
      {
        label: "Buy her a beer instead",
        hint: "$6",
        requires: { minCash: 6 },
        outcomes: [
          {
            text: "Deb accepts the beer, tells you about a 1997 show in a barn where the power went out and the band kept playing acoustic for ninety minutes, and for a moment you can see it perfectly.",
            effect: { cash: -6, vibe: 20, sanity: 14 },
          },
        ],
      },
    ],
  },
  {
    id: "lot.sunscreen",
    phases: ["lot"],
    flavor: "trap",
    weight: 2,
    emoji: "☀️",
    title: "The Sun Is A Problem",
    body: "It is 2pm and there is no shade anywhere in this parking lot. The asphalt is doing something to the air above it. A guy walks by whose shoulders have already gone a color you associate with emergency rooms.",
    choices: [
      {
        label: "Find shade and hydrate",
        hint: "boring",
        outcomes: [
          {
            text: "You spend twenty minutes doing absolutely nothing productive in the shadow of a box truck, drinking water. It is the highest-value twenty minutes of your entire day.",
            effect: { hydration: 25, energy: 12, sanity: 8 },
          },
        ],
      },
      {
        label: "Push through it",
        hint: "you're fine",
        outcomes: [
          {
            text: "You are not fine. You are currently fine. These are different things and the difference will be explained to you at approximately 8pm.",
            effect: { hydration: -22, energy: -12, vibe: 5 },
          },
        ],
      },
    ],
  },
  {
    id: "lot.parkinglot.beer",
    phases: ["lot"],
    flavor: "bit",
    weight: 2,
    emoji: "🍺",
    title: "Trunk Beer",
    body: "Someone opens a cooler four cars down and the sound carries. The beer in there has been sitting in melted ice since 6am. It is, technically, cold.",
    choices: [
      {
        label: "Accept the beer",
        hint: "free, costs water",
        outcomes: [
          {
            text: "It tastes like a swimming pool and the aluminum is somehow warm at the top and cold at the bottom. You drink the whole thing. You have a wonderful time.",
            effect: { vibe: 14, hydration: -12, sanity: 5 },
          },
        ],
      },
      {
        label: "Ask if they have water",
        hint: "the adult move",
        outcomes: [
          {
            weight: 2,
            text: "They do. It's at the bottom, under everything, and getting it out requires dismantling the entire cooler. They do it happily. Lot people are like this.",
            effect: { hydration: 22, vibe: 6 },
          },
          {
            weight: 1,
            text: "\"Water?\" the guy says, in the tone of someone hearing a word for the first time. He hands you a beer. You take the beer.",
            effect: { vibe: 10, hydration: -8, sanity: -3 },
          },
        ],
      },
    ],
  },
  {
    id: "lot.shakedown",
    phases: ["lot"],
    flavor: "bit",
    weight: 2,
    emoji: "🛍️",
    title: "Shakedown Street",
    body: "A corridor of tapestries, kind veggie burritos, hand-poked jewelry, and at least four separate people selling the exact same bootleg t-shirt with a slightly different typo on it.",
    choices: [
      {
        label: "Buy the shirt with the typo — $15",
        hint: "an heirloom",
        requires: { minCash: 15 },
        outcomes: [
          {
            text: "It says FESITVAL. You will own this shirt for nineteen years. It will outlast two relationships. It will become the single most-complimented item of clothing you have ever purchased.",
            effect: { cash: -15, vibe: 22, sanity: 10 },
          },
        ],
      },
      {
        label: "Just walk it",
        hint: "window shopping",
        outcomes: [
          {
            text: "You do a full lap and buy nothing and see roughly forty dogs. Every single one of them is having the best day of its life. You take some of that with you.",
            effect: { vibe: 12, sanity: 8, energy: -6 },
          },
        ],
      },
      {
        label: "Restock on real supplies",
        hint: "$10, unglamorous",
        requires: { minCash: 10 },
        outcomes: [
          {
            text: "Water, a granola bar, and earplugs. You are the least interesting person on Shakedown Street and by midnight you will be the most functional.",
            effect: { cash: -10, addItem: "earplugs", hydration: 15 },
          },
        ],
      },
    ],
  },
  {
    id: "lot.lostphone",
    phases: ["lot"],
    flavor: "gamble",
    weight: 1,
    emoji: "📱",
    title: "Someone's Phone",
    body: "There is a phone face-down in the gravel by your foot. It is at 4% battery and the lock screen is a photo of a dog wearing sunglasses.",
    choices: [
      {
        label: "Find the owner",
        hint: "costs time",
        outcomes: [
          {
            weight: 3,
            text: "Twenty-five minutes of asking around. You find her. She nearly cries. She gives you her Nalgene, forty dollars, and her genuine friendship, in that order of usefulness.",
            effect: { energy: -12, addItem: "nalgene", cash: 40, vibe: 18, sanity: 8 },
          },
          {
            weight: 2,
            text: "You carry it around for half an hour asking strangers. Nobody claims it. You leave it with the info tent and walk away feeling weirdly empty about the whole thing.",
            effect: { energy: -12, sanity: -5, vibe: 5 },
          },
        ],
      },
      {
        label: "Leave it, not your problem",
        hint: "free",
        outcomes: [
          {
            text: "You step over it. Someone else will handle it. This is almost certainly true and it will nag at you anyway, on and off, for the next six hours.",
            effect: { sanity: -8 },
          },
        ],
      },
    ],
  },
  {
    id: "lot.hydration.station",
    phases: ["lot"],
    flavor: "clutch",
    weight: 2,
    emoji: "🚰",
    title: "The Free Water Spigot",
    body: "Behind the porta banks, unmarked, there is a spigot. There is no line because nobody knows. This is the single most valuable real estate in the entire venue and it is guarded by nothing but obscurity.",
    choices: [
      {
        label: "Drink until you're sick of it",
        hint: "free, do this",
        outcomes: [
          {
            text: "You drink like an animal. You fill everything you have. You dump some on your head. You walk away from that spigot a fundamentally different person than the one who approached it.",
            effect: { hydration: 45, energy: 8, sanity: 6 },
          },
        ],
      },
      {
        label: "Tell everyone about it",
        hint: "good karma, bad tactics",
        outcomes: [
          {
            text: "Within four minutes there is a line of thirty people. You are at the back of it. You have destroyed the thing you loved and you did it out of pure generosity.",
            effect: { hydration: 20, vibe: 15, sanity: -6, energy: -8 },
          },
        ],
      },
    ],
  },
  {
    id: "lot.cornhole",
    phases: ["lot"],
    flavor: "bit",
    weight: 1,
    emoji: "🎯",
    title: "High Stakes Cornhole",
    body: "Two guys with a folding table and a cooler want to play you for twenty dollars. They are wearing matching bucket hats. One of them has a custom bag. This is a trap and everyone involved knows it is a trap.",
    choices: [
      {
        label: "Take the game — $20",
        hint: "you will lose",
        requires: { minCash: 20 },
        outcomes: [
          {
            weight: 3,
            text: "You lose 21-4. The custom bag guy apologizes sincerely afterward and buys you a beer with your own money, which he seems to consider a kindness, and which somehow is one.",
            effect: { cash: -20, vibe: 10, sanity: -4 },
          },
          {
            weight: 1,
            text: "You win. You win decisively. Bucket hat guys are stunned. You are stunned. You have never played cornhole before in your life and you say so, which is the wrong thing to say, and you leave quickly with the money.",
            effect: { cash: 20, vibe: 25, sanity: 8 },
          },
        ],
      },
      {
        label: "Watch instead",
        hint: "free entertainment",
        outcomes: [
          {
            text: "You watch them destroy four separate strangers in a row. It's genuinely great. The bucket hats never come off.",
            effect: { vibe: 8, sanity: 5, energy: 5 },
          },
        ],
      },
    ],
  },
];
