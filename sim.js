// Core rules for Range to Course: club picks, shot outcomes, and round analysis.
// Kept separate from the screens so the logic can be tested on its own.

const DEFAULT_BAG = [
  { club: "Driver", yards: 220 },
  { club: "3-wood", yards: 200 },
  { club: "Hybrid", yards: 185 },
  { club: "5-iron", yards: 170 },
  { club: "6-iron", yards: 160 },
  { club: "7-iron", yards: 150 },
  { club: "8-iron", yards: 140 },
  { club: "9-iron", yards: 130 },
  { club: "PW", yards: 115 },
  { club: "GW", yards: 100 },
  { club: "SW", yards: 80 }
];

const LIE_INFO = {
  tee:     { mult: 1.0,  label: "on the tee" },
  fairway: { mult: 1.0,  label: "in the fairway" },
  rough:   { mult: 0.9,  label: "in the rough" },
  bunker:  { mult: 0.75, label: "in a fairway bunker" },
  trees:   { mult: 0.5,  label: "behind the trees" }
};

const HAZARD_NAMES = { water: "water", ob: "out-of-bounds", trees: "trees", bunker: "bunker" };
const SHORT_GAME_YARDS = 40;

function hazardText(type) { return HAZARD_NAMES[type] || type; }

// Which way a miss curves for this golfer: left is a hook for righties, a slice for lefties.
function shapeOf(dir, hand) {
  if (dir === "straight") return "straight";
  const rightHanded = hand !== "left";
  if (dir === "left") return rightHanded ? "hook" : "slice";
  return rightHanded ? "slice" : "hook";
}

function sortedBag(bag) { return [...bag].sort((a, b) => b.yards - a.yards); }

// ---------- Hole layout helpers ----------
// A hole can describe its hazards two ways:
//  - simple: tee: { left, right } and green: { left, right, short, long }
//  - detailed: features: [{ type, side, from, to, count, behind }]
//      type: water | ob | trees | bunker | road
//      side: left | right (beside the fairway), inLeft | inRight (inside the fairway's edge),
//            cross (all the way across the hole), tee (around the tee box), diagonal (roads)
//      from/to: where it starts and ends, as a share of the hole (0 = tee, 1 = green)
//      behind: sits behind other trouble on that side (e.g. water behind trees)
// Green trouble can be one type or a list, nearest first: left: ["bunker", "trees"].

function featuresOf(hole) {
  if (hole.features) return hole.features;
  const f = [];
  ["left", "right"].forEach(side => { if (hole.tee && hole.tee[side]) f.push({ type: hole.tee[side], side, from: 0.2, to: 0.9 }); });
  return f;
}
function greenList(hole, zone) {
  const v = hole.green && hole.green[zone];
  return !v ? [] : Array.isArray(v) ? v : [v];
}
function greenFirst(hole, zone) { return greenList(hole, zone)[0] || null; }

const SEVERITY = { ob: 4, water: 3, trees: 2, bunker: 1 };

// The trouble a shot finds when it misses to one side and lands at share p of the hole.
function sideTroubleAt(hole, dir, p) {
  const inside = dir === "left" ? "inLeft" : "inRight";
  const hits = featuresOf(hole).filter(f => f.type !== "road" && (f.side === dir || f.side === inside) && p >= f.from - 0.03 && p <= f.to + 0.03);
  if (!hits.length) return null;
  // Trouble inside the fairway's edge is reached first, then the front row, then anything behind it.
  const rank = f => (f.side === inside ? 0 : f.behind ? 2 : 1);
  hits.sort((x, y) => rank(x) - rank(y) || SEVERITY[y.type] - SEVERITY[x.type]);
  return hits[0];
}
function crossAt(hole, p) {
  return featuresOf(hole).find(f => f.side === "cross" && p >= f.from && p <= f.to) || null;
}
// Trouble that crosses the hole between two points (for aiming advice).
function crossBetween(hole, p1, p2) {
  return featuresOf(hole).find(f => f.side === "cross" && f.type !== "road" && f.from > p1 && f.from < p2 + 0.02) || null;
}

