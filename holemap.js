// Draws a simple top-down map of a hole: tee at the bottom, green at the top,
// hazards where the course data puts them, and the ball's path so far.

const MAP = { w: 200, h: 300, cx: 100, teeY: 280, greenY: 42, greenR: 22, fwHalf: 24 };

// Where the ball sits on the map after a shot.
// progress: 0 at the tee, 1 at the green. side: -1 left ... +1 right.
function mapPoint(hole, remaining, side) {
  const progress = Math.max(0, Math.min(1, (hole.yards - remaining) / hole.yards));
  const y = MAP.teeY - progress * (MAP.teeY - MAP.greenY - MAP.greenR - 6);
  return { x: MAP.cx + side * 38, y };
}

function greenPoint() { return { x: MAP.cx + 4, y: MAP.greenY + 4 }; }

// Side of the map a shot result lands on.
function sideFor(dir, lie) {
  const s = dir === "left" ? -1 : dir === "right" ? 1 : 0;
  if (lie === "trees") return s * 1.5;
  if (lie === "fairway") return s * 0.3;
  return s;
}

function drawHazard(type, x, y, w, h, vertical) {
  if (type === "water") {
    return `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}" fill="#8cc4ec" stroke="#5a9fd0" stroke-width="1"/>`;
  }
  if (type === "bunker") {
    return `<ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="${h / 2}" fill="#efdca8" stroke="#d4bb76" stroke-width="1"/>`;
  }
  if (type === "trees") {
    const dots = [];
    const n = vertical ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const tx = vertical ? x + (i % 2 ? 5 : -5) : x - w / 2 + (i + 0.5) * (w / n);
      const ty = vertical ? y - h / 2 + (i + 0.5) * (h / n) : y + (i % 2 ? 4 : -4);
      dots.push(`<circle cx="${tx}" cy="${ty}" r="9" fill="#3f7f4f"/><circle cx="${tx - 2}" cy="${ty - 2}" r="4" fill="#5a9a68"/>`);
    }
    return dots.join("");
  }
  if (type === "ob") {
    // White stakes along a dashed line.
    const stakes = [];
    if (vertical) {
      for (let sy = y - h / 2; sy <= y + h / 2; sy += 18) stakes.push(`<rect x="${x - 2}" y="${sy - 4}" width="4" height="8" fill="#fff" stroke="#999" stroke-width=".6"/>`);
      return `<line x1="${x}" y1="${y - h / 2}" x2="${x}" y2="${y + h / 2}" stroke="#c0392b" stroke-width="1.5" stroke-dasharray="4 3"/>${stakes.join("")}<text x="${x}" y="${y + h / 2 + 11}" text-anchor="middle" class="maplabel ob">OB</text>`;
    }
    for (let sx = x - w / 2; sx <= x + w / 2; sx += 18) stakes.push(`<rect x="${sx - 4}" y="${y - 2}" width="8" height="4" fill="#fff" stroke="#999" stroke-width=".6"/>`);
    return `<line x1="${x - w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y}" stroke="#c0392b" stroke-width="1.5" stroke-dasharray="4 3"/>${stakes.join("")}<text x="${x + w / 2 + 2}" y="${y + 3}" class="maplabel ob">OB</text>`;
  }
  return "";
}

function holeMapSVG(hole, trail) {
  const { w, h, cx, teeY, greenY, greenR, fwHalf } = MAP;
  const parts = [];
  // Rough background
  parts.push(`<rect x="0" y="0" width="${w}" height="${h}" rx="14" fill="#cfe5c4"/>`);
  // Fairway (par 4s and 5s)
  if (hole.par > 3) {
    parts.push(`<path d="M ${cx - fwHalf + 6} ${teeY - 30} L ${cx - fwHalf} ${greenY + greenR + 40} Q ${cx} ${greenY + greenR + 10} ${cx + fwHalf} ${greenY + greenR + 40} L ${cx + fwHalf - 6} ${teeY - 30} Q ${cx} ${teeY - 20} ${cx - fwHalf + 6} ${teeY - 30} Z" fill="#9fd08a"/>`);
  }
  // Tee-shot hazards beside the landing area
  const teeMid = (teeY + greenY) / 2 + 20;
  if (hole.tee.left) parts.push(drawHazard(hole.tee.left, cx - fwHalf - 22, teeMid, 20, 110, true));
  if (hole.tee.right) parts.push(drawHazard(hole.tee.right, cx + fwHalf + 22, teeMid, 20, 110, true));
  // Green hazards
  const g = hole.green;
  if (g.left) parts.push(drawHazard(g.left, cx - greenR - 16, greenY, 18, 44, true));
  if (g.right) parts.push(drawHazard(g.right, cx + greenR + 16, greenY, 18, 44, true));
  if (g.short) parts.push(drawHazard(g.short, cx, greenY + greenR + 16, 56, 16, false));
  if (g.long) parts.push(drawHazard(g.long, cx, greenY - greenR - 9, 48, 12, false));
  // Green, flag, tee box
  parts.push(`<circle cx="${cx}" cy="${greenY}" r="${greenR}" fill="#6fbf5a" stroke="#4e9a3d" stroke-width="1.5"/>`);
  parts.push(`<line x1="${cx}" y1="${greenY}" x2="${cx}" y2="${greenY - 22}" stroke="#333" stroke-width="1.5"/><path d="M ${cx} ${greenY - 22} L ${cx + 12} ${greenY - 18} L ${cx} ${greenY - 14} Z" fill="#d93025"/>`);
  parts.push(`<rect x="${cx - 12}" y="${teeY - 6}" width="24" height="12" rx="3" fill="#7cbd6b" stroke="#4e9a3d"/>`);
  parts.push(`<text x="${cx}" y="${h - 3}" text-anchor="middle" class="maplabel">Tee · ${hole.yards} yds</text>`);
  // Ball path
  if (trail && trail.length) {
    const pts = trail.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    if (trail.length > 1) parts.push(`<polyline points="${pts}" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="3 3"/>`);
    trail.forEach((p, i) => {
      const last = i === trail.length - 1;
      if (p.penalty) parts.push(`<text x="${p.x + 7}" y="${p.y + 3}" class="maplabel pen">+1</text>`);
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${last ? 5.5 : 3}" fill="${last ? "#fff" : "#f4f4f4"}" stroke="${last ? "#111" : "#777"}" stroke-width="${last ? 1.8 : 1}"/>`);
    });
  }
  return `<svg viewBox="0 0 ${w} ${h}" class="holemap" role="img" aria-label="Map of hole ${hole.number}: par ${hole.par}, ${hole.yards} yards">${parts.join("")}</svg>`;
}

if (typeof module !== "undefined") module.exports = { holeMapSVG, mapPoint, greenPoint, sideFor, MAP };
