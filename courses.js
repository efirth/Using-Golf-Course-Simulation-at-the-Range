// Course data for Range to Course.
// Hazard types: "water", "ob" (out of bounds), "trees", "bunker".
// tee   = trouble on the left/right of the landing area for full shots that aren't going for the green
// green = trouble around the green: left, right, short, long
// Maplewood: pars and white-tee yardages from the course scorecard (5,698 yds, par 72);
// hazards summarized from the City of Renton's hole-by-hole guide.

const BUILT_IN_COURSES = [
  {
    id: "maplewood",
    name: "Maplewood Golf Course",
    location: "Renton, WA",
    note: "Real course · white tees · 5,698 yards · par 72",
    real: true,
    // Hole layouts from Ella's walk-through of the course after testing with Walter.
    // from/to = where along the hole (0 = tee, 1 = green). "bottom" = tee end, "top" = green end.
    holes: [
      { par: 4, yards: 290, bend: { dir: "right", at: 0.82, amount: "slight" },
        features: [
          { type: "ob", side: "left", from: 0.1, to: 0.95 },
          { type: "trees", side: "right", from: 0.05, to: 0.95 },
          { type: "bunker", side: "inRight", from: 0.66, to: 0.78, count: 2 }
        ],
        green: {}, tip: "Slight dogleg right over the last 50 yards. Trees all down the right, two bunkers just before the turn." },
      { par: 3, yards: 128,
        features: [
          { type: "water", side: "left", from: 0.05, to: 0.97 },
          { type: "trees", side: "right", from: 0.05, to: 0.8 }
        ],
        green: { left: "water", right: "trees", long: "trees" }, tip: "Wetlands along the whole left side. Trees right until the green." },
      { par: 4, yards: 350, bend: { dir: "left", at: 0.55, amount: "slight" },
        features: [
          { type: "water", side: "cross", from: 0.03, to: 0.115 },
          { type: "trees", side: "left", from: 0.13, to: 0.95 },
          { type: "water", side: "left", from: 0.15, to: 0.95, behind: true },
          { type: "trees", side: "right", from: 0.13, to: 0.95 }
        ],
        green: { right: "bunker", long: "bunker" }, tip: "Carry the 30-yard hazard right off the tee. Trees both sides with water behind the left trees. Bends slightly left." },
      { par: 4, yards: 303,
        features: [
          { type: "water", side: "right", from: 0.06, to: 0.19 },
          { type: "trees", side: "left", from: 0.05, to: 0.95 }
        ],
        green: { right: "bunker", left: ["bunker", "trees"] }, tip: "Water bottom right for 40 yards. Trees all down the left, and past the bunker left of the green." },
      { par: 5, yards: 475, bend: { dir: "left", at: 0.21, amount: "sharp" },
        features: [
          { type: "ob", side: "left", from: 0.1, to: 0.95, behind: true },
          { type: "trees", side: "left", from: 0.05, to: 0.95 },
          { type: "trees", side: "right", from: 0.05, to: 0.95 },
          { type: "bunker", side: "inRight", from: 0.14, to: 0.2, count: 2 },
          { type: "bunker", side: "inLeft", from: 0.22, to: 0.36, count: 3 }
        ],
        green: { left: "bunker" }, tip: "Sharp dogleg left after 100 yards. Two bunkers right at 80 yards, three inside the turn on the left." },
      { par: 3, yards: 122,
        features: [
          { type: "water", side: "inLeft", from: 0.1, to: 0.86 }
        ],
        green: { left: "water", long: "bunker" }, tip: "Water covers the left half of the hole from the tee to the green. Bunker behind the green." },
      { par: 5, yards: 526,
        features: [
          { type: "trees", side: "left", from: 0.05, to: 0.95 },
          { type: "bunker", side: "inLeft", from: 0.35, to: 0.45, count: 2 },
          { type: "trees", side: "right", from: 0.05, to: 0.5 },
          { type: "water", side: "right", from: 0.5, to: 0.95 }
        ],
        green: { right: "water" }, tip: "Longest hole. Trees all down the left. Trees right until the water takes over halfway up." },
      { par: 4, yards: 309, bend: { dir: "right", at: 0.68, amount: "slight" },
        features: [
          { type: "water", side: "left", from: 0.05, to: 0.31 },
          { type: "trees", side: "left", from: 0.31, to: 0.95 },
          { type: "trees", side: "right", from: 0.31, to: 0.95 }
        ],
        green: { left: "trees", right: "trees", long: "trees" }, tip: "Slight dogleg right over the last 100 yards. Water bottom left for 80 yards. Trees surround the green, with a narrow opening at the bend." },
      { par: 4, yards: 310,
        features: [
          { type: "road", side: "diagonal", from: 0.1, to: 0.5, fromSide: "left", toSide: "right" },
          { type: "water", side: "left", from: 0.5, to: 0.97 },
          { type: "bunker", side: "right", from: 0.45, to: 0.55, small: true }
        ],
        green: { left: "water" }, tip: "A cart road cuts across diagonally (free relief). Water left from halfway up to the green. Small bunker right in the middle." },
      { par: 5, yards: 490,
        features: [
          { type: "trees", side: "left", from: 0.05, to: 0.95 },
          { type: "water", side: "cross", from: 0.75, to: 0.8 }
        ],
        green: { left: "bunker" }, tip: "Trees down the left. A river crosses the fairway where the last quarter begins. Lay up or carry it." },
      { par: 4, yards: 380, bend: { dir: "right", at: 0.6, amount: "slight" },
        features: [
          { type: "trees", side: "left", from: 0.05, to: 0.95 },
          { type: "trees", side: "right", from: 0.05, to: 0.95 },
          { type: "water", side: "right", from: 0.2, to: 0.9, behind: true }
        ],
        green: { left: "bunker" }, tip: "Slight dogleg right. Trees line both sides, with the creek behind the right trees. Bunker left of a two-tiered green." },
      { par: 3, yards: 150,
        features: [
          { type: "trees", side: "tee", from: 0, to: 0.05 },
          { type: "trees", side: "left", from: 0.05, to: 0.95 },
          { type: "water", side: "right", from: 0.05, to: 0.55 }
        ],
        green: { left: "bunker", long: "bunker" }, tip: "Trees around the tee box and down the left. Water right for the first 80 yards. Bunker front left of the green." },
      { par: 4, yards: 350,
        features: [
          { type: "trees", side: "left", from: 0.05, to: 0.95 },
          { type: "trees", side: "right", from: 0.05, to: 0.95 }
        ],
        greenShape: "peanut",
        green: { left: "bunker", right: "bunker" }, tip: "Trees line both sides. Peanut-shaped green with bunkers left and right." },
      { par: 3, yards: 120,
        features: [
          { type: "trees", side: "left", from: 0.05, to: 0.95 },
          { type: "trees", side: "right", from: 0.05, to: 0.95 }
        ],
        green: { short: "bunker", long: ["bunker", "trees"] }, tip: "Short par 3 with trees left, right, and behind. Bunkers short and long." },
      { par: 5, yards: 425,
        features: [
          { type: "trees", side: "left", from: 0.05, to: 0.95 },
          { type: "trees", side: "right", from: 0.05, to: 0.95 }
        ],
        green: { left: "trees", right: ["bunker", "trees"], long: "trees" }, tip: "Trees all the way around, tee to green. Bunker front right of the green." },
      { par: 4, yards: 350,
        features: [
          { type: "trees", side: "left", from: 0.05, to: 0.95 },
          { type: "trees", side: "right", from: 0.05, to: 0.95 }
        ],
        green: { left: ["bunker", "trees"], right: "trees", long: "trees" }, tip: "Trees all the way around, like 15. Bunker left of the green." },
      { par: 4, yards: 365, bend: { dir: "left", at: 0.6, amount: "slight" },
        features: [
          { type: "trees", side: "left", from: 0.05, to: 0.95 },
          { type: "trees", side: "right", from: 0.05, to: 0.95 }
        ],
        green: { short: "bunker" }, tip: "Slight dogleg left. Trees line both sides. Bunker short of the green." },
      { par: 4, yards: 255, bend: { dir: "right", at: 0.12, amount: "slight" },
        features: [
          { type: "road", side: "cross", from: 0.08, to: 0.11 },
          { type: "ob", side: "left", from: 0.15, to: 0.95 },
          { type: "bunker", side: "inLeft", from: 0.42, to: 0.58, count: 2 },
          { type: "water", side: "right", from: 0.5, to: 0.9 }
        ],
        green: { right: "bunker", left: "bunker", long: "ob" }, tip: "Cart road right after the tee (free relief). Gentle curve right, two bunkers middle left, 100 yards of water right up to the green." }
    ]
  },
  {
    id: "meadows",
    name: "Open Meadows 9",
    location: "Practice course",
    note: "Made-up course · wide open · good first round",
    real: false,
    holes: [
      { par: 4, yards: 320, tee: {},                  green: { short: "bunker" },  tip: "Wide fairway. Just find the short grass." },
      { par: 3, yards: 145, tee: {},                  green: { right: "bunker" },  tip: "Bunker right. Aim at the middle of the green." },
      { par: 5, yards: 480, tee: { right: "trees" },  green: {},                   tip: "Reachable in three. Trees right off the tee." },
      { par: 4, yards: 350, tee: { left: "bunker" },  green: { long: "trees" },    tip: "Fairway bunker left. Don't go long." },
      { par: 4, yards: 300, tee: {},                  green: { left: "bunker" },   tip: "Short par 4. A smooth fairway wood is plenty." },
      { par: 3, yards: 160, tee: {},                  green: { short: "water" },   tip: "Small pond short. Take enough club." },
      { par: 4, yards: 370, tee: { right: "ob" },     green: {},                   tip: "Out-of-bounds right. Favor the left side." },
      { par: 5, yards: 500, tee: { left: "trees" },   green: { right: "bunker" },  tip: "Long one. Three good shots and you're on." },
      { par: 4, yards: 340, tee: {},                  green: { short: "bunker", long: "bunker" }, tip: "Finish strong. Bunkers front and back." }
    ]
  },
  {
    id: "pressure",
    name: "Pressure Cooker 9",
    location: "Practice course",
    note: "Made-up course · trouble on every hole",
    real: false,
    holes: [
      { par: 4, yards: 360, tee: { left: "water", right: "ob" },     green: { left: "water" },                     tip: "Water left, OB right. Commit to your target." },
      { par: 3, yards: 165, tee: {},                                 green: { short: "water", left: "water" },     tip: "Island-style green. Water short and left." },
      { par: 4, yards: 390, tee: { left: "trees", right: "water" },  green: { long: "ob" },                        tip: "Long par 4. Lake right, OB behind the green." },
      { par: 5, yards: 510, tee: { left: "ob", right: "trees" },     green: { short: "water" },                    tip: "Creek in front of the green. Lay up or go for it?" },
      { par: 4, yards: 330, tee: { left: "water", right: "water" },  green: { right: "bunker" },                   tip: "Narrow strip between two ponds." },
      { par: 3, yards: 135, tee: {},                                 green: { left: "bunker", right: "bunker", long: "water" }, tip: "Bunkers both sides, water long." },
      { par: 4, yards: 375, tee: { right: "ob" },                    green: { left: "water", short: "bunker" },    tip: "OB right off the tee, water left of the green." },
      { par: 5, yards: 495, tee: { left: "water" },                  green: { right: "ob" },                       tip: "Water down the left the whole way." },
      { par: 4, yards: 400, tee: { left: "trees", right: "ob" },     green: { short: "water", long: "bunker" },    tip: "Toughest finish: carry the water to a shallow green." }
    ]
  }
];

// Builds a random 9-hole course with realistic pars and yardages.
function makeRandomCourse() {
  const parPattern = [4, 3, 5, 4, 4, 3, 4, 5, 4].sort(() => Math.random() - 0.5);
  const hazards = ["water", "ob", "trees", "bunker", null, null];
  const pick = () => hazards[Math.floor(Math.random() * hazards.length)];
  const yardRange = { 3: [115, 185], 4: [290, 400], 5: [460, 530] };
  const holes = parPattern.map(par => {
    const [lo, hi] = yardRange[par];
    const yards = Math.round((lo + Math.random() * (hi - lo)) / 5) * 5;
    const tee = {}, green = {};
    if (par !== 3) { const l = pick(), r = pick(); if (l) tee.left = l; if (r) tee.right = r; }
    ["left", "right", "short", "long"].forEach(side => { if (Math.random() < 0.3) green[side] = pick() || "bunker"; });
    return { par, yards, tee, green, tip: "" };
  });
  return {
    id: "random-" + Date.now(),
    name: "Random 9",
    location: "Practice course",
    note: "New made-up course every time",
    real: false,
    holes
  };
}