// Suggests a club and an aiming tip for the next full shot.
function recommendShot(hole, remaining, lie, isTeeShot, bag) {
  const clubs = sortedBag(bag);
  const mult = LIE_INFO[lie].mult;
  const goingForGreen = clubs[0].yards * mult >= remaining - 15 || hole.par === 3 && isTeeShot;
  const traveled = hole.yards - remaining;
  let club;

  if (lie === "trees") {
    club = clubs.find(c => /7-iron/i.test(c.club)) || clubs[Math.floor(clubs.length / 2)];
    return { club: club.club, goingForGreen: false, target: "Punch out: a low, half swing back to the fairway. Take your medicine." };
  }

  if (goingForGreen) {
    const reach = clubs.filter(c => c.yards * mult >= remaining - 5);
    club = reach.length ? reach[reach.length - 1] : clubs[0];
  } else {
    const both = featuresOf(hole).some(f => f.side === "left" && f.type !== "trees" && f.type !== "road") &&
                 featuresOf(hole).some(f => f.side === "right" && f.type !== "trees" && f.type !== "road");
    club = isTeeShot ? (both && clubs.length > 1 ? clubs[1] : clubs[0]) : (clubs.length > 1 ? clubs[1] : clubs[0]);
  }

  // A hazard crossing the fairway ahead: carry it, or lay up short of it.
  const notes = [];
  const landP = (traveled + club.yards * mult) / hole.yards;
  const cross = crossBetween(hole, traveled / hole.yards, landP);
  if (cross) {
    const toFront = Math.round(cross.from * hole.yards - traveled);
    const toCarry = Math.round(cross.to * hole.yards - traveled);
    const name = cross.type === "water" ? "Water" : "A hazard";
    // Shortest club that still carries it with a little to spare, or else lay up short of it.
    const carriers = clubs.filter(c => c.yards * mult * 0.9 >= toCarry);
    if (carriers.length) {
      if (club.yards * mult * 0.9 < toCarry) club = carriers[carriers.length - 1];
      notes.push(`${name} crosses ${toFront} yards ahead. You need about ${toCarry} yards to carry it.`);
    } else {
      const lay = clubs.filter(c => c.yards * mult <= toFront - 10);
      if (lay.length) { club = lay[0]; notes.push(`Lay up: ${name.toLowerCase()} crosses ${toFront} yards ahead, too far to carry safely.`); }
    }
  }

  let target;
  if (goingForGreen) {
    const trouble = ["left", "right", "short", "long"].filter(z => greenFirst(hole, z)).map(z => `${hazardText(greenFirst(hole, z))} ${z}`);
    target = trouble.length ? `Middle of the green. Trouble: ${trouble.join(", ")}.` : "Middle of the green. No big trouble, so make a confident swing.";
  } else {
    const p = Math.min(0.95, (traveled + club.yards * mult) / hole.yards);
    const l = sideTroubleAt(hole, "left", p), r = sideTroubleAt(hole, "right", p);
    if (l && r) target = `Narrow landing area: ${hazardText(l.type)} left and ${hazardText(r.type)} right. Pick a small target.`;
    else if (l) target = `Favor the right side: ${hazardText(l.type)} on the left where you'll land.`;
    else if (r) target = `Favor the left side: ${hazardText(r.type)} on the right where you'll land.`;
    else target = "Aim at the center of the fairway.";
    if (hole.bend && p >= hole.bend.at - 0.1) target += ` The hole bends ${hole.bend.dir} here.`;
  }
  return { club: club.club, goingForGreen, target: [target, ...notes].join(" ") };
}

