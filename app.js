// Range to Course: screens and saved data. Rules live in sim.js, courses in courses.js.
// Everything is saved in this browser (localStorage), so each golfer's data stays on their own phone.

const KEYS = { settings: "rtc_settings", custom: "rtc_custom_courses", rounds: "rtc_rounds", real: "rtc_real_rounds", current: "rtc_current" };

function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable: keep going in memory */ }
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function today() { return new Date().toISOString().slice(0, 10); }

let settings = load(KEYS.settings, { hand: "right", bag: DEFAULT_BAG });
if (!settings.bag || !settings.bag.length) settings.bag = DEFAULT_BAG;
let current = load(KEYS.current, null);
let picks = {};      // the golfer's taps for the shot in progress
let flash = null;    // message about the last shot

const app = document.getElementById("app");

function allCourses() { return [...BUILT_IN_COURSES, ...load(KEYS.custom, [])]; }
function toParText(n) { return n === 0 ? "E" : n > 0 ? `+${n}` : `${n}`; }
function scoreName(strokes, par) {
  const d = strokes - par;
  if (strokes === 1) return "Hole in one!";
  return { "-3": "Albatross", "-2": "Eagle", "-1": "Birdie", "0": "Par", "1": "Bogey", "2": "Double bogey", "3": "Triple bogey" }[d] || `+${d}`;
}
function hazardChips(zones, prefix) {
  return Object.entries(zones).filter(([, v]) => v).map(([side, v]) =>
    `<span class="chip haz-${v}">${prefix ? prefix + " " : ""}${hazardText(v)} ${side}</span>`).join("");
}
// Short labels for the trouble on a hole, e.g. "Left: trees", "Crossing: water", "Green right: bunker".
function featureChips(hole) {
  const seen = new Set(), chips = [];
  const add = (type, label) => {
    const key = type + label;
    if (seen.has(key)) return; seen.add(key);
    chips.push(`<span class="chip haz-${type}">${label}</span>`);
  };
  const sideName = { left: "Left", inLeft: "Left", right: "Right", inRight: "Right", cross: "Crossing", tee: "Around tee", diagonal: "Across" };
  featuresOf(hole).forEach(f => {
    if (f.type === "road") add("road", `${sideName[f.side] || ""}: cart road (free relief)`);
    else add(f.type, `${sideName[f.side] || f.side}: ${hazardText(f.type)}`);
  });
  ["left", "right", "short", "long"].forEach(z => greenList(hole, z).forEach(t => add(t, `Green ${z}: ${hazardText(t)}`)));
  if (hole.bend) chips.unshift(`<span class="chip">${hole.bend.amount === "sharp" ? "Sharp" : "Slight"} dogleg ${hole.bend.dir}</span>`);
  return chips.join("");
}
function go(screen, extra) { location.hash = screen + (extra ? "/" + extra : ""); }

// ---------- Home ----------
function renderHome() {
  const courses = allCourses();
  const resume = current ? `
    <div class="card highlight">
      <h2>Round in progress</h2>
      <p>${esc(current.courseName)} · hole ${current.holeIdx + 1} of ${current.holes.length}</p>
      <button class="btn" onclick="go('play')">Resume round</button>
      <button class="btn ghost" onclick="abandonRound()">Quit this round</button>
    </div>` : "";
  app.innerHTML = `
    ${homeScreenTip()}
    ${resume}
    <div class="card">
      <h2>Start a round</h2>
      <p class="muted">Pick a course. At the range, play it shot by shot: one ball per shot, no mulligans.</p>
      <label class="field">Course
        <select id="courseSel" onchange="updateHolesSel()">
          ${courses.map(c => `<option value="${esc(c.id)}">${esc(c.name)}${c.location ? " · " + esc(c.location) : ""}</option>`).join("")}
          <option value="random">Random 9 · new made-up course</option>
        </select>
      </label>
      <p id="courseNote" class="muted small"></p>
      <label class="field">Holes
        <select id="holesSel"></select>
      </label>
      <button class="btn big" onclick="startRound()">Tee off</button>
    </div>
    <div class="grid2">
      <button class="tile" onclick="go('stats')"><b>My progress</b><span>Range vs course, miss patterns</span></button>
      <button class="tile" onclick="go('real')"><b>Log a real round</b><span>Your score on the actual course</span></button>
      <button class="tile" onclick="go('bag')"><b>My bag</b><span>Club distances, left or right-handed</span></button>
      <button class="tile" onclick="go('course')"><b>Add your course</b><span>Play the course you actually play</span></button>
      <button class="tile wide" onclick="go('backup')"><b>Backup &amp; restore</b><span>Save your rounds, or move them to another phone</span></button>
    </div>`;
  updateHolesSel();
}

function updateHolesSel() {
  const id = document.getElementById("courseSel").value;
  const sel = document.getElementById("holesSel");
  const note = document.getElementById("courseNote");
  if (id === "random") {
    sel.innerHTML = `<option value="all">9 holes</option>`;
    note.textContent = "A new made-up 9 holes with random hazards.";
    return;
  }
  const c = allCourses().find(x => x.id === id);
  note.textContent = c.note || "";
  sel.innerHTML = c.holes.length === 18
    ? `<option value="front">Front 9</option><option value="back">Back 9</option><option value="all">All 18</option>`
    : `<option value="all">All ${c.holes.length} holes</option>`;
}

