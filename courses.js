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
    holes: [
      { par: 4, yards: 290, tee: { left: "ob" },                      green: {},                                   tip: "Uphill opener. Out-of-bounds left, bunkers in play off the tee." },
      { par: 3, yards: 128, tee: {},                                  green: { left: "water", right: "trees", long: "trees" }, tip: "Downhill par 3. Water all along the left of the green." },
      { par: 4, yards: 350, tee: { left: "water" },                   green: { right: "bunker", long: "bunker" },  tip: "Cedar River runs down the left. Long, narrow green." },
      { par: 4, yards: 303, tee: {},                                  green: { right: "bunker", long: "bunker" },  tip: "Two big bunkers guard the green, front right and back left." },
      { par: 5, yards: 475, tee: { left: "ob" },                      green: { left: "bunker" },                   tip: "Severe dogleg left. Out-of-bounds left and bunkers at the corner." },
      { par: 3, yards: 122, tee: {},                                  green: { short: "water", long: "bunker" },   tip: "All carry over water. Bunker behind the green." },
      { par: 5, yards: 526, tee: { left: "bunker", right: "trees" },  green: { right: "water" },                   tip: "Longest hole. Fairway bunkers left, lake along the right near the green." },
      { par: 4, yards: 309, tee: { left: "trees", right: "trees" },   green: {},                                   tip: "Tree-lined. A tee shot right of center gets blocked out." },
      { par: 4, yards: 310, tee: { left: "water", right: "bunker" },  green: { left: "water" },                    tip: "Downhill. Water left the whole way, bunkers and big trees right." },
      { par: 5, yards: 490, tee: { right: "water" },                  green: { left: "bunker" },                   tip: "Narrow. Maplewood Creek runs right, then crosses about 75 yards out." },
      { par: 4, yards: 380, tee: { right: "water" },                  green: { left: "bunker" },                   tip: "Slight dogleg right. Creek and trees right, two-tiered green." },
      { par: 3, yards: 150, tee: {},                                  green: { left: "water", right: "water", long: "bunker" }, tip: "Creek on both sides of a sloping green. Three is a great score." },
      { par: 4, yards: 350, tee: { right: "trees" },                  green: { short: "bunker" },                  tip: "Dogleg. Long tee shots run into the trees. Bunkered green." },
      { par: 3, yards: 120, tee: {},                                  green: { short: "bunker", long: "bunker" },  tip: "Short par 3 with bunkers short and long." },
      { par: 5, yards: 425, tee: { left: "water" },                   green: { left: "water", right: "trees" },    tip: "Uphill. Hazard down the entire left. Last 70 yards are narrow." },
      { par: 4, yards: 350, tee: { left: "trees", right: "trees" },   green: { left: "bunker" },                   tip: "Tree-lined fairway. Bunker left of the green." },
      { par: 4, yards: 365, tee: { left: "trees", right: "trees" },   green: { short: "bunker", long: "water" },   tip: "Slight dogleg left. Bunkers in front, hazard behind the green." },
      { par: 4, yards: 255, tee: { left: "ob", right: "water" },      green: { left: "bunker", right: "water", long: "ob" }, tip: "Finisher: OB left, lake right. Low and high numbers both happen here." }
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
