// Getting to a far venue is part of the night. Pure data: the travel screen plays it,
// App.tsx applies the result to your starting stats.

export interface JourneyFx { cash?: number; energy?: number; hydration?: number; vibe?: number; bladder?: number; }
export interface TripOpt {
  label: string;
  hint?: string;
  /** What you read after choosing it. */
  text: string;
  fx?: JourneyFx;
  /** Chance (0-1) that it goes wrong instead: `lose` replaces text and fx. */
  risk?: number;
  lose?: { text: string; fx: JourneyFx };
}
export interface TripEvent { id: string; emoji: string; title: string; text: string; opts: TripOpt[]; }
export interface TripMode { id: string; emoji: string; name: string; blurb: string; cost: number; /** Event ids in order. */ events: string[]; /** How many of those to play (all if omitted). Hotel and the like always stay. */ pick?: number; baseFx?: JourneyFx; }

// Venue key -> how you get there. Venues not listed are local: no trip.
export const TRAVEL: Record<string, { from: string; modes: string[] }> = {
  smallFest: { from: "a long drive from home", modes: ["road", "fly", "hitch"] },
  bonnaroo: { from: "across the country", modes: ["road", "fly", "bus"] },
  dicks: { from: "a few states over", modes: ["road", "fly", "bus"] },
  roskilde: { from: "another continent", modes: ["flyfar", "cheapfly"] },
};

export const MODES: Record<string, TripMode> = {
  road: { id: "road", emoji: "🚗", name: "ROAD TRIP", blurb: "Your own wheels. Cheap, free-spirited, long.", cost: 25, events: ["gas", "roadpee", "speedtrap", "sleepy", "hotel"], pick: 4, baseFx: { energy: -12, hydration: -8 } },
  fly: { id: "fly", emoji: "✈️", name: "FLY", blurb: "Fast but stressful. Lines, bags and a gate dash.", cost: 55, events: ["airport", "planepee", "rental", "hotel"], baseFx: { energy: -8, hydration: -12 } },
  bus: { id: "bus", emoji: "🚌", name: "BUS", blurb: "Cheap and slow. Stranger in the next seat.", cost: 15, events: ["busseat", "layover", "roadpee", "hotel"], pick: 3, baseFx: { energy: -14, hydration: -6 } },
  hitch: { id: "hitch", emoji: "👍", name: "HITCH", blurb: "Free. Anything could happen.", cost: 0, events: ["lift", "lift2", "roadpee"], baseFx: { energy: -16, hydration: -10 } },
  flyfar: { id: "flyfar", emoji: "🛫", name: "DIRECT FLIGHT", blurb: "The long haul, nonstop. Pricey.", cost: 85, events: ["airport", "planepee", "jetlag", "hotel"], baseFx: { energy: -15, hydration: -15 } },
  cheapfly: { id: "cheapfly", emoji: "🧳", name: "BARGAIN FLIGHT", blurb: "Two layovers, one sad sandwich.", cost: 45, events: ["airport", "layover", "planepee", "jetlag", "hotel"], baseFx: { energy: -22, hydration: -18 } },
};

const O = (label: string, text: string, fx: JourneyFx = {}, hint?: string, risk?: number, lose?: { text: string; fx: JourneyFx }): TripOpt => ({ label, text, fx, hint, risk, lose });