function startRound() {
  const id = document.getElementById("courseSel").value;
  const which = document.getElementById("holesSel").value;
  const course = id === "random" ? makeRandomCourse() : allCourses().find(x => x.id === id);
  let holes = course.holes.map((h, i) => ({ ...h, number: i + 1 }));
  if (which === "front") holes = holes.slice(0, 9);
  if (which === "back") holes = holes.slice(9, 18);
  current = {
    id: "r" + Date.now(), date: today(), courseId: course.id, courseName: course.name,
    holes, holeIdx: 0, scores: [], putts: [], shots: [], history: [],
    hole: newHoleState(holes[0])
  };
  save(KEYS.current, current);
  picks = {}; flash = null;
  go("play");
}

function newHoleState(hole) {
  return { remaining: hole.yards, lie: "tee", strokes: 0, phase: "full", shotNum: 1, fairway: null, gir: false, chipClose: false, greenBunker: false,
           trail: [teePoint(hole)] };
}

function abandonRound() {
  if (!confirmInline("quit")) return;
  current = null; save(KEYS.current, null); render();
}
// Two-tap confirm without browser dialogs.
let armed = null;
function confirmInline(what) {
  if (armed === what) { armed = null; return true; }
  armed = what; flash = { text: "Tap again to confirm.", kind: "warn" };
  render(); setTimeout(() => { if (armed === what) { armed = null; } }, 4000);
  return false;
}

// ---------- Playing a hole ----------
function snapshot() {
  current.history.push(JSON.stringify({ hole: current.hole, shots: current.shots.length, scores: current.scores.length, putts: current.putts.length, holeIdx: current.holeIdx }));
  if (current.history.length > 30) current.history.shift();
}
function undo() {
  const last = current.history.pop();
  if (!last) return;
  const s = JSON.parse(last);
  current.hole = s.hole; current.holeIdx = s.holeIdx;
  current.shots.length = s.shots; current.scores.length = s.scores; current.putts.length = s.putts;
  picks = {}; flash = { text: "Last entry undone. Use this for mis-taps only: no mulligans!", kind: "info" };
  save(KEYS.current, current); render();
}

function roundToPar() {
  const par = current.scores.reduce((a, _, i) => a + current.holes[i].par, 0);
  return current.scores.reduce((a, b) => a + b.strokes, 0) - par;
}

function renderPlay() {
  if (!current) { go("home"); return; }
  const hole = current.holes[current.holeIdx];
  const h = current.hole;
  const header = `
    <div class="holebar">
      <div><span class="holenum">Hole ${hole.number}</span><span class="muted"> · Par ${hole.par} · ${hole.yards} yds</span></div>
      <div class="score">Round: <b>${toParText(roundToPar())}</b> <span class="muted small">thru ${current.scores.length}</span></div>
    </div>
    <div class="mapwrap">
      ${holeMapSVG(hole, h.trail || [])}
      <div class="mapside">
        ${hole.tip ? `<p class="tip">${esc(hole.tip)}</p>` : ""}
        <div class="chips">${featureChips(hole)}</div>
        ${flash ? `<div class="flash ${flash.kind}">${esc(flash.text)}</div>` : ""}
      </div>
    </div>`;

  let body = "";
  if (h.phase === "full") body = renderFullShot(hole, h);
  else if (h.phase === "short") body = renderShortGame(hole, h);
  else if (h.phase === "putt") body = renderPutting(hole, h);
  else if (h.phase === "done") body = renderHoleDone(hole, h);

  app.innerHTML = header + body + `
    <div class="row between foot">
      <button class="link" onclick="undo()" ${current.history.length ? "" : "disabled"}>Undo last tap</button>
      <button class="link" onclick="go('home')">Menu</button>
    </div>`;
}

function renderFullShot(hole, h) {
  const rec = recommendShot(hole, h.remaining, h.lie, h.shotNum === 1, settings.bag);
  if (!picks.club) picks.club = rec.club;
  const opt = (field, value, label) =>
    `<button class="opt ${picks[field] === value ? "on" : ""}" onclick="pick('${field}','${value}')">${label}</button>`;
  const hand = settings.hand;
  const leftLabel = hand === "left" ? "Left<small>slice / pull</small>" : "Left<small>hook / pull</small>";
  const rightLabel = hand === "left" ? "Right<small>hook / push</small>" : "Right<small>slice / push</small>";
  const ready = picks.club && picks.dir && picks.dist && picks.contact;
  return `
    <div class="card shot">
      <div class="shotline"><b>Shot ${h.strokes + 1}</b> · ${h.remaining} yds to the pin · ${LIE_INFO[h.lie].label}</div>
      <div class="plan"><span class="clubrec">${esc(rec.club)}</span><span>${esc(rec.target)}</span></div>
      <p class="routine">Pre-shot routine: pick a small target · one practice swing · breathe · commit.</p>
      <div class="q">Club you hit</div>
      <div class="clubs">${settings.bag.map(c => opt("club", c.club, esc(c.club))).join("")}</div>
      <div class="q">Where did it go?</div>
      <div class="opts three">${opt("dir", "left", leftLabel)}${opt("dir", "straight", "Straight")}${opt("dir", "right", rightLabel)}</div>
      <div class="q">How far?</div>
      <div class="opts three">${opt("dist", "short", "Short")}${opt("dist", "on", "On target")}${opt("dist", "long", "Long")}</div>
      <div class="q">Where did it feel like you hit it?</div>
      <div class="opts five">${opt("contact", "toe", "Toe")}${opt("contact", "center", "Center")}${opt("contact", "heel", "Heel")}${opt("contact", "fat", "Fat")}${opt("contact", "thin", "Thin")}</div>
      <button class="btn big" ${ready ? "" : "disabled"} onclick="logShot()">Log shot</button>
    </div>`;
}