// Works out where a full shot ends up.
// input: { club, dir: left|straight|right, dist: short|on|long, contact }
// returns: { remaining, lie, penalty, onGreen, shortGame, greenBunker, message, hazardHit, fairway }
function playShot(hole, remaining, lie, input, bag) {
  const clubYards = (bag.find(c => c.club === input.club) || { yards: 150 }).yards;
  const lieMult = LIE_INFO[lie].mult;
  const distMult = input.dist === "short" ? 0.8 : input.dist === "long" ? 1.1 : 1.0;
  let carry = clubYards * lieMult * distMult;
  // A short shot that was also hit fat or thin barely gets going (a chunk or a topped shot).
  if (input.dist === "short" && input.contact === "fat") carry *= 0.4;
  if (input.dist === "short" && input.contact === "thin") carry *= 0.55;
  if (lie === "trees") carry = Math.min(carry, 100);
  const goingForGreen = lie !== "trees" && clubYards * lieMult >= remaining - 15;
  const out = { penalty: 0, onGreen: false, shortGame: false, greenBunker: false, hazardHit: null, fairway: false };
  const traveled = hole.yards - remaining;
  const landP = Math.min(1, (traveled + carry) / hole.yards);

  // Came up short in trouble that crosses the hole?
  const cross = !(goingForGreen && input.dir === "straight" && input.dist === "on") ? crossAt(hole, landP) : null;
  if (cross && cross.type === "road") {
    const left = Math.max(Math.round(remaining - carry), 10);
    return { ...out, remaining: left, lie: "fairway", shortGame: left <= SHORT_GAME_YARDS, message: `On the cart road: free relief, no penalty. ${left} yards to go.` };
  }
  if (cross && (cross.type === "water" || cross.type === "ob")) {
    // Drop on the near side of the hazard and play over it again.
    const left = Math.round(hole.yards * (1 - cross.from)) + 5;
    return { ...out, remaining: Math.min(left, hole.yards), lie: "rough", penalty: 1, hazardHit: cross.type, message: `Came up short in the ${hazardText(cross.type)} that crosses the hole. +1 penalty stroke. Drop and hit over it from ${left} yards.` };
  }

  if (goingForGreen) {
    if (input.dir === "straight" && input.dist === "on") {
      return { ...out, remaining: 0, lie: "green", onGreen: true, message: "On the green! Nice shot." };
    }
    const zone = input.dir !== "straight" ? input.dir : input.dist === "short" ? "short" : "long";
    const hazard = greenFirst(hole, zone);
    let left = Math.round(Math.abs(remaining - carry));
    if (hazard === "water") {
      return { ...out, remaining: 25, lie: "rough", penalty: 1, shortGame: true, hazardHit: "water", message: `Splash: water ${zone} of the green. +1 penalty stroke. Drop and chip from about 25 yards.` };
    }
    if (hazard === "ob") {
      return { ...out, remaining, lie, penalty: 1, hazardHit: "ob", message: `Out-of-bounds ${zone}. +1 penalty stroke, and you hit again from the same spot.` };
    }
    if (hazard === "bunker") {
      return { ...out, remaining: 15, lie: "rough", shortGame: true, greenBunker: true, hazardHit: "bunker", message: `In the greenside bunker ${zone}. Next: a sand shot.` };
    }
    if (hazard === "trees") {
      return { ...out, remaining: Math.max(left, 25), lie: "rough", shortGame: true, hazardHit: "trees", message: `Missed ${zone} into the trees. Chip out from about ${Math.max(left, 25)} yards.` };
    }
    left = Math.max(left, 10);
    if (left <= SHORT_GAME_YARDS) {
      return { ...out, remaining: left, lie: "rough", shortGame: true, message: `Just missed the green ${zone}. Chip from about ${left} yards.` };
    }
    return { ...out, remaining: left, lie: "rough", message: `Missed ${zone}. ${left} yards left from the rough.` };
  }

  // Not going for the green: tee shot or lay-up.
  let left = Math.max(Math.round(remaining - carry), 10);
  if (input.dir === "straight") {
    const shortGame = left <= SHORT_GAME_YARDS;
    return { ...out, remaining: left, lie: "fairway", shortGame, fairway: true, message: `In the fairway, ${left} yards to go.` };
  }
  const found = sideTroubleAt(hole, input.dir, landP);
  const hazard = found && found.type;
  if (hazard === "water") {
    left = Math.max(left, 20);
    return { ...out, remaining: left, lie: "rough", penalty: 1, shortGame: left <= SHORT_GAME_YARDS, hazardHit: "water", message: `Splash: water ${input.dir}. +1 penalty stroke. Drop with ${left} yards to go.` };
  }
  if (hazard === "ob") {
    return { ...out, remaining, lie, penalty: 1, hazardHit: "ob", message: `Out-of-bounds ${input.dir}. +1 penalty stroke. Hit again from the same spot.` };
  }
  if (hazard === "trees") {
    return { ...out, remaining: left, lie: "trees", shortGame: left <= SHORT_GAME_YARDS, hazardHit: "trees", message: `In the trees ${input.dir}, ${left} yards to go. You'll need to punch out.` };
  }
  if (hazard === "bunker") {
    return { ...out, remaining: left, lie: "bunker", shortGame: left <= SHORT_GAME_YARDS, hazardHit: "bunker", message: `Fairway bunker ${input.dir}, ${left} yards to go.` };
  }
  return { ...out, remaining: left, lie: "rough", shortGame: left <= SHORT_GAME_YARDS, message: `Missed ${input.dir} into the rough, ${left} yards to go.` };
}

