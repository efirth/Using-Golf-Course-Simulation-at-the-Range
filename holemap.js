// Draws a top-down map of a hole: tee at the bottom, green at the top, the fairway's real
// shape (doglegs and curves), hazards where they sit along the hole, and the ball's path.
// Uses featuresOf / greenList from sim.js.

const MAP = { w: 200, h: 300, teeY: 274, greenY: 46, greenR: 19, fw: 20 };
const COL = {
  rough: "#539437", fairway: "#A0D160", green: "#c4ea8e", greenEdge: "#7fb84f",
  water: "#8cc4ec", waterEdge: "#5a9fd0", sand: "#E3DDAC", sandEdge: "#cdc489",
  tree: "#2b5219", treeHi: "#3f7a2a", road: "#b9b3a4", roadEdge: "#8f897b"
};

// ---------- Hole geometry: a centerline from tee to green ----------
const geomCache = new WeakMap();
function holeGeom(hole) {
  if (geomCache.has(hole)) return geomCache.get(hole);
  const bend = hole.bend;
  const off = bend ? (bend.amount === "sharp" ? 72 : 34) * (bend.dir === "left" ? -1 : 1) : 0;
  const teeX = 100 - off / 2, greenX = 100 + off / 2;
  const { teeY, greenY } = MAP;
  const raw = [];
  if (!bend) {
    for (let i = 0; i <= 60; i++) raw.push({ x: teeX, y: teeY + (greenY - teeY) * i / 60 });
  } else {
    const at = Math.max(0.05, Math.min(0.92, bend.at));
    const by = teeY + (greenY - teeY) * at;
    const n1 = Math.max(2, Math.round(60 * at));
    for (let i = 0; i <= n1; i++) raw.push({ x: teeX, y: teeY + (by - teeY) * i / n1 });
    // Sharp doglegs turn quickly; slight ones curve gently.
    const cy = bend.amount === "sharp" ? by - (by - greenY) * 0.02 : (by + greenY) / 2;
    const cx = teeX;
    const n2 = 60 - n1 + 20;
    for (let i = 1; i <= n2; i++) {
      const t = i / n2, u = 1 - t;
      raw.push({ x: u * u * teeX + 2 * u * t * cx + t * t * greenX, y: u * u * by + 2 * u * t * cy + t * t * greenY });
    }
  }
  let len = 0; raw[0].d = 0;
  for (let i = 1; i < raw.length; i++) { len += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y); raw[i].d = len; }
  raw.forEach(p => { p.s = p.d / len; });
  const g = { pts: raw, tee: raw[0], green: raw[raw.length - 1] };
  geomCache.set(hole, g);
  return g;
}

// Point at share s of the hole (0 = tee, 1 = green), with the "left" direction for a golfer facing the green.
function at(hole, s) {
  const pts = holeGeom(hole).pts;
  s = Math.max(0, Math.min(1, s));
  let i = pts.findIndex(p => p.s >= s);
  if (i <= 0) i = 1;
  const a = pts[i - 1], b = pts[i];
  const t = b.s === a.s ? 0 : (s - a.s) / (b.s - a.s);
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
  const tx = dx / L, ty = dy / L;
  return { x: a.x + dx * t, y: a.y + dy * t, tx, ty, lx: ty, ly: -tx };
}
// Point beside the centerline: side -1 = left, +1 = right, dist in map units.
function beside(hole, s, side, dist) {
  const p = at(hole, s);
  return { x: p.x - side * p.lx * dist, y: p.y - side * p.ly * dist };
}
function pathAlong(hole, s1, s2, side, dist, steps) {
  const n = steps || Math.max(4, Math.round((s2 - s1) * 50));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const s = s1 + (s2 - s1) * i / n;
    out.push(side ? beside(hole, s, side, dist) : at(hole, s));
  }
  return "M " + out.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" L ");
}

// ---------- Drawing pieces ----------
function treeAt(x, y, r) {
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${COL.tree}"/><circle cx="${(x - r * .3).toFixed(1)}" cy="${(y - r * .3).toFixed(1)}" r="${(r * .45).toFixed(1)}" fill="${COL.treeHi}"/>`;
}
function bunkerAt(x, y, rx, ry) {
  return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx}" ry="${ry}" fill="${COL.sand}" stroke="${COL.sandEdge}" stroke-width="1"/>`;
}