function pick(field, value) {
  picks[field] = value;
  render();
}

function logShot() {
  const hole = current.holes[current.holeIdx];
  const h = current.hole;
  snapshot();
  const rec = recommendShot(hole, h.remaining, h.lie, h.shotNum === 1, settings.bag);
  const res = playShot(hole, h.remaining, h.lie, picks, settings.bag);
  const clubYards = (settings.bag.find(c => c.club === picks.club) || { yards: 0 }).yards;
  const goingForGreen = h.lie !== "trees" && clubYards * LIE_INFO[h.lie].mult >= h.remaining - 15;
  current.shots.push({
    type: "full", hole: hole.number, club: picks.club, dir: picks.dir, dist: picks.dist, contact: picks.contact,
    pressure: pressureFor(hole, goingForGreen), hazard: res.hazardHit, recommended: rec.club
  });
  if (h.shotNum === 1 && hole.par > 3) h.fairway = res.fairway;
  h.strokes += 1 + res.penalty;
  h.shotNum++;
  h.remaining = res.remaining;
  h.lie = res.lie;
  h.greenBunker = res.greenBunker;
  h.trail = h.trail || [];
  const prev = h.trail[h.trail.length - 1] || teePoint(hole);
  if (res.hazardHit === "ob") {
    // Show where it went out, then back to the same spot to replay.
    h.trail.push(obPoint(prev, picks.dir));
    h.trail.push({ x: prev.x, y: prev.y });
  } else if (res.onGreen) {
    h.trail.push(greenPoint(hole));
  } else {
    const p = mapPoint(hole, res.remaining, sideFor(picks.dir, res.lie));
    if (res.hazardHit === "water") p.penalty = true;
    h.trail.push(p);
  }
  if (res.onGreen) { h.phase = "putt"; h.gir = h.strokes <= hole.par - 2; h.chipClose = false; }
  else if (res.shortGame) h.phase = "short";
  else h.phase = "full";
  flash = { text: res.message + (res.penalty ? "" : ""), kind: res.penalty ? "bad" : res.onGreen || res.fairway ? "good" : "info" };
  picks = {};
  save(KEYS.current, current);
  render();
}

function renderShortGame(hole, h) {
  const what = h.greenBunker ? "Sand shot" : h.remaining <= 15 ? "Chip" : "Pitch";
  return `
    <div class="card shot">
      <div class="shotline"><b>Shot ${h.strokes + 1}</b> · ${what} from ${h.remaining} yds</div>
      <p class="routine">At the range: pick a target about ${h.remaining} yards away and hit one ${h.greenBunker ? "high, soft wedge" : "wedge"}. One ball, no do-overs.</p>
      <div class="q">How did it finish?</div>
      <div class="opts stack">
        <button class="opt" onclick="chip('close')">Close<small>inside about 10 feet</small></button>
        <button class="opt" onclick="chip('green')">On the green<small>longer putt</small></button>
        <button class="opt" onclick="chip('miss')">Missed the green<small>another chip</small></button>
      </div>
    </div>`;
}

function chip(result) {
  const h = current.hole;
  const hole = current.holes[current.holeIdx];
  snapshot();
  h.strokes++;
  current.shots.push({ type: "short", hole: hole.number, result, bunker: h.greenBunker });
  h.trail = h.trail || [];
  if (result === "miss") h.trail.push(mapPoint(hole, 12, 0.7));
  else h.trail.push(result === "close" ? greenPoint(hole) : greenPoint(hole, -10, 12));
  if (result === "miss") {
    h.remaining = 12; h.greenBunker = false;
    flash = { text: "Missed the green. Chip again.", kind: "bad" };
  } else {
    h.phase = "putt"; h.chipClose = result === "close";
    flash = { text: result === "close" ? "Close! Good chance to save a stroke." : "On the green.", kind: "good" };
  }
  save(KEYS.current, current); render();
}

function renderPutting(hole, h) {
  const hint = h.chipClose ? "From close range, most golfers take 1–2 putts." : "Be honest: count the putts you'd really take. Use the practice green if there is one.";
  return `
    <div class="card shot">
      <div class="shotline"><b>On the green</b> in ${h.strokes} ${h.strokes === 1 ? "stroke" : "strokes"}</div>
      <p class="routine">${hint}</p>
      <div class="q">How many putts?</div>
      <div class="opts four">${[1, 2, 3, 4].map(n => `<button class="opt" onclick="putts(${n})">${n}</button>`).join("")}</div>
    </div>`;
}