// Whether a shot had trouble in play (used to compare pressure vs. no-pressure shots).
function pressureFor(hole, goingForGreen) {
  if (goingForGreen) return ["left", "right", "short", "long"].some(z => greenList(hole, z).some(v => v === "water" || v === "ob"));
  return featuresOf(hole).some(f => f.type === "water" || f.type === "ob");
}

// ---------- Analysis and coaching ----------

const COACH_TIPS = {
  "slice-toe": {
    title: "Slices off the toe",
    cause: "Usually an out-to-in swing path with an open clubface: the club cuts across the ball from outside.",
    drill: "Headcover gate: set a headcover just outside and behind the ball. Swing without hitting it, so the club has to approach from the inside."
  },
  "slice-heel": {
    title: "Slices off the heel",
    cause: "Often standing up through impact (early extension) or crowding the ball, which pushes the club outward.",
    drill: "Hips-to-chair: set up with your backside just touching a chair or bag. Keep it touching through impact. Also check you're not standing too close."
  },
  "slice-center": {
    title: "Slices from solid contact",
    cause: "The strike is fine; the clubface is open at impact. A weak grip is the most common reason.",
    drill: "Strengthen your grip a little (see 2–3 knuckles on your lead hand), then hit half swings feeling the toe of the club point up at the finish."
  },
  "hook-toe": {
    title: "Hooks off the toe",
    cause: "Often an inside-out path with the hands flipping closed, or standing too far from the ball.",
    drill: "Alignment-stick check: put a stick on your toe line and make sure your feet and shoulders aren't aimed right. Then hold your finish facing the target."
  },
  "hook-heel": {
    title: "Hooks off the heel",
    cause: "Usually overactive hands closing the face, often with the arms getting stuck behind the body.",
    drill: "Hold-off finish: make three-quarter swings and hold the finish with the clubface pointing at the sky, not the ground."
  },
  "hook-center": {
    title: "Hooks from solid contact",
    cause: "Good strike, but the clubface is closed at impact. A strong grip is the most common reason.",
    drill: "Weaken your grip slightly (1–2 knuckles visible), then hit 10 balls feeling your chest keep turning through impact."
  },
  "fat": {
    title: "Fat shots (ground before ball)",
    cause: "The low point of the swing is behind the ball, usually from weight staying on the back foot.",
    drill: "Towel drill: lay a towel 2–3 inches behind the ball. Hit the ball without touching the towel. Start with 60% of your weight on the front foot."
  },
  "thin": {
    title: "Thin shots (top of the ball)",
    cause: "Usually lifting up or trying to help the ball into the air.",
    drill: "Stay-in-posture drill: keep your chest over the ball until after impact, and feel your hands ahead of the clubhead when you hit it."
  },
  "short": {
    title: "Coming up short",
    cause: "Range distances often feel longer than course distances. Your real carry may be shorter than you think.",
    drill: "Take one more club than you think on the course. At the range, hit 5 balls with each iron to a flag and note the real carry in My bag."
  },
  "pressure": {
    title: "Pressure shots",
    cause: "You hit fewer straight shots when water or out-of-bounds is in play. Tension changes the swing.",
    drill: "Use the same pre-shot routine on every shot: pick a small target, one practice swing, one deep breath, then go. Practice it here so it holds up on the course."
  },
  "solid": {
    title: "Solid ball-striking",
    cause: "No single miss pattern stands out. Your misses are spread out, which is normal.",
    drill: "Keep playing simulated rounds. Focus on committing to one target per shot and tracking how many fairways you hit."
  }
};

