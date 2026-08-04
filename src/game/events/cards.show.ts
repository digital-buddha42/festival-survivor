import type { EventCard } from "./types";

export const SHOW_CARDS: EventCard[] = [
  {
    id: "show.opener",
    phases: ["setOne"],
    flavor: "clutch",
    weight: 3,
    emoji: "🎸",
    title: "They Opened With It",
    body: "Four notes in and the entire field makes a sound you can feel in your sternum. They never open with this. They have not opened with this since 2011. The guy next to you is openly weeping.",
    choices: [
      {
        label: "Lose your entire mind",
        hint: "burn energy, gain everything",
        outcomes: [
          {
            text: "You scream until your voice gives out in the first ninety seconds of a five-hour night. Tactically catastrophic. You would do it again immediately.",
            effect: { vibe: 32, energy: -15, hydration: -12, sanity: 12 },
          },
        ],
      },
      {
        label: "Stand still and take it in",
        hint: "conserve",
        outcomes: [
          {
            text: "You don't move. You just listen. Around you the field is chaos and you are a still point in it, absolutely locked in, saving everything for later.",
            effect: { vibe: 20, sanity: 15, energy: 3 },
          },
        ],
      },
    ],
  },
  {
    id: "show.rail",
    phases: ["setOne", "setTwo"],
    flavor: "trap",
    weight: 3,
    emoji: "🤘",
    title: "There's A Gap At The Rail",
    body: "Somehow, impossibly, there is space up front. It's forty feet of dense human wall between you and it. You can see the gap. The gap can see you.",
    choices: [
      {
        label: "Go for it",
        hint: "expensive",
        outcomes: [
          {
            weight: 2,
            text: "You make it. You are at the rail. You can see the setlist taped to the stage. The next two hours are the best two hours you will have this year and you are absolutely going to pay for it later.",
            effect: { vibe: 30, energy: -22, hydration: -15, sanity: -8 },
          },
          {
            weight: 2,
            text: "You get thirty feet in and the wall closes. You are now deep in a crowd, not at the rail, with a worse view than you started with and no way back. This is the worst possible outcome and it was always the most likely one.",
            effect: { vibe: -10, energy: -20, sanity: -15, hydration: -10 },
          },
        ],
      },
      {
        label: "Stay where you are",
        hint: "you have space and a sightline",
        outcomes: [
          {
            text: "You have room to dance, a clear view, and you are eleven feet from an exit lane. You have, without meaning to, found the single best spot in the venue.",
            effect: { vibe: 10, sanity: 12, energy: 5 },
          },
        ],
      },
    ],
  },
  {
    id: "show.kyle.again",
    phases: ["setOne", "setTwo"],
    flavor: "bit",
    weight: 3,
    emoji: "🧟",
    title: "Kyle Found You Again",
    body: "In a field of eleven thousand people, Kyle has located you. He is delighted. He wants to know if you saw the thing that just happened, which you did, because you were both standing right there.",
    choices: [
      {
        label: "\"Yeah man, that was crazy\"",
        hint: "the path of least resistance",
        outcomes: [
          {
            text: "This is the correct answer and it buys you fourteen minutes of Kyle standing companionably next to you, saying nothing, having a great time. It is, unexpectedly, nice.",
            effect: { sanity: -5, vibe: 8 },
          },
        ],
      },
      {
        label: "Relocate immediately",
        hint: "costs your spot",
        outcomes: [
          {
            text: "You give up a genuinely good position to escape a man who has done nothing wrong. Your new spot is worse in every measurable way. You feel bad about it during the entire next song.",
            effect: { vibe: -12, sanity: 6, energy: -8 },
          },
        ],
      },
      {
        label: "Ask Kyle for water",
        hint: "🎲 he might have some",
        outcomes: [
          {
            weight: 2,
            text: "Kyle produces a full, cold, sealed bottle of water from inside his coat and hands it over without a word, then goes back to watching the show. Kyle is a complicated figure.",
            effect: { hydration: 30, sanity: 8, vibe: 5 },
          },
          {
            weight: 1,
            text: "Kyle says \"I was just about to ask you the same thing\" and laughs for significantly too long.",
            effect: { sanity: -10 },
          },
        ],
      },
    ],
  },
  {
    id: "show.typeii",
    phases: ["setTwo"],
    flavor: "clutch",
    weight: 3,
    emoji: "🌀",
    title: "It's Going Type II",
    body: "The song ended four minutes ago and they haven't stopped playing. Nobody knows what this is. The band doesn't know what this is. The entire field has gone quiet in a way that eleven thousand people should not be able to go quiet.",
    choices: [
      {
        label: "Close your eyes",
        hint: "full commitment",
        outcomes: [
          {
            text: "Eighteen minutes. You lose eighteen minutes. When you open your eyes the sky is a different color and you are a slightly different person and you are absolutely certain that everyone here just experienced the same thing.",
            effect: { vibe: 40, sanity: 20, energy: -12, hydration: -12 },
          },
        ],
      },
      {
        label: "Go get water while it's calm",
        hint: "correct and heartbreaking",
        outcomes: [
          {
            text: "You leave during the best eighteen minutes of the year to stand at a water station. You are hydrated. You are furious with yourself. You will hear about this jam for a decade.",
            effect: { hydration: 40, energy: 8, vibe: -18, sanity: -5 },
          },
        ],
      },
      {
        label: "Film it on your phone",
        hint: "for nobody",
        outcomes: [
          {
            text: "You get nine minutes of footage that is 90% audio distortion and 10% the back of a tall man's head. You will never watch it. You watched the whole jam through a four-inch screen.",
            effect: { vibe: 5, sanity: -15 },
          },
        ],
      },
    ],
  },
  {
    id: "show.dehydration",
    phases: ["setOne", "setTwo"],
    flavor: "clutch",
    weight: 3,
    emoji: "🥵",
    title: "Something Is Wrong",
    body: "The lights got very bright and then very far away. Your hands are tingling. You are extremely warm in a way that has stopped being about the weather.",
    choices: [
      {
        label: "Sit down. Right now. On the ground.",
        hint: "yes",
        outcomes: [
          {
            text: "You sit down in the middle of a crowd, which is embarrassing for four seconds and then is not, because three separate strangers immediately crouch down to check on you and one of them gives you an entire bottle of water and a salt packet.",
            effect: { hydration: 35, energy: 15, sanity: 10, vibe: -8 },
          },
        ],
      },
      {
        label: "Push through it",
        hint: "🎲 no",
        outcomes: [
          {
            weight: 1,
            text: "It passes. You get away with it. You get away with it this one time.",
            effect: { hydration: -10, vibe: 8, sanity: -8 },
          },
          {
            weight: 3,
            text: "It does not pass. It gets significantly worse and you spend the next twenty minutes sitting against a fence with a medic asking you what year it is, which you get wrong on the first try.",
            effect: { hydration: -25, energy: -25, vibe: -20, sanity: -15 },
          },
        ],
      },
    ],
  },
  {
    id: "show.beer.price",
    phases: ["setOne", "setTwo"],
    flavor: "bit",
    weight: 2,
    emoji: "🍺",
    title: "Venue Beer",
    body: "Eighteen dollars. Sixteen ounces. The person in front of you says \"are you serious\" out loud and then buys two.",
    choices: [
      {
        label: "Buy one — $18",
        hint: "you're on vacation",
        requires: { minCash: 18 },
        outcomes: [
          {
            text: "It's cold, it's fine, it costs more than the burrito that saved your life earlier. You drink it in eleven minutes and think about the money exactly twice.",
            effect: { cash: -18, vibe: 14, hydration: -10 },
          },
        ],
      },
      {
        label: "Free water instead",
        hint: "the station is right there",
        outcomes: [
          {
            text: "The water station is eleven feet from the beer line and has no line at all, which is one of the great structural jokes of live music.",
            effect: { hydration: 32, sanity: 5 },
          },
        ],
      },
    ],
  },
  {
    id: "show.tall.guy",
    phases: ["setOne", "setTwo"],
    flavor: "bit",
    weight: 2,
    emoji: "🦒",
    title: "A Very Tall Man Has Arrived",
    body: "He is six foot seven. He has arrived during the third song. He has positioned himself directly in front of you and is now doing a dance that requires a radius.",
    choices: [
      {
        label: "Move around him",
        hint: "cheap, easy",
        outcomes: [
          {
            text: "You shuffle nine feet to the left. Problem completely solved. You spend the next four minutes annoyed anyway, out of principle.",
            effect: { sanity: -4, energy: -3 },
          },
        ],
      },
      {
        label: "Stand your ground",
        hint: "for the honor of short people",
        outcomes: [
          {
            text: "You stay. You see nothing. You hear a great show and you watch a man's shoulder blades for ninety minutes and you consider this a victory, which it is not.",
            effect: { vibe: -12, sanity: -10 },
          },
        ],
      },
      {
        label: "Compliment the dance",
        hint: "🎲 chaos option",
        outcomes: [
          {
            weight: 3,
            text: "He is thrilled. He immediately moves aside so you can see, apologizes for not noticing, and becomes your friend for the remainder of the show. He buys you a water at set break.",
            effect: { vibe: 15, sanity: 12, hydration: 15 },
          },
          {
            weight: 1,
            text: "He takes it as encouragement. The radius doubles.",
            effect: { sanity: -12, vibe: -8, energy: -5 },
          },
        ],
      },
    ],
  },
  {
    id: "show.mystery.hand",
    phases: ["setOne", "setTwo"],
    flavor: "gamble",
    weight: 2,
    emoji: "🤲",
    title: "Someone Hands You Something",
    body: "A hand comes out of the dark, presses something into your palm, and withdraws. The crowd closes. You cannot see who it was. You are holding a small object and roughly three seconds of social pressure.",
    choices: [
      {
        label: "Take it",
        hint: "🎲 genuinely unknown",
        outcomes: [
          {
            weight: 2,
            text: "It's a glow stick. A single glow stick. You have been holding this glow stick in a state of high alert for forty seconds like it was a live grenade.",
            effect: { vibe: 10, sanity: -5 },
          },
          {
            weight: 2,
            text: "It's a folded twenty dollar bill and a note that says GET WATER. Someone out there is looking after you and you will never find out who.",
            effect: { cash: 20, sanity: 15, vibe: 12 },
          },
          {
            weight: 1,
            text: "It is unmarked, it is not a glow stick, and it is now your problem in a venue full of security.",
            effect: { addItem: "powder", sanity: -12, vibe: 8 },
          },
        ],
      },
      {
        label: "Drop it",
        hint: "immediate, boring, safe",
        outcomes: [
          {
            text: "You let it fall into the grass. Whatever it was, it isn't anymore. You feel a small, ungenerous relief.",
            effect: { sanity: 5, vibe: -5 },
          },
        ],
      },
    ],
  },
  {
    id: "show.unraveling",
    phases: ["setOne", "setTwo"],
    flavor: "clutch",
    weight: 4,
    emoji: "🌪️",
    title: "You've Lost The Thread",
    body: "The crowd noise has stopped being a crowd and started being a texture. Somebody's backpack keeps touching you. You've been thinking about the same eleven seconds of the drive here for what feels like a very long time.",
    requires: { sanityBelow: 40 },
    choices: [
      {
        label: "Get to the edge of the crowd",
        hint: "space is the treatment",
        outcomes: [
          {
            text: "Ninety seconds of walking and suddenly there is air on all four sides of you and the sound is coming from over there instead of inside your head. You had forgotten that was an option.",
            effect: { sanity: 28, vibe: -6, energy: -8 },
          },
        ],
      },
      {
        label: "Put in the earplugs",
        hint: "requires earplugs",
        requires: { hasItem: "earplugs" },
        outcomes: [
          {
            text: "The volume drops eleven decibels and the world reassembles itself into something with edges. You should have done this four hours ago. Everyone should always do this four hours ago.",
            effect: { sanity: 30, dropItem: "earplugs", vibe: 5 },
          },
        ],
      },
      {
        label: "Ride it out",
        hint: "🎲 it might pass",
        outcomes: [
          {
            weight: 1,
            text: "It breaks. Whatever it was, it lifts, and the next song is the best one of the night and you are entirely present for it.",
            effect: { sanity: 15, vibe: 20 },
          },
          {
            weight: 2,
            text: "It does not break. It compounds. You are now aware of your own blinking and there is a very long time left in this show.",
            effect: { sanity: -20, vibe: -12 },
          },
        ],
      },
    ],
  },
  {
    id: "show.glowstick.war",
    phases: ["setTwo"],
    flavor: "bit",
    weight: 2,
    emoji: "💚",
    title: "Glow Stick War",
    body: "Someone in the back throws the first one. Within nine seconds the air above eleven thousand people is full of arcing green light and the band notices and leans into it.",
    choices: [
      {
        label: "Throw everything you've got",
        hint: "participate",
        outcomes: [
          {
            text: "You throw a glow stick roughly two hundred feet into a sea of people and it is the single most athletic thing you have done in six years. The band is visibly laughing. This is what you came for.",
            effect: { vibe: 28, energy: -8, sanity: 12 },
          },
        ],
      },
      {
        label: "Take cover",
        hint: "they're hitting people",
        outcomes: [
          {
            text: "You crouch. A glow stick hits you in the ear anyway. It doesn't hurt, exactly. It's just deeply undignified and there is nobody to blame.",
            effect: { vibe: 5, sanity: -6 },
          },
        ],
      },
    ],
  },
  {
    id: "show.locked.in",
    phases: ["setTwo"],
    flavor: "clutch",
    weight: 2,
    emoji: "🔒",
    title: "Fully Locked In",
    body: "Everything has clicked. The sound is perfect, your spot is perfect, you are exactly the right amount of everything. You are having the show. You know it while it is happening, which almost never happens.",
    requires: { vibeAbove: 70 },
    choices: [
      {
        label: "Do absolutely nothing to disturb it",
        hint: "don't move",
        outcomes: [
          {
            text: "You do not move. You do not check your phone. You do not go get a beer. You stay exactly where you are and let it happen and it keeps happening for another forty minutes.",
            effect: { vibe: 25, sanity: 25, energy: -6 },
          },
        ],
      },
      {
        label: "Go find your crew to share it",
        hint: "🎲 you'll lose the spot",
        outcomes: [
          {
            weight: 2,
            text: "You find them in four minutes and the four of you have the moment together, which turns out to be better than having it alone, by a lot.",
            effect: { vibe: 20, sanity: 20, energy: -10 },
          },
          {
            weight: 2,
            text: "You do not find them. You lose your spot, you miss two songs, and when you come back the thing has passed. It doesn't come back. It never comes back.",
            effect: { vibe: -25, sanity: -12, energy: -12 },
          },
        ],
      },
    ],
  },
  {
    id: "show.bathroom.calculus",
    phases: ["setOne", "setTwo"],
    flavor: "trap",
    weight: 2,
    emoji: "🚽",
    title: "Bathroom Calculus",
    body: "You need to go. Not urgently. Yet. They just started a song that could go eleven minutes or could go four. The porta banks are a two hundred yard round trip. This is a math problem and you are not going to do the math.",
    choices: [
      {
        label: "Go now, during the song",
        hint: "miss music, solve problem",
        outcomes: [
          {
            text: "You miss a song. It was a fine song. You come back light, comfortable, and no longer running a background process, and the difference in your quality of life is enormous.",
            effect: { sanity: 20, vibe: -8, energy: -6 },
          },
        ],
      },
      {
        label: "Hold it until set break",
        hint: "🎲 how long is this song",
        outcomes: [
          {
            weight: 1,
            text: "The song ends in four minutes and set break is announced. You have won. You have won so completely that you tell people about it later.",
            effect: { sanity: 10, vibe: 10 },
          },
          {
            weight: 3,
            text: "It goes twenty-two minutes. Twenty-two. You do not hear a single note of the back half. You are somewhere else entirely, doing arithmetic, in a field.",
            effect: { sanity: -25, vibe: -15 },
          },
        ],
      },
    ],
  },
];