function putts(n) {
  const h = current.hole;
  const hole = current.holes[current.holeIdx];
  snapshot();
  h.strokes += n;
  current.putts.push(n);
  current.scores.push({ strokes: h.strokes, fairway: h.fairway, gir: h.gir, putts: n });
  h.phase = "done";
  flash = null;
  save(KEYS.current, current); render();
}

function renderHoleDone(hole, h) {
  const last = current.holeIdx === current.holes.length - 1;
  return `
    <div class="card center">
      <div class="bigscore">${h.strokes}</div>
      <h2>${scoreName(h.strokes, hole.par)}</h2>
      <p class="muted">Round: ${toParText(roundToPar())} through ${current.scores.length} ${current.scores.length === 1 ? "hole" : "holes"}</p>
      <button class="btn big" onclick="${last ? "finishRound()" : "nextHole()"}">${last ? "See my round" : `Hole ${current.holes[current.holeIdx + 1].number} →`}</button>
    </div>`;
}

function nextHole() {
  snapshot();
  current.holeIdx++;
  current.hole = newHoleState(current.holes[current.holeIdx]);
  flash = null; picks = {};
  save(KEYS.current, current); render();
}

function finishRound() {
  const par = current.holes.reduce((a, h) => a + h.par, 0);
  const strokes = current.scores.reduce((a, s) => a + s.strokes, 0);
  const fairwayHoles = current.scores.filter(s => s.fairway !== null);
  const round = {
    id: current.id, date: current.date, courseId: current.courseId, courseName: current.courseName,
    holes: current.holes.length, par, strokes, toPar: strokes - par,
    fairways: fairwayHoles.filter(s => s.fairway).length, fairwayChances: fairwayHoles.length,
    gir: current.scores.filter(s => s.gir).length,
    putts: current.putts.reduce((a, b) => a + b, 0),
    penalties: current.shots.filter(s => s.hazard === "water" || s.hazard === "ob").length,
    shots: current.shots, hand: settings.hand
  };
  const rounds = load(KEYS.rounds, []);
  rounds.push(round);
  save(KEYS.rounds, rounds);
  current = null; save(KEYS.current, null);
  go("summary", round.id);
}

// ---------- Round summary ----------
function renderSummary(id) {
  const round = load(KEYS.rounds, []).find(r => r.id === id);
  if (!round) { go("home"); return; }
  const stats = analyzeShots(round.shots, round.hand);
  const tips = coachingFor(stats);
  app.innerHTML = `
    <div class="card center">
      <p class="muted">${esc(round.courseName)} · ${round.holes} holes · ${round.date}</p>
      <div class="bigscore">${round.strokes}</div>
      <h2>${toParText(round.toPar)} <span class="muted">(par ${round.par})</span></h2>
    </div>
    ${statsBlock(round, stats)}
    ${tipsBlock(tips)}
    ${clubTable(stats)}
    <div class="card">
      <h2>Next step</h2>
      <p>Play this course for real, then log your score. The goal is for your course score to get closer to your range score.</p>
      <button class="btn" onclick="go('real')">Log a real round</button>
      <button class="btn ghost" onclick="go('home')">Back to menu</button>
    </div>`;
}

function pct(a, b) { return b ? Math.round(a / b * 100) + "%" : "–"; }

function statsBlock(round, stats) {
  return `
    <div class="statgrid">
      <div><b>${round.fairways}/${round.fairwayChances}</b><span>Fairways</span></div>
      <div><b>${round.gir}/${round.holes}</b><span>Greens in reg.</span></div>
      <div><b>${round.putts}</b><span>Putts</span></div>
      <div><b>${round.penalties}</b><span>Penalties</span></div>
      <div><b>${pct(stats.straight, stats.total)}</b><span>Straight shots</span></div>
      <div><b>${stats.slice}/${stats.hook}</b><span>Slices / hooks</span></div>
    </div>`;
}

function tipsBlock(tips) {
  if (!tips.length) return "";
  return `
    <div class="card">
      <h2>Your coach</h2>
      ${tips.map(t => `
        <div class="tipcard">
          <h3>${esc(t.title)} <span class="muted small">(${esc(t.evidence)})</span></h3>
          <p><b>Likely cause:</b> ${esc(t.cause)}</p>
          <p><b>Try this drill:</b> ${esc(t.drill)}</p>
        </div>`).join("")}
      <p class="muted small">General tips based on common causes, not a lesson from a pro. If a pattern sticks around, a coach can confirm it.</p>
    </div>`;
}

function clubTable(stats) {
  const rows = Object.entries(stats.byClub).sort((a, b) => b[1].total - a[1].total);
  if (!rows.length) return "";
  return `
    <div class="card">
      <h2>Misses by club</h2>
      <table class="tbl">
        <tr><th>Club</th><th>Shots</th><th>Straight</th><th>Slice</th><th>Hook</th></tr>
        ${rows.map(([club, c]) => `<tr><td>${esc(club)}</td><td>${c.total}</td><td>${c.straight}</td><td>${c.slice}</td><td>${c.hook}</td></tr>`).join("")}
      </table>
    </div>`;
}

// ---------- Progress: range vs course ----------
function per18(toPar, holes) { return toPar / holes * 18; }