function analyzeShots(shots, hand) {
  const full = shots.filter(s => s.type === "full");
  const n = full.length;
  const stats = {
    total: n, straight: 0, hook: 0, slice: 0, short: 0,
    contact: { toe: 0, center: 0, heel: 0, fat: 0, thin: 0 },
    byClub: {}, combos: {},
    pressure: { shots: 0, straight: 0 }, calm: { shots: 0, straight: 0 }
  };
  full.forEach(s => {
    const shape = shapeOf(s.dir, hand);
    stats[shape]++;
    if (s.dist === "short") stats.short++;
    if (stats.contact[s.contact] !== undefined) stats.contact[s.contact]++;
    const c = stats.byClub[s.club] || (stats.byClub[s.club] = { total: 0, straight: 0, hook: 0, slice: 0 });
    c.total++; c[shape]++;
    if (shape !== "straight") {
      const key = `${shape}-${["toe", "heel"].includes(s.contact) ? s.contact : "center"}`;
      stats.combos[key] = (stats.combos[key] || 0) + 1;
    }
    const bucket = s.pressure ? stats.pressure : stats.calm;
    bucket.shots++;
    if (shape === "straight") bucket.straight++;
  });
  return stats;
}

function coachingFor(stats) {
  const tips = [];
  if (!stats.total) return tips;
  const combos = Object.entries(stats.combos).sort((a, b) => b[1] - a[1]);
  if (combos.length && combos[0][1] >= 2 && combos[0][1] / stats.total >= 0.2) {
    tips.push({ ...COACH_TIPS[combos[0][0]], evidence: `${combos[0][1]} of your ${stats.total} full shots` });
  }
  const fat = stats.contact.fat, thin = stats.contact.thin;
  if (fat >= 2 && fat >= thin && fat / stats.total >= 0.15) tips.push({ ...COACH_TIPS.fat, evidence: `${fat} fat shots` });
  else if (thin >= 2 && thin / stats.total >= 0.15) tips.push({ ...COACH_TIPS.thin, evidence: `${thin} thin shots` });
  if (stats.short >= 3 && stats.short / stats.total >= 0.3) tips.push({ ...COACH_TIPS.short, evidence: `${stats.short} of ${stats.total} shots came up short` });
  const p = stats.pressure, c = stats.calm;
  if (p.shots >= 3 && c.shots >= 3) {
    const pRate = p.straight / p.shots, cRate = c.straight / c.shots;
    if (cRate - pRate >= 0.15) {
      tips.push({ ...COACH_TIPS.pressure, evidence: `${Math.round(pRate * 100)}% straight with trouble in play vs ${Math.round(cRate * 100)}% without` });
    }
  }
  if (!tips.length) tips.push({ ...COACH_TIPS.solid, evidence: `${stats.straight} of ${stats.total} full shots straight` });
  return tips.slice(0, 3);
}

if (typeof module !== "undefined") {
  module.exports = { DEFAULT_BAG, LIE_INFO, recommendShot, playShot, pressureFor, shapeOf, analyzeShots, coachingFor, SHORT_GAME_YARDS, featuresOf, greenList, sideTroubleAt, crossAt };
}