function drawFeature(hole, f, fw) {
  const side = f.side === "left" || f.side === "inLeft" ? -1 : f.side === "right" || f.side === "inRight" ? 1 : 0;
  const inside = f.side === "inLeft" || f.side === "inRight";
  const from = Math.max(0.02, f.from), to = Math.min(0.97, f.to);
  const dist = inside ? fw * 0.55 : fw + (f.behind ? 30 : 12);
  const parts = [];

  if (f.side === "cross") {
    const w = (fw + 26) * 2;
    if (f.type === "road") {
      parts.push(`<path d="${pathAlong(hole, from, to, 0, 0, 4)}" stroke="${COL.roadEdge}" stroke-width="${w}" fill="none"/>`);
      parts.push(`<path d="${pathAlong(hole, from, to, 0, 0, 4)}" stroke="${COL.road}" stroke-width="${w - 2}" fill="none"/>`);
    } else {
      parts.push(`<path d="${pathAlong(hole, from, to, 0, 0, 6)}" stroke="${COL.waterEdge}" stroke-width="${w}" fill="none"/>`);
      parts.push(`<path d="${pathAlong(hole, from + 0.004, to - 0.004, 0, 0, 6)}" stroke="${COL.water}" stroke-width="${w - 3}" fill="none"/>`);
    }
    return parts.join("");
  }
  if (f.side === "diagonal") {
    const a = beside(hole, f.from, f.fromSide === "right" ? 1 : -1, fw + 34);
    const b = beside(hole, f.to, f.toSide === "left" ? -1 : 1, fw + 34);
    return `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${COL.roadEdge}" stroke-width="8" stroke-linecap="round"/><line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${COL.road}" stroke-width="6" stroke-linecap="round"/>`;
  }
  if (f.side === "tee") {
    // A ring of trees around the base of the tee box, open toward the hole.
    const t = holeGeom(hole).tee;
    for (let k = 0; k <= 8; k++) {
      const ang = Math.PI * (0.05 + 0.9 * k / 8);
      parts.push(treeAt(t.x - Math.cos(ang) * 22, t.y + Math.sin(ang) * 10 - 2, 5.5));
    }
    return parts.join("");
  }
  if (f.type === "water") {
    const w = inside ? fw * 0.95 : 15;
    parts.push(`<path d="${pathAlong(hole, from, to, side, dist)}" stroke="${COL.waterEdge}" stroke-width="${w + 2}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
    parts.push(`<path d="${pathAlong(hole, from, to, side, dist)}" stroke="${COL.water}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
  } else if (f.type === "trees") {
    const steps = Math.max(1, Math.round((to - from) * 26));
    for (let k = 0; k <= steps; k++) {
      const p = beside(hole, from + (to - from) * k / steps, side, dist + (k % 2 ? 3 : 0));
      parts.push(treeAt(p.x, p.y, 6.5));
    }
  } else if (f.type === "bunker") {
    const n = f.count || 1;
    for (let k = 0; k < n; k++) {
      const s = n === 1 ? (from + to) / 2 : from + (to - from) * k / (n - 1);
      const p = beside(hole, s, side, inside ? fw * 0.45 : fw + 6);
      parts.push(bunkerAt(p.x, p.y, f.small ? 5 : 7, f.small ? 4 : 5.5));
    }
  } else if (f.type === "ob") {
    const d = pathAlong(hole, from, to, side, fw + 44);
    parts.push(`<path d="${d}" stroke="#c0392b" stroke-width="1.6" stroke-dasharray="4 3" fill="none"/>`);
    const steps = Math.max(1, Math.round((to - from) * 12));
    for (let k = 0; k <= steps; k++) {
      const p = beside(hole, from + (to - from) * k / steps, side, fw + 44);
      parts.push(`<rect x="${(p.x - 2).toFixed(1)}" y="${(p.y - 3.5).toFixed(1)}" width="4" height="7" fill="#fff" stroke="#999" stroke-width=".6"/>`);
    }
  }
  return parts.join("");
}

// Trouble around the green, nearest first, stacked outward.
function drawGreenZones(hole) {
  const G = holeGeom(hole).green, e = at(hole, 0.999);
  const R = MAP.greenR;
  const dirs = {
    left: { x: e.lx, y: e.ly }, right: { x: -e.lx, y: -e.ly },
    long: { x: e.tx, y: e.ty }, short: { x: -e.tx, y: -e.ty }
  };
  const parts = [];
  ["short", "left", "right", "long"].forEach(zone => {
    const list = greenList(hole, zone);
    const d = dirs[zone];
    const across = { x: -d.y, y: d.x };
    const horiz = Math.abs(d.y) > Math.abs(d.x);
    list.forEach((type, i) => {
      const dist = R + 9 + i * 13 + (zone === "short" ? 4 : 0);
      const cx = G.x + d.x * dist, cy = G.y + d.y * dist;
      if (type === "bunker") {
        parts.push(bunkerAt(cx, cy, horiz ? 12 : 6, horiz ? 5.5 : 11));
      } else if (type === "water") {
        parts.push(`<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${horiz ? 20 : 8}" ry="${horiz ? 7 : 18}" fill="${COL.water}" stroke="${COL.waterEdge}"/>`);
      } else if (type === "trees") {
        for (let k = -2; k <= 2; k++) parts.push(treeAt(cx + across.x * k * 9, cy + across.y * k * 9, 5.5));
      } else if (type === "ob") {
        parts.push(`<line x1="${(cx - across.x * 26).toFixed(1)}" y1="${(cy - across.y * 26).toFixed(1)}" x2="${(cx + across.x * 26).toFixed(1)}" y2="${(cy + across.y * 26).toFixed(1)}" stroke="#c0392b" stroke-width="1.6" stroke-dasharray="4 3"/>`);
      }
    });
  });
  return parts.join("");
}

function holeMapSVG(hole, trail) {
  const g = holeGeom(hole);
  const { w, h, greenR, fw } = MAP;
  const feats = featuresOf(hole);
  const parts = [`<rect x="0" y="0" width="${w}" height="${h}" rx="14" fill="${COL.rough}"/>`];
  // Trouble set back behind other trouble goes first, then the fairway, then crossing hazards and the rest.
  feats.filter(f => f.behind).forEach(f => parts.push(drawFeature(hole, f, fw)));
  if (hole.par > 3) parts.push(`<path d="${pathAlong(hole, 0.1, 0.9, 0, 0)}" stroke="${COL.fairway}" stroke-width="${fw * 2}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
  feats.filter(f => f.side === "cross" || f.side === "diagonal").forEach(f => parts.push(drawFeature(hole, f, fw)));
  feats.filter(f => !f.behind && f.side !== "cross" && f.side !== "diagonal").forEach(f => parts.push(drawFeature(hole, f, fw)));
  parts.push(drawGreenZones(hole));
  // Green (peanut-shaped when the course says so), flag, tee box
  const G = g.green, e = at(hole, 0.999);
  if (hole.greenShape === "peanut") {
    const a = { x: G.x - e.tx * 7 + e.lx * 5, y: G.y - e.ty * 7 + e.ly * 5 }, b = { x: G.x + e.tx * 7 - e.lx * 5, y: G.y + e.ty * 7 - e.ly * 5 };
    parts.push(`<circle cx="${a.x.toFixed(1)}" cy="${a.y.toFixed(1)}" r="${greenR - 5}" fill="${COL.green}" stroke="${COL.greenEdge}" stroke-width="1.5"/><circle cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="${greenR - 5}" fill="${COL.green}" stroke="${COL.greenEdge}" stroke-width="1.5"/><circle cx="${a.x.toFixed(1)}" cy="${a.y.toFixed(1)}" r="${greenR - 6.5}" fill="${COL.green}"/>`);
  } else {
    parts.push(`<circle cx="${G.x.toFixed(1)}" cy="${G.y.toFixed(1)}" r="${greenR}" fill="${COL.green}" stroke="${COL.greenEdge}" stroke-width="1.5"/>`);
  }
  parts.push(`<line x1="${G.x.toFixed(1)}" y1="${G.y.toFixed(1)}" x2="${G.x.toFixed(1)}" y2="${(G.y - 22).toFixed(1)}" stroke="#333" stroke-width="1.5"/><path d="M ${G.x.toFixed(1)} ${(G.y - 22).toFixed(1)} l 12 4 l -12 4 Z" fill="#d93025"/>`);
  parts.push(`<rect x="${(g.tee.x - 11).toFixed(1)}" y="${g.tee.y - 6}" width="22" height="12" rx="3" fill="${COL.fairway}" stroke="${COL.tree}"/>`);
  parts.push(`<text x="100" y="${h - 3}" text-anchor="middle" class="maplabel">Tee · ${hole.yards} yds</text>`);
  // Ball path
  if (trail && trail.length) {
    const pts = trail.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    if (trail.length > 1) parts.push(`<polyline points="${pts}" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="3 3"/>`);
    trail.forEach((p, i) => {
      const last = i === trail.length - 1;
      if (p.penalty) parts.push(`<text x="${(p.x + 7).toFixed(1)}" y="${(p.y + 3).toFixed(1)}" class="maplabel pen">+1</text>`);
      parts.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${last ? 5.5 : 3}" fill="${last ? "#fff" : "#f4f4f4"}" stroke="${last ? "#111" : "#777"}" stroke-width="${last ? 1.8 : 1}"/>`);
    });
  }
  return `<svg viewBox="0 0 ${w} ${h}" class="holemap" role="img" aria-label="Map of hole ${hole.number}: par ${hole.par}, ${hole.yards} yards">${parts.join("")}</svg>`;
}

// ---------- Ball positions for the shot trail ----------
function teePoint(hole) { const t = holeGeom(hole).tee; return { x: t.x, y: t.y }; }
function greenPoint(hole, dx, dy) {
  const G = holeGeom(hole).green;
  return { x: G.x + (dx === undefined ? 4 : dx), y: G.y + (dy === undefined ? 4 : dy) };
}
// side: -1 left ... +1 right (1.25 = in the trees)
function mapPoint(hole, remaining, side) {
  const p = Math.max(0, Math.min(1, (hole.yards - remaining) / hole.yards));
  return beside(hole, Math.min(0.94, p), Math.sign(side), Math.abs(side) * 28);
}
function obPoint(prev, dir) {
  return { x: Math.max(6, Math.min(194, prev.x + (dir === "left" ? -70 : 70))), y: Math.max(prev.y - 40, MAP.greenY), penalty: true };
}

function sideFor(dir, lie) {
  const s = dir === "left" ? -1 : dir === "right" ? 1 : 0;
  if (lie === "trees") return s * 1.25;
  if (lie === "fairway") return s * 0.3;
  return s;
}

if (typeof module !== "undefined") module.exports = { holeMapSVG, mapPoint, greenPoint, teePoint, obPoint, sideFor, MAP };