function renderStats() {
  const rounds = load(KEYS.rounds, []);
  const real = load(KEYS.real, []);
  const allShots = rounds.flatMap(r => r.shots);
  const stats = analyzeShots(allShots, settings.hand);
  const tips = coachingFor(stats);
  const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  const simAvg = avg(rounds.map(r => per18(r.toPar, r.holes)));
  const realAvg = avg(real.map(r => per18(r.score - r.par, r.holes)));
  const gap = simAvg !== null && realAvg !== null ? realAvg - simAvg : null;
  const fmt = v => v === null ? "–" : toParText(Math.round(v * 10) / 10);

  const events = [
    ...rounds.map(r => ({ date: r.date, kind: "range", label: r.courseName, holes: r.holes, toPar: r.toPar, id: r.id })),
    ...real.map(r => ({ date: r.date, kind: "course", label: r.courseName, holes: r.holes, toPar: r.score - r.par, id: r.id }))
  ].sort((a, b) => a.date.localeCompare(b.date));

  app.innerHTML = `
    <div class="card">
      <h2>Range vs course</h2>
      <p class="muted small">Average score vs par, scaled to 18 holes.</p>
      <div class="statgrid three">
        <div><b>${fmt(simAvg)}</b><span>Range rounds (${rounds.length})</span></div>
        <div><b>${fmt(realAvg)}</b><span>Course rounds (${real.length})</span></div>
        <div class="${gap !== null && gap <= 3 ? "goodstat" : ""}"><b>${gap === null ? "–" : (Math.round(gap * 10) / 10)}</b><span>Gap (strokes)</span></div>
      </div>
      ${events.length ? chart(events) : `<p class="muted">Play a range round and log a real round to see your gap.</p>`}
    </div>
    ${stats.total ? tipsBlock(tips) + clubTable(stats) : ""}
    <div class="card">
      <h2>History</h2>
      ${events.length ? `<table class="tbl">
        <tr><th>Date</th><th>Where</th><th>Holes</th><th>Score</th><th></th></tr>
        ${events.slice().reverse().map(e => `<tr>
          <td>${esc(e.date)}</td><td>${e.kind === "range" ? "🎯 Range" : "⛳ Course"} · ${esc(e.label)}</td><td>${e.holes}</td><td>${toParText(e.toPar)}</td>
          <td>${e.kind === "range" ? `<button class="link" onclick="go('summary','${esc(e.id)}')">View</button>` : `<button class="link" onclick="deleteReal('${esc(e.id)}')">Delete</button>`}</td></tr>`).join("")}
      </table>` : `<p class="muted">No rounds yet.</p>`}
    </div>
    <div class="card">
      <h2>Share my results</h2>
      <p class="muted small">Copies a short summary you can text to whoever is collecting results.</p>
      <button class="btn" onclick="copySummary()">Copy summary</button>
      <button class="btn ghost" onclick="go('home')">Back to menu</button>
    </div>`;
}

function chart(events) {
  const w = 320, hgt = 150, pad = 24;
  const vals = events.map(e => per18(e.toPar, e.holes));
  const max = Math.max(10, ...vals.map(v => Math.abs(v)));
  const bw = Math.min(28, (w - pad) / events.length - 4);
  const zeroY = hgt - 20;
  const bars = events.map((e, i) => {
    const v = Math.max(0, vals[i]);
    const bh = v / max * (hgt - 40);
    const x = pad + i * ((w - pad) / events.length) + 2;
    return `<rect x="${x}" y="${zeroY - bh}" width="${bw}" height="${Math.max(bh, 2)}" rx="3" class="${e.kind}"><title>${esc(e.date)} ${e.kind}: ${toParText(e.toPar)}</title></rect>
            <text x="${x + bw / 2}" y="${zeroY - bh - 4}" text-anchor="middle" class="barlabel">${toParText(Math.round(vals[i]))}</text>`;
  }).join("");
  return `
    <svg viewBox="0 0 ${w} ${hgt}" class="chart" role="img" aria-label="Scores over par, range rounds and course rounds over time">
      <line x1="${pad}" y1="${zeroY}" x2="${w}" y2="${zeroY}" class="axis"/>
      <text x="0" y="${zeroY + 4}" class="barlabel">par</text>
      ${bars}
    </svg>
    <div class="legend"><span class="sw range"></span>Range round <span class="sw course"></span>Course round <span class="muted small">(oldest → newest, over par per 18)</span></div>`;
}

function copySummary() {
  const rounds = load(KEYS.rounds, []);
  const real = load(KEYS.real, []);
  const stats = analyzeShots(rounds.flatMap(r => r.shots), settings.hand);
  const lines = [
    "Range to Course results",
    ...rounds.map(r => `Range ${r.date}: ${r.courseName}, ${r.holes} holes, ${r.strokes} (${toParText(r.toPar)}), fairways ${r.fairways}/${r.fairwayChances}, penalties ${r.penalties}`),
    ...real.map(r => `Course ${r.date}: ${r.courseName}, ${r.holes} holes, ${r.score} (${toParText(r.score - r.par)})${r.penalties !== "" && r.penalties !== undefined ? ", penalties " + r.penalties : ""}`),
    `Full shots: ${stats.total}, straight ${pct(stats.straight, stats.total)}, slices ${stats.slice}, hooks ${stats.hook}`
  ];
  const text = lines.join("\n");
  const done = () => { flash = { text: "Copied! Paste it into a text or email.", kind: "good" }; renderStats(); showFlashTop(); };
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
  else fallbackCopy(text, done);
}
function fallbackCopy(text, done) {
  const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); } catch (e) { /* ignore */ }
  ta.remove(); done();
}
function showFlashTop() {
  if (!flash) return;
  const d = document.createElement("div"); d.className = `flash ${flash.kind}`; d.textContent = flash.text;
  app.prepend(d); flash = null;
}

