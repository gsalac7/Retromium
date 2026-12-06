// Starwell cart code, part 4: the main loop, the title screen, and drawing the world.

export const MAIN = String.raw`
// =============================================================
//  PART 11: THE MAIN LOOP
//  mode is "title", "field" (walking around) or "battle".
// =============================================================
let mode = "title";
let titleSel = 0, titleT = 0;

function init() {
  decodePics();
  mode = "title";
  song(SONGS.title);
}

function update() {
  if (mode === "title") return updateTitle();
  if (mode === "battle") return updateBattle();
  G.time++;
  animateWater();
  if (banner && banner.t > 0) banner.t--;
  if (flashT) flashT--;
  for (const a of actors) { if (a.emote && --a.emote.t <= 0) a.emote = null; }
  if (stack.length) stack[stack.length - 1].update();
  else if (box.open) updateBox();
  if (script && !stack.length && mode === "field") stepScript();
  else if (!script && !box.open && !stack.length) playerControl();
  for (const a of actors) { if (!script && !box.open) wander(a); stepActor(a); }
  for (const t of things) { t.px += clamp(t.x * 16 - t.px, -2, 2); t.py += clamp(t.y * 16 - t.py, -2, 2); if (t.glow) t.glow--; }
  moveCamera(false);
}

function draw() {
  if (mode === "title") return drawTitle();
  if (mode === "battle") { camera(0, 0); drawBattle(); drawFade(); return; }
  if (curtain) { drawCurtain(); drawFade(); return; }
  drawField();
  for (const s of stack) s.draw();
  drawFade();
}

// Fades and flashes are a dither pattern drawn over everything.
function drawFade() {
  camera(0, 0);
  if (fadeLevel > 0) for (let y = 0; y < 144; y++) for (let x = 0; x < 160; x++) if (BAYER[(y & 3) * 4 + (x & 3)] < fadeLevel) pset(x, y, 0);
  if (flashT > 0) for (let y = 0; y < 144; y++) for (let x = (y + flashT) & 1; x < 160; x += 2) pset(x, y, 5);
}

// =============================================================
//  PART 12: THE TITLE SCREEN
// =============================================================
function updateTitle() {
  titleT++;
  const saved = load("game");
  const n = saved ? 2 : 1;
  if (btnp("up") || btnp("down")) { titleSel = (titleSel + 1) % n; sfx(SFX.move); }
  if (titleT > 30 && (btnp("a") || btnp("start"))) {
    sfx(SFX.ok);
    mode = "field";
    stack.length = 0; box.open = false; script = null; fadeLevel = 16;
    if (titleSel === 1 && saved) {
      G = saved;
      loadArea(G.area, G.x, G.y, G.dir);
      run(fadeIn());
    } else {
      newGame();
      loadArea("loft", 2, 3, 0);
      run(prologue());
    }
  }
}
function drawTitle() {
  const t = titleT;
  camera(0, 0);
  cls(0);
  band(0, 50, 22, 18);
  band(50, 84, 18, 23);
  // stars that twinkle, and a few that fall
  for (let i = 0; i < 40; i++) {
    const x = (i * 97) % 160, y = (i * 53) % 70;
    if ((t + i * 13) % 90 < 80) pset(x, y, i % 5 ? 4 : 13);
  }
  const fall = (t * 1.5) % 240;
  if (fall < 40) { const x = 120 - fall, y = 6 + fall * 0.6; line(x, y, x + 6, y - 4, 13); pset(x, y, 5); }
  // the sea, with the lighthouse's reflection breaking up in it
  rectfill(0, 84, 160, 60, 18);
  for (let y = 86; y < 144; y += 3) {
    const w = 3 + (y - 84) / 6, x = 118 + Math.sin(t / 15 + y) * 2;
    line(x - w, y, x + w, y, y < 110 ? 12 : 20);
  }
  for (let i = 0; i < 20; i++) { const x = (i * 41 + (t >> 2)) % 170 - 5, y = 90 + (i * 17) % 50; line(x, y, x + 4, y, 19); }
  // cliffs and the lighthouse
  for (let x = 90; x < 160; x++) { const h = 12 + Math.sin(x / 9) * 3 + (x > 140 ? (x - 140) / 2 : 0); line(x, 84 - h, x, 84, 1); pset(x, 84 - h, 2); }
  drawLighthouse(110, 36, true, t);
  // the name
  const title = "STARWELL";
  for (let i = 0; i < title.length; i++) {
    const ch = title[i], y = 20 + Math.round(Math.sin(t / 20 + i * 0.6) * 1.5);
    print(ch, 14 + i * 9 - 1, y + 1, 22, 2);
    print(ch, 14 + i * 9, y, i === 4 ? 13 : 12, 2);
  }
  print("A STORY OF VAEL", 22, 36, 25);
  const saved = load("game");
  const items = saved ? ["NEW GAME", "CONTINUE"] : ["NEW GAME"];
  items.forEach((s, i) => {
    print(s, 30, 104 + i * 10, titleSel === i ? 12 : 4);
    if (titleSel === i) pointer(22, 103 + i * 10);
  });
  if (saved) print("CHAPTER " + saved.chapter, 30, 124, 3);
  print("{A} START", 8, 136, 2);
}

// The lighthouse, drawn with rectangles. lit: is its lamp burning?
function drawLighthouse(x, y, lit, t) {
  for (let j = 0; j < 44; j++) {          // a tower, wider at the bottom
    const w = 6 + j / 7, stripe = Math.floor((j + 4) / 8) % 2;
    line(x + 8 - w, y + 12 + j, x + 8 + w, y + 12 + j, stripe ? 7 : 4);
    pset(x + 8 - w, y + 12 + j, 0); pset(x + 8 + w, y + 12 + j, 0);
    pset(x + 8 + w - 1, y + 12 + j, stripe ? 6 : 3);
  }
  rectfill(x + 2, y + 8, 13, 5, 0);         // the gallery
  rectfill(x + 3, y + 2, 11, 7, 0);         // the lamp room
  rectfill(x + 4, y + 3, 9, 5, lit ? ((t >> 3) & 1 ? 13 : 12) : 1);
  line(x + 6, y + 3, x + 6, y + 7, 0); line(x + 10, y + 3, x + 10, y + 7, 0);
  rectfill(x + 4, y, 9, 2, 6); pset(x + 8, y - 1, 0);
  rectfill(x + 1, y + 10, 15, 2, 6);
  rectfill(x + 6, y + 47, 5, 9, 26);        // the door
  if (lit && t !== undefined) {             // a beam sweeping round
    const ang = Math.sin(t / 50);
    for (let i = 8; i < 70; i += 2) {
      const bx = x + 8 + ang * i * 1.6, by = y + 5 + Math.abs(ang) * i * 0.05;
      if (dith(bx, by + i, 0.7 - i / 120)) pset(bx, by, 13);
      if (dith(bx, by + 1, 0.5 - i / 140)) pset(bx, by + 1, 13);
    }
  }
}

// =============================================================
//  PART 13: DRAWING THE WORLD
// =============================================================
// The water's two lightest colors swap every 24 frames: waves that shimmer.
function animateWater() {
  const w = area.water;
  const k = (frame() / 24) & 1;
  setpal(2, 2, k ? w[3] : w[2]);
  setpal(2, 3, k ? w[2] : w[3]);
}

function moveCamera(snap) {
  const aw = area.w * 16, ah = area.h * 16;
  const fx = camFocus ? camFocus.x : me.px + 8, fy = camFocus ? camFocus.y : me.py + 8;
  let tx = aw <= 160 ? (aw - 160) / 2 : clamp(fx - 80, 0, aw - 160);
  let ty = ah <= 144 ? (ah - 144) / 2 : clamp(fy - 72, 0, ah - 144);
  if (snap || !camFocus) { camX = tx; camY = ty; }
  else { camX += (tx - camX) * 0.1; camY += (ty - camY) * 0.1; }
  camX = Math.round(camX); camY = Math.round(camY);
}

function drawField() {
  cls(0);
  camera(camX, camY);
  map(0, 0, 0, 0, area.w * 2, area.h * 2, { opaque: true });
  drawShore();
  map(0, 0, 0, 0, area.w * 2, area.h * 2, { layer: "top" });
  if (area.paint) area.paint();
  for (const t of things) drawThing(t);
  // people: the ones further down the screen are drawn last, so they're in front
  // (on the same row, the leader goes last so they're never hidden behind a follower)
  const rank = (a) => (a === me ? 2 : a.party ? 1 : 0);
  const list = actors.filter((a) => a.show).sort((a, b) => a.py - b.py || rank(a) - rank(b));
  for (const a of list) shadow(a.px + 3, a.py + 15, 11);
  for (const a of list) {
    if (a.ghostly) drawPerson(a.walk, a.look, a.px, a.py - Math.round(Math.sin(frame() / 15) * 2), a.dir, 0, { cut: a.cut !== undefined ? a.cut : 0.25 + Math.sin(frame() / 20) * 0.1 });
    else drawPerson(a.walk, a.look, a.px, a.py, a.dir, stepFrame(a));
  }
  if (area.paintOver) area.paintOver();
  for (const a of list) if (a.emote) drawEmote(a);
  camera(0, 0);
  if (area.dark) darkness();
  if (banner && banner.t > 0 && !box.open) {
    const w = textw(banner.text) + 12, k = Math.min(1, banner.t / 20, (150 - banner.t) / 10);
    panel(4, -14 + Math.round(18 * k), w, 13, 22);
    print(banner.text, 10, -10 + Math.round(18 * k), 13);
  }
  if (area.hint && !flag("hint_" + area.id) && !box.open && !script) {
    panel(2, 128, 156, 14, 22);
    center(area.hint, 132, 5);
    if (btnp("a") || btnp("start")) setFlag("hint_" + area.id);
  }
  if (box.open) drawBox();
}

// White foam where the water meets the land, drawn by code so no extra tiles are needed.
function drawShore() {
  const x0 = Math.max(0, Math.floor(camX / 16)), x1 = Math.min(area.w, x0 + 11);
  const y0 = Math.max(0, Math.floor(camY / 16)), y1 = Math.min(area.h, y0 + 10);
  const t = frame() >> 4;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (tileAt(x, y) !== "~") continue;
    const land = (dx, dy) => { const c = tileAt(x + dx, y + dy); return x + dx >= 0 && x + dx < area.w && y + dy >= 0 && y + dy < area.h && c !== "~" && c !== "=" && c !== "["; };
    const px = x * 16, py = y * 16;
    if (land(0, -1)) for (let i = 0; i < 16; i++) { pset(px + i, py, 5); if ((i + t) % 4) pset(px + i, py + 1, 21); if ((i + t) % 5 === 0) pset(px + i, py + 2, 21); }
    if (land(0, 1)) for (let i = 0; i < 16; i++) { pset(px + i, py + 15, 21); if ((i + t) % 3 === 0) pset(px + i, py + 14, 21); }
    if (land(-1, 0)) for (let i = 0; i < 16; i++) { pset(px, py + i, 5); if ((i + t) % 4) pset(px + 1, py + i, 21); }
    if (land(1, 0)) for (let i = 0; i < 16; i++) { pset(px + 15, py + i, 5); if ((i + t) % 4) pset(px + 14, py + i, 21); }
  }
}

function drawThing(t) {
  const x = t.px, y = t.py;
  if (t.kind === "chest") drawPic(flag(t.id) ? "chest_open" : "chest", x, y, [0, 26, 11, 12, 22, 0]);
  else if (t.kind === "save") {
    const b = Math.round(Math.sin(frame() / 15) * 2);
    for (let r = 0; r < 3; r++) if (((frame() >> 3) + r) % 3 === 0) circ(x + 8, y + 9, 7 + r * 2 + (t.glow ? 4 : 0), 24);
    drawPic("crystal", x, y - 2 + b, [0, 22, 23, 24, 25]);
    shadow(x + 4, y + 14, 8);
  } else if (t.kind === "rock") {
    spr(TILES.K.n, x, y, { w: 2, h: 2 });
  } else if (t.kind === "plate") {
    const on = things.some((r) => r.kind === "rock" && r.x === t.x && r.y === t.y);
    circfill(x + 8, y + 8, 6, 0); circfill(x + 8, y + 8, 5, on ? 21 : 19); circ(x + 8, y + 8, 3, on ? 5 : 20);
  } else if (t.kind === "gate") {
    if (t.open()) return;
    for (let i = 0; i < 4; i++) { rectfill(x + 1 + i * 4, y, 3, 16, 3); line(x + 1 + i * 4, y, x + 1 + i * 4, y + 15, 4); }
    rectfill(x, y + 3, 16, 2, 2); rectfill(x, y + 11, 16, 2, 2);
  } else if (t.kind === "lamp") {
    spr(TILES.l.n, x, y, { w: 2, h: 2 });
    if (!t.lit()) return;
    const f = (frame() >> 2) & 1;
    rectfill(x + 6, y + 3, 4, 3, f ? 12 : 13);
    pset(x + 7 + f, y + 2, 13);
    for (let i = 0; i < 6; i++) { const a = i + frame() / 30; if (dith(x + i * 3, y, 0.5)) pset(x + 8 + Math.cos(a) * 9, y + 5 + Math.sin(a) * 7, 13); }
  } else if (t.kind === "carving") {
    if ((frame() >> 5) & 1 && !flag("knowName")) pset(x + 8, y + 6, 21);
  }
}
function drawEmote(a) {
  const x = a.px + 8, y = a.py - 10 - ((frame() >> 3) & 1);
  const w = textw(a.emote.text) + 6;
  rectfill(x - w / 2, y - 4, w, 9, 5);
  rect(x - w / 2, y - 4, w, 9, 0);
  pset(x, y + 5, 0); pset(x - 1, y + 5, 5);
  print(a.emote.text, x - w / 2 + 3, y - 2, a.emote.text === "!" ? 8 : 0);
}

// Dark places: everything far from a light is darkened a step, then two, then black.
// The ring between is dithered, so light fades instead of stopping at a hard edge.
function darkness() {
  const lights = [{ x: me.px + 8 - camX, y: me.py + 8 - camY, r: flag("lantern") ? 46 : 26 }];
  for (const t of things) if (t.kind === "save" || t.kind === "carving") lights.push({ x: t.px + 8 - camX, y: t.py + 8 - camY, r: 24 });
  for (let y = 0; y < 144; y++) {
    for (let x = 0; x < 160; x++) {
      let best = 9;
      for (const l of lights) { const dx = x - l.x, dy = y - l.y, d = Math.sqrt(dx * dx + dy * dy) / l.r; if (d < best) best = d; }
      if (best < 0.65) continue;
      const c = pget(x, y);
      if (best > 1.25 || (best > 1 && dith(x, y, (best - 1) * 4))) pset(x, y, 0);
      else if (best > 0.65 && dith(x, y, (best - 0.65) * 3)) pset(x, y, DARKER[DARKER[c]]);
      else pset(x, y, DARKER[c]);
    }
  }
}

// Black screen with words: the prologue and chapter cards.
function drawCurtain() {
  cls(0);
  const c = curtain;
  c.lines.forEach((l, i) => {
    const y = 72 - c.lines.length * 6 + i * 12;
    const big = l.startsWith("#");
    const text = big ? l.slice(1) : l;
    if (big) { print(text, 80 - textw(text, 2) / 2, y - 3, 12, 2); }
    else center(text, y, i * 20 < c.t ? 5 : 1);
  });
}
`;