export const EVENTS: Record<string, TripEvent> = {
  gas: { id: "gas", emoji: "⛽", title: "GAS STATION", text: "The needle is hugging E and the next exit says 41 miles.", opts: [
    O("Fill it up ($12)", "A full tank and a gas-station burrito you shouldn't have eaten.", { cash: -12, energy: 3 }, "-$12"),
    O("Push your luck", "The car coughs, the car sputters, the car makes it. Barely.", { vibe: 3 }, "might strand you", 0.4, { text: "You coast to a stop on the shoulder and wait an hour for a kind stranger with a gas can.", fx: { cash: -25, energy: -15, vibe: -8 } }),
  ] },
  roadpee: { id: "roadpee", emoji: "🚻", title: "NATURE CALLS", text: "Two hours of nothing but cornfield, and you've been drinking coffee since sunrise.", opts: [
    O("Hold it", "You white-knuckle it. The next rest stop is a gift from above.", { bladder: 30, energy: -4 }, "bladder fills up"),
    O("Pull over", "Relief. A cornfield has never been so welcoming.", { bladder: -10 }, "a bit risky", 0.25, { text: "A patrol car pulls up behind you at the worst possible moment. Awkward conversation, polite fine.", fx: { cash: -25, vibe: -10 } }),
  ] },
  speedtrap: { id: "speedtrap", emoji: "🚨", title: "SPEED TRAP", text: "Flashing lights in the mirror. Your cargo is a little festival-flavored.", opts: [
    O("Pull over, be polite", "He lets you off with a warning and a lecture about hydration.", { vibe: -3, energy: -3 }),
    O("Mouth off about it", "That went worse than you pictured. The ticket stings.", { cash: -45, vibe: -8 }, "-$45"),
  ] },
  sleepy: { id: "sleepy", emoji: "😴", title: "EYES GETTING HEAVY", text: "The white lines are starting to wave at you.", opts: [
    O("Gas-station coffee ($4)", "Rocket fuel. Your teeth hurt but you're awake.", { cash: -4, energy: 10, bladder: 15 }, "-$4, bladder"),
    O("Push through", "You blast the radio and sing at the wind.", { vibe: 6, energy: -8 }, "might nod off", 0.35, { text: "You drift onto the rumble strip and wake up screaming. Pull over for a power nap.", fx: { energy: -12, vibe: -10 } }),
    O("Nap in the car", "Forty winks in a parking lot. Surprisingly restful.", { energy: 8, vibe: -2 }),
  ] },
  hotel: { id: "hotel", emoji: "🏨", title: "HOTEL CHECK-IN", text: "A tired teenager at the front desk finds your name... eventually.", opts: [
    O("Take the standard room ($25)", "Thin walls, thick pillows. A real bed does wonders.", { cash: -25, energy: 18, hydration: 5 }, "-$25"),
    O("Argue about the 'resort fee'", "Fifteen minutes later they drop it. You're exhausted anyway.", { cash: -12, energy: 8, vibe: -4 }, "-$12"),
    O("Sleep in the lobby", "Nobody notices. Mostly.", { energy: 4, vibe: -6 }, "free"),
  ] },
  airport: { id: "airport", emoji: "🛂", title: "SECURITY LINE", text: "The line wraps around the terminal. Your bag is a hippie museum.", opts: [
    O("Empty the water bottle", "You chug it at the bin. Cold hands, full stomach.", { hydration: 8, bladder: 15 }, "thirst vs bladder"),
    O("Hope they don't check", "The agent peers at your bag for a very long time...", { vibe: 3 }, "might get flagged", 0.4, { text: "Secondary screening. A glove, a swab and a lot of questions about the glow sticks. You miss the first boarding group.", fx: { vibe: -10, energy: -6 } }),
    O("Buy a $6 water inside", "Nobody has ever won this particular game.", { cash: -6, hydration: 12 }, "-$6"),
  ] },
  planepee: { id: "planepee", emoji: "🛫", title: "THE PLANE BATHROOM", text: "Seatbelt sign is off. The lavatory is the size of a phone booth.", opts: [
    O("Go now", "Cramped but quick. You wash up and wave at yourself in the tiny mirror.", { bladder: -10, energy: -2 }, "", 0.3, { text: "Turbulence hits halfway through. We don't need to discuss it. Your seat neighbor knows.", fx: { vibe: -12, bladder: -10 } }),
    O("Hold it for landing", "Three hours of crossed legs and quiet dignity.", { bladder: 35, energy: -4 }),
  ] },
  rental: { id: "rental", emoji: "🚙", title: "RENTAL CAR COUNTER", text: "The agent slides a form across the desk. 'And will you be wanting the insurance?'", opts: [
    O("Decline everything", "You sign four times and get a mid-size sedan with a mystery stain.", { vibe: 2 }, "free", 0.3, { text: "A scratch you didn't make shows up at drop-off. They don't believe you.", fx: { cash: -35, vibe: -6 } }),
    O("Take the insurance ($15)", "Peace of mind, lighter wallet.", { cash: -15, vibe: 4 }, "-$15"),
    O("Take the shuttle instead ($8)", "Shared with a snoring stranger. Cheap.", { cash: -8, energy: -4 }, "-$8"),
  ] },
  busseat: { id: "busseat", emoji: "🚌", title: "SEAT 14C", text: "A stranger drops into the seat beside you with a banjo case and a bag of dried mangoes.", opts: [
    O("Chat the whole ride", "Best travel buddy ever. Mango trade, song swap, real friendship.", { vibe: 10, energy: -6, hydration: -4 }),
    O("Headphones on", "Quiet hours. The scenery doesn't ask questions.", { energy: 4 }),
    O("Trade for a mango", "Sweet, chewy, and exactly the energy you wanted.", { energy: 6, hydration: 3 }),
  ] },
  layover: { id: "layover", emoji: "⏳", title: "THE LAYOVER", text: "Five hours in a place with one vending machine and a sleeping dog.", opts: [
    O("Nap on the floor", "Using your bag as a pillow. Your back files a complaint.", { energy: 8, vibe: -3 }),
    O("Wander the terminal", "You find a quiet corner with a charging outlet and a view.", { vibe: 4, energy: -4 }),
    O("Burger from the cart ($11)", "It tastes better than it should.", { cash: -11, energy: 6, hydration: -4 }, "-$11"),
  ] },
  lift: { id: "lift", emoji: "🚐", title: "A VAN PULLS OVER", text: "A faded bus with a sunflower painted on the side. 'Heading your way, friend.'", opts: [
    O("Hop in", "Four hours of jam-band tapes and carob snacks.", { vibe: 8, energy: -4 }, "", 0.2, { text: "The 'friend' sells you on a pyramid scheme for two hours. You escape with a sticker and a headache.", fx: { vibe: -8, energy: -8 } }),
    O("Wait for another", "A cold hour passes. Another ride finally shows up.", { energy: -8, hydration: -4 }),
  ] },
  lift2: { id: "lift2", emoji: "🛻", title: "THE SECOND LEG", text: "A pickup with a dog in the passenger seat. The driver says there's room in the bed.", opts: [
    O("Ride in the bed", "Wind in your face and the whole sky overhead. Chilly, magnificent.", { vibe: 10, energy: -6 }),
    O("Squeeze up front", "The dog sits on your lap. Zero complaints.", { vibe: 6, energy: -2 }),
  ] },
  jetlag: { id: "jetlag", emoji: "🕑", title: "JET LAG", text: "It's 3 AM your time and bright as noon out the window.", opts: [
    O("Power through with coffee ($5)", "Sharp for a few hours. The crash will be spectacular.", { cash: -5, energy: 8, bladder: 12 }, "-$5"),
    O("Go for a walk", "Fresh air helps. The streets are strange and lovely.", { energy: 2, vibe: 6 }),
    O("Nap in the hostel", "Three hours of sleep. Better than none.", { energy: 12, vibe: -2 }),
  ] },
};

/** Events you'll play on this trip: the mode's list, trimmed to `pick` (keeps the order, always keeps the hotel). */
export function buildTrip(modeId: string, rng: () => number = Math.random): TripEvent[] {
  const m = MODES[modeId];
  let ids = m.events.slice();
  if (m.pick && ids.length > m.pick) {
    const keep = ids.indexOf("hotel");
    const pool = ids.filter((_, i) => i !== keep);
    while (pool.length > m.pick - (keep >= 0 ? 1 : 0)) pool.splice(Math.floor(rng() * pool.length), 1);
    ids = ids.filter(id => pool.indexOf(id) >= 0 || id === "hotel");
  }
  return ids.map(id => EVENTS[id]);
}

export function addFx(a: JourneyFx, b?: JourneyFx): JourneyFx {
  const r: JourneyFx = { ...a };
  if (!b) return r;
  (["cash", "energy", "hydration", "vibe", "bladder"] as const).forEach(k => { if (b[k]) r[k] = (r[k] || 0) + (b[k] as number); });
  return r;
}