// ---------- Log a real round ----------
function renderReal() {
  const courses = allCourses();
  app.innerHTML = `
    <div class="card">
      <h2>Log a real round</h2>
      <p class="muted small">Your actual score on the course. This is what the range rounds get compared to.</p>
      <label class="field">Date <input type="date" id="rDate" value="${today()}"></label>
      <label class="field">Course
        <select id="rCourse" onchange="fillPar()">
          ${courses.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}
          <option value="other">Other course</option>
        </select>
      </label>
      <label class="field" id="rOtherWrap" hidden>Course name <input id="rOther" maxlength="60"></label>
      <label class="field">Holes played
        <select id="rHoles" onchange="fillPar()"><option value="front">Front 9</option><option value="back">Back 9</option><option value="18" selected>All 18</option></select>
      </label>
      <div class="row">
        <label class="field">Par <input type="number" id="rPar" min="27" max="80"></label>
        <label class="field">Your score <input type="number" id="rScore" min="18" max="200" inputmode="numeric"></label>
      </div>
      <label class="field">Penalty strokes (optional) <input type="number" id="rPen" min="0" max="30" inputmode="numeric"></label>
      <p id="rErr" class="flash bad" hidden></p>
      <button class="btn big" onclick="saveReal()">Save round</button>
      <button class="btn ghost" onclick="go('home')">Cancel</button>
    </div>`;
  fillPar();
}

function fillPar() {
  const id = document.getElementById("rCourse").value;
  const which = document.getElementById("rHoles").value;
  document.getElementById("rOtherWrap").hidden = id !== "other";
  const c = allCourses().find(x => x.id === id);
  const parInput = document.getElementById("rPar");
  if (!c) { parInput.value = which === "18" ? 72 : 36; return; }
  let holes = c.holes;
  if (holes.length === 18 && which === "front") holes = holes.slice(0, 9);
  else if (holes.length === 18 && which === "back") holes = holes.slice(9);
  parInput.value = holes.reduce((a, h) => a + h.par, 0);
}

function saveReal() {
  const id = document.getElementById("rCourse").value;
  const which = document.getElementById("rHoles").value;
  const course = allCourses().find(x => x.id === id);
  const name = id === "other" ? document.getElementById("rOther").value.trim() : course.name;
  const par = parseInt(document.getElementById("rPar").value, 10);
  const score = parseInt(document.getElementById("rScore").value, 10);
  const pen = document.getElementById("rPen").value;
  const holes = which === "18" ? (course ? course.holes.length : 18) : 9;
  const err = document.getElementById("rErr");
  const bad = msg => { err.textContent = msg; err.hidden = false; };
  if (!name) return bad("Enter the course name.");
  if (!par || !score) return bad("Enter both par and your score.");
  if (score < holes) return bad("That score is lower than the number of holes. Double-check it.");
  const real = load(KEYS.real, []);
  real.push({ id: "c" + Date.now(), date: document.getElementById("rDate").value || today(), courseId: id, courseName: name, holes, par, score, penalties: pen === "" ? "" : parseInt(pen, 10) });
  save(KEYS.real, real);
  go("stats");
}

function deleteReal(id) {
  if (!confirmInline("del-" + id)) { renderStats(); showFlashTop(); return; }
  save(KEYS.real, load(KEYS.real, []).filter(r => r.id !== id));
  renderStats();
}

// ---------- My bag ----------
function renderBag() {
  app.innerHTML = `
    <div class="card">
      <h2>My bag</h2>
      <p class="muted small">How far you carry each club on a normal swing. Club picks and results use these numbers.</p>
      <label class="field">I swing
        <select id="hand"><option value="right" ${settings.hand === "right" ? "selected" : ""}>Right-handed</option><option value="left" ${settings.hand === "left" ? "selected" : ""}>Left-handed</option></select>
      </label>
      <table class="tbl bag">
        ${settings.bag.map((c, i) => `<tr><td>${esc(c.club)}</td><td><input type="number" min="20" max="400" value="${c.yards}" id="bag${i}" inputmode="numeric"> yds</td></tr>`).join("")}
      </table>
      <button class="btn big" onclick="saveBag()">Save</button>
      <button class="btn ghost" onclick="resetBag()">Reset to typical distances</button>
    </div>`;
}
function saveBag() {
  settings.hand = document.getElementById("hand").value;
  settings.bag = settings.bag.map((c, i) => {
    const v = parseInt(document.getElementById("bag" + i).value, 10);
    return { club: c.club, yards: v > 0 ? v : c.yards };
  });
  save(KEYS.settings, settings);
  go("home");
}
function resetBag() { settings.bag = DEFAULT_BAG.map(c => ({ ...c })); save(KEYS.settings, settings); renderBag(); }

// ---------- Add your own course ----------
let draftHoles = 9;
function renderCourse() {
  const haz = (id, label) => `<select id="${id}" aria-label="${label}"><option value="">–</option><option value="water">Water</option><option value="ob">OB</option><option value="trees">Trees</option><option value="bunker">Bunker</option></select>`;
  const rows = Array.from({ length: draftHoles }, (_, i) => `
    <tr><td>${i + 1}</td>
      <td><select id="p${i}" aria-label="Par hole ${i + 1}"><option>3</option><option selected>4</option><option>5</option></select></td>
      <td><input type="number" id="y${i}" min="50" max="700" placeholder="yds" inputmode="numeric" aria-label="Yards hole ${i + 1}"></td>
      <td>${haz("l" + i, "Trouble left hole " + (i + 1))}</td><td>${haz("r" + i, "Trouble right hole " + (i + 1))}</td></tr>`).join("");
  const mine = load(KEYS.custom, []);
  app.innerHTML = `
    <div class="card">
      <h2>Add your course</h2>
      <p class="muted small">Copy the par and yardage from your course's scorecard, and mark the main trouble on each hole.</p>
      <label class="field">Course name <input id="cName" maxlength="60" placeholder="e.g. Downriver Golf Course"></label>
      <label class="field">Holes
        <select id="cCount" onchange="draftHoles=parseInt(this.value,10);renderCourse()">
          <option value="9" ${draftHoles === 9 ? "selected" : ""}>9</option><option value="18" ${draftHoles === 18 ? "selected" : ""}>18</option>
        </select>
      </label>
      <div class="scroll"><table class="tbl course">
        <tr><th>#</th><th>Par</th><th>Yards</th><th>Left</th><th>Right</th></tr>${rows}
      </table></div>
      <p id="cErr" class="flash bad" hidden></p>
      <button class="btn big" onclick="saveCourse()">Save course</button>
      <button class="btn ghost" onclick="go('home')">Cancel</button>
    </div>
    ${mine.length ? `<div class="card"><h2>My courses</h2>${mine.map(c => `<div class="row between"><span>${esc(c.name)} · ${c.holes.length} holes</span><button class="link" onclick="deleteCourse('${esc(c.id)}')">Delete</button></div>`).join("")}</div>` : ""}`;
}
function saveCourse() {
  const name = document.getElementById("cName").value.trim();
  const err = document.getElementById("cErr");
  if (!name) { err.textContent = "Give your course a name."; err.hidden = false; return; }
  const holes = [];
  for (let i = 0; i < draftHoles; i++) {
    const par = parseInt(document.getElementById("p" + i).value, 10);
    const yards = parseInt(document.getElementById("y" + i).value, 10);
    if (!yards || yards < 50) { err.textContent = `Enter the yardage for hole ${i + 1}.`; err.hidden = false; return; }
    const tee = {}, l = document.getElementById("l" + i).value, r = document.getElementById("r" + i).value;
    if (l) tee.left = l; if (r) tee.right = r;
    // Trouble beside the fairway usually continues beside the green.
    const green = { ...tee };
    holes.push({ par, yards, tee: par === 3 ? {} : tee, green, tip: "" });
  }
  const mine = load(KEYS.custom, []);
  mine.push({ id: "my-" + Date.now(), name, location: "My course", note: `Added by you · ${holes.length} holes · par ${holes.reduce((a, h) => a + h.par, 0)}`, real: true, holes });
  save(KEYS.custom, mine);
  go("home");
}
function deleteCourse(id) {
  if (!confirmInline("course-" + id)) { renderCourse(); showFlashTop(); return; }
  save(KEYS.custom, load(KEYS.custom, []).filter(c => c.id !== id));
  renderCourse();
}

// ---------- Home Screen tip ----------
const HS_KEY = "rtc_hs_tip_done";
function isInstalled() {
  return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
}
function deviceType() {
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "other";
}
// Short Home Screen steps for iPhone and Android.
function homeScreenSteps() {
  const ios = `<li><b>iPhone:</b> tap <b>Share</b> <span aria-hidden="true">⬆︎</span>, then <b>Add to Home Screen</b></li>`;
  const android = `<li><b>Android:</b> tap <b>⋮</b>, then <b>Add to Home screen</b></li>`;
  // Both phones are always listed; the golfer's own phone goes first.
  const steps = deviceType() === "android" ? android + ios : ios + android;
  return `
    <ul class="hssteps">${steps}</ul>
    <p class="small">Then open Range to Course from the new icon from now on.</p>
    <p class="muted small">iPhone tip: do this before your first round. The icon keeps its own saved rounds.</p>`;
}
function homeScreenTip() {
  if (isInstalled() || load(HS_KEY, false)) return "";
  return `
    <div class="card hstip">
      <h2>📲 Add it to your Home Screen</h2>
      <p class="small">It opens like an app, and your rounds stay saved.</p>
      ${homeScreenSteps()}
      <button class="btn" onclick="save(HS_KEY, true); render()">Got it</button>
    </div>`;
}

// ---------- Backup & restore ----------
function backupData() {
  return {
    app: "range-to-course", version: 1, saved: new Date().toISOString(),
    settings, rounds: load(KEYS.rounds, []), real: load(KEYS.real, []), custom: load(KEYS.custom, []), current: load(KEYS.current, null)
  };
}
function toCode(obj) { return "RTC1:" + btoa(unescape(encodeURIComponent(JSON.stringify(obj)))); }
function fromText(text) {
  text = text.trim();
  const json = text.startsWith("RTC1:") ? decodeURIComponent(escape(atob(text.slice(5).replace(/\s/g, "")))) : text;
  const data = JSON.parse(json);
  if (!data || data.app !== "range-to-course") throw new Error("not a Range to Course backup");
  return data;
}

function renderBackup(note) {
  const rounds = load(KEYS.rounds, []).length, real = load(KEYS.real, []).length, custom = load(KEYS.custom, []).length;
  app.innerHTML = `
    ${note ? `<div class="flash ${note.kind}">${esc(note.text)}</div>` : ""}
    <div class="card">
      <h2>Backup &amp; restore</h2>
      <p class="small">No account needed. Your rounds are saved on this phone. Make a backup every so often, or use one to move your rounds to another phone or browser.</p>
      <p class="muted small">On this phone: ${rounds} range ${rounds === 1 ? "round" : "rounds"}, ${real} course ${real === 1 ? "round" : "rounds"}, ${custom} added ${custom === 1 ? "course" : "courses"}.</p>
      <button class="btn" onclick="downloadBackup()">Save backup file</button>
      <button class="btn ghost" onclick="copyBackup()">Copy backup code</button>
      <p class="muted small">The file goes to your Downloads (or Files on iPhone). The code can be pasted into a text or note to yourself.</p>
    </div>
    <div class="card">
      <h2>Restore</h2>
      <p class="small">Choose a backup file, or paste a backup code. Rounds are added to what's already here; nothing gets deleted.</p>
      <label class="field">Backup file <input type="file" id="bkFile" accept=".json,application/json,text/plain"></label>
      <label class="field">…or paste a backup code <textarea id="bkCode" placeholder="RTC1:..."></textarea></label>
      <button class="btn big" onclick="restoreBackup()">Restore</button>
    </div>
    <div class="card">
      <h2>📲 Add it to your Home Screen</h2>
      ${homeScreenSteps()}
    </div>
    <button class="btn ghost" onclick="go('home')">Back to menu</button>`;
}

function downloadBackup() {
  const blob = new Blob([JSON.stringify(backupData(), null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `range-to-course-backup-${today()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  renderBackup({ text: "Backup file saved. Keep it somewhere you can find it, like Files or your email.", kind: "good" });
}

function copyBackup() {
  const code = toCode(backupData());
  const done = () => renderBackup({ text: "Backup code copied. Paste it into a note or a text to yourself.", kind: "good" });
  if (navigator.clipboard) navigator.clipboard.writeText(code).then(done, () => fallbackCopy(code, done));
  else fallbackCopy(code, done);
}

function mergeById(existing, incoming) {
  const ids = new Set(existing.map(x => x.id));
  const added = (incoming || []).filter(x => x && x.id && !ids.has(x.id));
  return { list: existing.concat(added), added: added.length };
}

function applyBackup(data) {
  const r = mergeById(load(KEYS.rounds, []), data.rounds);
  const c = mergeById(load(KEYS.real, []), data.real);
  const k = mergeById(load(KEYS.custom, []), data.custom);
  save(KEYS.rounds, r.list); save(KEYS.real, c.list); save(KEYS.custom, k.list);
  let bagUpdated = false;
  if (data.settings && Array.isArray(data.settings.bag) && data.settings.bag.length) {
    bagUpdated = true;
    settings = { hand: data.settings.hand === "left" ? "left" : "right", bag: data.settings.bag };
    save(KEYS.settings, settings);
  }
  let resumed = false;
  if (!current && data.current && data.current.holes) { current = data.current; save(KEYS.current, current); resumed = true; }
  return `Restored: ${r.added} range ${r.added === 1 ? "round" : "rounds"}, ${c.added} course ${c.added === 1 ? "round" : "rounds"}, ${k.added} ${k.added === 1 ? "course" : "courses"}${resumed ? ", and your round in progress" : ""}.${bagUpdated ? " Your club distances came over too." : ""}`;
}

function restoreBackup() {
  const file = document.getElementById("bkFile").files[0];
  const code = document.getElementById("bkCode").value;
  const finish = text => {
    try { renderBackup({ text: applyBackup(fromText(text)), kind: "good" }); }
    catch (e) { renderBackup({ text: "That doesn't look like a Range to Course backup. Check that you copied the whole code or picked the right file.", kind: "bad" }); }
  };
  if (file) { const fr = new FileReader(); fr.onload = () => finish(String(fr.result)); fr.readAsText(file); }
  else if (code.trim()) finish(code);
  else renderBackup({ text: "Choose a backup file or paste a backup code first.", kind: "warn" });
}

// ---------- Router ----------
function render() {
  const [screen, arg] = (location.hash.slice(1) || "home").split("/");
  const views = { home: renderHome, play: renderPlay, summary: () => renderSummary(arg), stats: renderStats, real: renderReal, bag: renderBag, course: renderCourse, backup: () => renderBackup() };
  (views[screen] || renderHome)();
  if (screen !== "play") showFlashTop();
}
window.addEventListener("hashchange", () => { picks = {}; render(); window.scrollTo(0, 0); });
render();
