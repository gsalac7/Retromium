// Starwell cart code, part 3: battles.

export const BATTLE = String.raw`
// =============================================================
//  PART 9: BATTLES
//  Turn order: every fighter has a "wait" number (ct). The one with
//  the lowest wait acts, then waits again: 1000 / (speed + 4). So a
//  fast fighter can act twice before a slow one acts once. The strip
//  at the top of the screen shows who's next. Hitting a WEAK spot (or
//  a PIN SHOT) pushes a foe's turn back, which you can see there too.
// =============================================================
let B = null;             // the battle going on right now
let lastResult = "win";

// heroes: top-left of each picture. Two heroes stand lower and further apart than four.
const HERO_SPOTS = [[[120, 42]], [[114, 36], [132, 56]], [[112, 30], [132, 44], [116, 58], [134, 70]]];
const heroSpot = (i, n) => HERO_SPOTS[n <= 2 ? n - 1 : 2][i];
// foes: [center x, feet y] for 1, 2, 3 or 4 of them
const FOE_SPOTS = [
  [[46, 80]],
  [[30, 66], [64, 86]],
  [[24, 58], [62, 66], [32, 92]],
  [[22, 54], [60, 58], [26, 90], [64, 92]],
];
const EXTRA_SPOTS = [[12, 60], [80, 62], [14, 92], [82, 94]];   // for foes called mid-fight
// when each effect lands (hit) and ends (end), in frames
const FX = {
  strike: [14, 32], flare: [26, 46], arrow: [20, 36], volley: [26, 48], sweep: [28, 52],
  heal: [20, 42], survey: [18, 34], mark: [18, 34], bump: [12, 28], chill: [20, 38],
  shell: [14, 30], fog: [22, 40], lull: [22, 40], clutch: [22, 44], wave: [30, 54],
  summon: [30, 56], item: [16, 34], bomb: [28, 50], name: [60, 120], guard: [8, 20],
};

function* battle(group, o) {
  startBattle(group, o || {});
  while (mode === "battle") yield;
  return lastResult;
}

function heroFighter(id, i) {
  const s = stats(id), h = G.heroes[id], H2 = HEROES[id];
  return {
    side: "hero", id, name: H2.name, look: LOOK[H2.look], hit: H2.hit, weapon: H2.weapon,
    hp: h.hp, mhp: s.hp, mp: h.mp, mmp: s.mp, atk: s.atk, def: s.def, mag: s.mag, spd: s.spd,
    crit: s.crit, ward: s.ward, weak: [], resist: [], st: {},
    x: heroSpot(i, Math.min(4, G.party.length))[0], y: heroSpot(i, Math.min(4, G.party.length))[1], ox: 0, oy: 0, ct: 0, flashT: 0, shakeT: 0, dead: h.hp <= 0,
  };
}
function foeFighter(key, cx, feet, tag) {
  const F = FOES[key], a = ART[F.pic] || ART[F.pic + "_a"];   // animated foes have frames _a and _b
  G.seen[key] = true;
  return {
    side: "foe", key, name: F.name + (tag ? " " + tag : ""), pic: F.pic, look: FOE_LOOKS[F.look],
    hp: F.hp, mhp: F.hp, mp: 0, mmp: 0, atk: F.atk, def: F.def, mag: F.mag, spd: F.spd, crit: 3,
    weak: F.weak || [], resist: F.resist || [], ward: [], st: {}, boss: F.boss, flies: F.flies,
    x: cx - a.w / 2, y: feet - a.h, w: a.w, h: a.h, ox: 0, oy: 0, ct: 0, flashT: 0, shakeT: 0,
    dead: false, fade: 0, known: false, stolen: [], phase: 1,
  };
}

function startBattle(group, o) {
  const keys = GROUPS[group] || group;
  const spots = FOE_SPOTS[keys.length - 1];
  const count = {};
  keys.forEach((k) => (count[k] = (count[k] || 0) + 1));
  const seenN = {};
  B = {
    o, group, t: 0, phase: "intro", bg: o.bg || "road", boss: keys.some((k) => FOES[k].boss),
    heroes: G.party.slice(0, 4).map(heroFighter),
    foes: keys.map((k, i) => {
      seenN[k] = (seenN[k] || 0) + 1;
      return foeFighter(k, spots[i][0], spots[i][1], count[k] > 1 ? "ABCD"[seenN[k] - 1] : "");
    }),
    pops: [], msgs: (o.intro || []).slice(), act: null, menu: null, wait: 0,
    backup: JSON.stringify(G),
  };
  // everyone starts part-way through their wait, so the order isn't always the same
  for (const f of everyone()) f.ct = delay(f) * (0.4 + rnd(0.6));
  mode = "battle";
  song(B.boss ? SONGS.boss : SONGS.battle);
  sfx(SFX.encounter);
}
const everyone = () => B.heroes.concat(B.foes);
const alive = (list) => list.filter((f) => !f.dead);
const delay = (f) => 1000 / (f.spd + 4);
const enemiesOf = (f) => (f.side === "hero" ? B.foes : B.heroes);
const friendsOf = (f) => (f.side === "hero" ? B.heroes : B.foes);

// Who acts next: the lowest wait. Everyone's wait goes down by that much.
function nextFighter() {
  const list = alive(everyone());
  let best = list[0];
  for (const f of list) if (f.ct < best.ct - 0.001) best = f;
  const m = best.ct;
  for (const f of list) f.ct -= m;
  return best;
}
// The next few turns, worked out on copies, for the strip at the top.
function turnOrder(n) {
  // whoever is acting now will wait a full turn once they're done
  const list = alive(everyone()).map((f) => ({ f, ct: f === B.turn && (B.phase === "menu" || B.phase === "act") ? delay(f) : f.ct }));
  const out = [];
  if (!list.length) return out;
  for (let i = 0; i < n; i++) {
    let best = list[0];
    for (const e of list) if (e.ct < best.ct - 0.001) best = e;
    out.push(best.f);
    const m = best.ct;
    for (const e of list) e.ct -= m;
    best.ct = delay(best.f);
  }
  return out;
}

function updateBattle() {
  B.t++;
  if (flashT) flashT--;
  for (const f of everyone()) {
    if (f.flashT) f.flashT--;
    if (f.shakeT) f.shakeT--;
    if (f.dead && f.side === "foe" && f.fade < 1) f.fade = Math.min(1, f.fade + 0.03);
  }
  B.pops = B.pops.filter((p) => ++p.t < 50);
  if (B.wait > 0) { B.wait--; return; }
  // messages (story lines, "learned a skill") wait for A
  if (B.msgs.length) {
    if (!B.msgT) B.msgT = 0;
    if (++B.msgT > 12 && btnp("a")) { B.msgs.shift(); B.msgT = 0; sfx(SFX.ok); }
    return;
  }
  if (B.phase === "intro") { if (B.t > 36) B.phase = "next"; return; }
  if (B.phase === "next") return nextTurn();
  if (B.phase === "menu") return updateCommand();
  if (B.phase === "act") return updateAct();
  if (B.phase === "win") return updateWin();
  if (B.phase === "lose") return updateLose();
  if (B.phase === "flee") { if (B.t - B.fledAt > 30) endBattle("run"); return; }
}

function nextTurn() {
  if (!alive(B.foes).length) return winBattle();
  if (!alive(B.heroes).length) { B.phase = "lose"; B.loseT = 0; B.pick = 0; song(); sfx(SFX.lose); return; }
  if (bossEvents()) return;
  const f = nextFighter();
  B.turn = f;
  // start-of-turn effects
  f.knocked = false;
  delete f.st.guard;
  if (f.st.poison) {
    const d = Math.max(1, Math.floor(f.mhp * 0.07));
    hurt(f, d, 16);
    if (--f.st.poison <= 0) delete f.st.poison;
    if (f.dead) { f.ct = delay(f); B.wait = 30; return; }
  }
  if (f.st.sleep) {
    pop(f, "ZZZ", 21);
    if (--f.st.sleep <= 0) delete f.st.sleep;
    f.ct = delay(f);
    B.wait = 34;
    return;
  }
  if (f.side === "hero") openCommand(f);
  else foeTurn(f);
}

// ---------- the hero's command menu ----------
const COMMANDS = ["FIGHT", "SKILL", "ITEM", "GUARD", "RUN"];
function openCommand(f) {
  B.phase = "menu";
  B.banner = null;
  B.menu = { level: "cmd", sel: B.lastCmd || 0, who: f };
  sfx(SFX.turn);
}
function battleItems() { return Object.keys(G.items).filter((k) => G.items[k] > 0 && !ITEMS[k].key); }
function updateCommand() {
  const m = B.menu, f = m.who;
  if (m.level === "cmd") {
    if (btnp("up")) { m.sel = (m.sel + 4) % 5; sfx(SFX.move); }
    if (btnp("down")) { m.sel = (m.sel + 1) % 5; sfx(SFX.move); }
    if (!btnp("a")) return;
    B.lastCmd = m.sel;
    const c = COMMANDS[m.sel];
    if (c === "FIGHT") return chooseTarget(SKILLS.attack, "attack");
    if (c === "SKILL") {
      if (f.st.fog) { sfx(SFX.no); pop(f, "FOGGED", 3); return; }
      m.level = "skill"; m.list = skillsOf(f.id).concat(canName(f) ? ["name"] : []); m.i = 0; sfx(SFX.ok); return;
    }
    if (c === "ITEM") { m.level = "item"; m.list = battleItems(); m.i = 0; sfx(SFX.ok); return; }
    if (c === "GUARD") { sfx(SFX.ok); return startAct(f, { name: "GUARD", kind: "guard", aim: "self", fx: "guard", quick: true }, [f]); }
    if (c === "RUN") return tryRun(f);
    return;
  }
  if (m.level === "skill" || m.level === "item") {
    const n = m.list.length;
    if (btnp("b")) { m.level = "cmd"; sfx(SFX.back); return; }
    if (!n) return;
    if (btnp("up")) { m.i = (m.i + n - 1) % n; sfx(SFX.move); }
    if (btnp("down")) { m.i = (m.i + 1) % n; sfx(SFX.move); }
    if (!btnp("a")) return;
    const k = m.list[m.i];
    if (!k) return;
    if (m.level === "skill") {
      const sk = SKILLS[k];
      if (f.mp < sk.mp) { sfx(SFX.no); pop(f, "NO MP", 21); return; }
      return chooseTarget(sk, k);
    }
    return chooseTarget(Object.assign({ kind: "item", fx: ITEMS[k].use === "bomb" ? "bomb" : "item" }, ITEMS[k]), k, true);
  }
  if (m.level === "target") {
    const list = m.targets;
    if (btnp("b")) { m.level = m.back; sfx(SFX.back); return; }
    if (!m.all) {
      if (btnp("up") || btnp("left")) { m.t = (m.t + list.length - 1) % list.length; sfx(SFX.move); }
      if (btnp("down") || btnp("right")) { m.t = (m.t + 1) % list.length; sfx(SFX.move); }
    }
    if (btnp("a")) {
      const targets = m.all ? list : [list[m.t]];
      if (m.isItem) take(m.key);
      else f.mp -= m.move.mp || 0;
      sfx(SFX.ok);
      startAct(f, m.move, targets, m.key);
    }
  }
}
// Pick who to aim at. "foe" picks one foe; "foes" means all of them.
function chooseTarget(move, key, isItem) {
  const m = B.menu, f = m.who;
  const aim = move.aim || "foe";
  let list;
  if (aim === "foe" || aim === "foes") list = alive(enemiesOf(f));
  else if (aim === "self") list = [f];
  else if (move.use === "revive" || move.kind === "revive") list = friendsOf(f).filter((x) => x.dead);
  else list = alive(friendsOf(f));
  if (!list.length) { sfx(SFX.no); return; }
  sfx(SFX.ok);
  m.back = m.level;
  m.level = "target";
  m.targets = list;
  m.t = Math.max(0, list.indexOf(B.lastTarget));
  if (aim === "ally" && list.length > 1 && !list.includes(B.lastTarget)) {
    // healing: point at whoever is hurt the most
    m.t = list.reduce((bi, x, i) => (x.hp / x.mhp < list[bi].hp / list[bi].mhp ? i : bi), 0);
  }
  m.all = aim === "foes" || aim === "allies";
  m.move = move; m.key = key; m.isItem = !!isItem;
}
function tryRun(f) {
  if (B.boss || B.o.noRun) { sfx(SFX.no); pop(f, "NO ESCAPE", 8); return; }
  const mine = alive(B.heroes).reduce((s, h) => s + h.spd, 0) / alive(B.heroes).length;
  const theirs = alive(B.foes).reduce((s, h) => s + h.spd, 0) / alive(B.foes).length;
  if (rnd() < clamp(0.55 + (mine - theirs) * 0.04, 0.3, 0.95)) {
    sfx(SFX.run); B.phase = "flee"; B.fledAt = B.t; B.menu = null; return;
  }
  pop(f, "CAN'T GET AWAY", 3);
  f.ct = delay(f);
  B.menu = null;
  B.phase = "next";
  B.wait = 30;
}

// ---------- the foes think ----------
function foeTurn(f) {
  const F = FOES[f.key];
  let moves = F.moves.slice();
  if (BOSS[f.key]) moves = BOSS[f.key].moves(f);
  const heroes = alive(B.heroes);
  // drop moves that make no sense right now
  moves = moves.filter(([k]) => {
    const mv = MOVES[k];
    if (k === "snatch") return battleItems().length > 0;
    if (mv.status === "shell") return !f.st.shell;
    if (mv.kind === "magic" && f.st.fog) return false;
    if (k === "summon") return alive(B.foes).length < 3;
    return true;
  });
  if (!moves.length) moves = [["bump", 1]];
  let total = moves.reduce((s, m) => s + m[1], 0), r = rnd(total), pick = moves[0][0];
  for (const [k, w] of moves) { r -= w; if (r < 0) { pick = k; break; } }
  const mv = MOVES[pick];
  let targets;
  if (mv.aim === "self") targets = [f];
  else if (mv.aim === "foes") targets = heroes;
  else {
    // sleepers and status: pick someone who doesn't have it yet
    let pool = mv.status ? heroes.filter((h) => !h.st[mv.status]) : heroes;
    if (!pool.length) pool = heroes;
    targets = [pool[rndi(pool.length)]];
  }
  startAct(f, mv, targets, pick);
}

// ---------- acting: a little timeline ----------
function startAct(user, move, targets, key) {
  const fx = FX[move.fx] || FX.strike;
  B.act = { user, move, targets, key, t: 0, hit: fx[0], end: fx[1] };
  B.phase = "act";
  B.menu = null;
  if (targets.length === 1 && targets[0] !== user) B.lastTarget = targets[0];
  if (move.name && move !== SKILLS.attack) B.banner = { text: move.name, t: 60, side: user.side };
}
function updateAct() {
  const a = B.act, u = a.user;
  a.t++;
  const dir = u.side === "hero" ? -1 : 1;
  // step forward, strike, step back
  const k = a.t < a.hit ? a.t / a.hit : Math.max(0, 1 - (a.t - a.hit) / 10);
  u.ox = dir * Math.round(10 * Math.sin(Math.min(1, k) * PI / 2));
  if (a.move.kind === "guard" || a.move.kind === "status" && a.move.aim === "self") u.ox = 0;
  if (a.t === a.hit - 6 && (a.move.kind === "hit" || a.move.fx === "bump")) sfx(SFX.swing);
  if (a.t === a.hit) resolve(a);
  if (a.t >= a.end) {
    u.ox = 0;
    if (a.move.kind !== "name") u.ct = delay(u) * (a.move.quick ? 0.5 : 1);
    // statuses run out at the end of your own turn
    for (const s of ["fog", "mark", "shell"]) if (u.st[s] && --u.st[s] <= 0) delete u.st[s];
    B.act = null;
    B.phase = "next";
    B.wait = 8;
  }
}

// ---------- what an action does ----------
function resolve(a) {
  const u = a.user, mv = a.move;
  if (mv.kind === "guard") { u.st.guard = 1; u.mp = Math.min(u.mmp, u.mp + Math.ceil(u.mmp * 0.08)); pop(u, "GUARD", 20); sfx(SFX.shell); return; }
  if (mv.kind === "summon") return summon(u);
  if (mv.kind === "name") return sayName(u, a.targets[0]);
  for (const t of a.targets) {
    if (t.dead && mv.kind !== "revive" && mv.use !== "revive") continue;
    if (mv.kind === "hit" || mv.kind === "magic" || mv.use === "bomb") strike(u, t, mv);
    else if (mv.kind === "heal") heal(t, mv.pow + u.mag);
    else if (mv.kind === "revive" || mv.use === "revive") revive(t, mv.pow);
    else if (mv.use === "heal") heal(t, mv.pow);
    else if (mv.use === "mp") { t.mp = Math.min(t.mmp, t.mp + mv.pow); pop(t, "+" + mv.pow + " MP", 21); sfx(SFX.heal); }
    else if (mv.use === "cure") { for (const s of ["poison", "sleep", "fog"]) delete t.st[s]; pop(t, "CURED", 16); sfx(SFX.heal); }
    else if (mv.kind === "status") inflict(t, mv.status, mv.chance);
    else if (mv.kind === "survey") { t.known = true; sfx(SFX.survey); pop(t, t.weak.length ? "WEAK: " + t.weak.join(" ").toUpperCase() : "NO WEAK SPOT", 12); }
    else if (mv.kind === "steal") steal(u, t);
  }
}

// The damage rule. Plain numbers, so you can tune them.
function strike(u, t, mv) {
  const magic = mv.kind === "magic";
  const elem = mv.elem || (mv === SKILLS.attack && u.hit) || (mv.kind === "hit" && u.side === "hero" ? u.hit : null);
  let d = mv.use === "bomb" ? mv.pow : magic ? u.mag * mv.pow / 10 * 1.4 - t.def * 0.3 : u.atk * mv.pow / 10 * 1.4 - t.def * 0.55;
  d *= 0.9 + rnd(0.2);
  let crit = false;
  if (!magic && mv.use !== "bomb" && rnd(100) < u.crit) { crit = true; d *= 1.5; }
  const weak = elem && t.weak.includes(elem), resist = elem && t.resist.includes(elem);
  if (weak) d *= 1.5;
  if (resist) d *= 0.5;
  if (t.st.mark) d *= 1.4;
  if (t.st.guard) d *= 0.5;
  if (t.st.shell) d *= 0.6;
  d = Math.max(1, Math.round(d));
  hurt(t, d, crit ? 12 : 5);
  if (crit) pop(t, "CRITICAL", 12, -8);
  if (weak) {
    pop(t, "WEAK!", 8, -8);
    t.known = true;
    knock(t, 0.6, "KNOCKED BACK", 9);
    sfx(SFX.weak);
  } else if (resist) pop(t, "RESIST", 3, -8);
  if (mv.delay) knock(t, mv.delay, "PINNED", 20);
  if (mv.status && !t.dead && rnd() < mv.chance) inflict(t, mv.status, 1);
  if (t.st.sleep && !t.dead) { delete t.st.sleep; pop(t, "WOKE UP", 5, -16); }
}
// Knock someone back in the turn order by part of their own turn.
// Only once between their turns, and only half as far for a boss,
// so nobody can be kept from acting forever.
function knock(t, k, text, c) {
  if (t.dead || t.knocked) return;
  t.knocked = true;
  t.ct += delay(t) * k * (t.boss ? 0.5 : 1);
  pop(t, text, c, -16);
}
function hurt(t, d, c) {
  t.hp = Math.max(0, t.hp - d);
  t.flashT = 10; t.shakeT = 12;
  pop(t, String(d), c || 5);
  sfx(t.side === "hero" ? SFX.hurt : SFX.hit);
  if (t.side === "hero") shake(2, 6);
  if (t.hp <= 0) {
    t.dead = true;
    t.st = {};
    if (t.side === "foe") { sfx(SFX.vanish); burst(t.x + t.w / 2, t.y + t.h / 2, t.look.slice(1, 5), 18, { speed: 1.2, life: 30 }); }
  }
}
function heal(t, n) {
  n = Math.round(n * (0.95 + rnd(0.1)));
  t.hp = Math.min(t.mhp, t.hp + n);
  pop(t, "+" + n, 16);
  sfx(SFX.heal);
}
function revive(t, pct) {
  if (!t.dead) return;
  t.dead = false;
  t.hp = Math.max(1, Math.floor(t.mhp * pct / 100));
  t.ct = delay(t);
  pop(t, "BACK UP!", 12);
  sfx(SFX.heal);
}
function inflict(t, s, chance) {
  if (t.dead) return;
  if (t.ward.includes(s)) { pop(t, "WARDED", 20, -8); return; }
  if (t.boss && s === "sleep") { pop(t, "NO EFFECT", 3, -8); return; }
  if (rnd() >= chance) { pop(t, "MISSED", 3, -8); return; }
  t.st[s] = STATUS[s].turns;
  pop(t, STATUS[s].name, STATUS[s].c, -8);
  sfx(SFX.status);
}
function steal(u, t) {
  const list = battleItems().filter((k) => !ITEMS[k].battleOnly);
  if (!list.length) return strike(u, t, MOVES.peck);
  const k = list[rndi(list.length)];
  take(k);
  u.stolen.push(k);
  pop(t, "LOST " + ITEMS[k].name, 8);
  sfx(SFX.steal);
}
function summon(u) {
  const free = EXTRA_SPOTS.filter((s) => !B.foes.some((f) => !f.dead && Math.abs(f.x + f.w / 2 - s[0]) < 12 && Math.abs(f.y + f.h - s[1]) < 12));
  for (let i = 0; i < 2 && free.length; i++) {
    const s = free.shift();
    const f = foeFighter("pale", s[0], s[1], "");
    f.ct = delay(f);
    B.foes.push(f);
    burst(s[0], s[1] - 8, [22, 24, 25, 5], 20, { speed: 1, life: 30 });
  }
  sfx(SFX.summon);
}
function pop(f, text, c, dy) {
  const cx = f.side === "foe" ? f.x + f.w / 2 : f.x + 8;
  B.pops.push({ text, c, x: cx, y: f.y + (dy || 0), t: 0 });
}

// ---------- bosses ----------
// Each boss: which moves it uses (they can change with its health) and
// events: things that happen once, between turns, when a rule is met.
const canName = (f) => f.id === "rook" && flag("knowName") && B.foes.some((x) => x.key === "wraith" && !x.dead) && !B.named;
const BOSS = {
  wraith: {
    moves: (f) => f.phase === 1
      ? [["clutch", 3], ["undertow", 2], ["forget", 1]]
      : [["clutch", 3], ["undertow", 3], ["wail", 1], ["summon", 1]],
  },
};
function bossEvents() {
  const w = B.foes.find((f) => f.key === "wraith");
  if (!w || w.dead) return false;
  if (w.phase === 1 && w.hp <= w.mhp * 0.55) {
    w.phase = 2;
    w.spd += 3;
    B.msgs.push("TIDEWRAITH: Light... always the light. Everyone looks at the light, and no one looks at the sea.");
    B.msgs.push("TIDEWRAITH: I waited on that rock for forty years. Not one of you remembers my name!");
    B.msgs.push("The water rises. Lost things gather round it.");
    summon(w);
    if (flag("knowName")) B.msgs.push("(ROOK remembers the name carved in the cave. Try SKILL.)");
    shake(4, 20);
    return true;
  }
  return false;
}
function sayName(u, w) {
  B.named = true;
  B.msgs.push("ROOK: CORWIN ASH! Your name is Corwin Ash, of the boat Merry Wren. You waited for Ada.");
  B.msgs.push("ROOK: We read it on the wall. We remember you!");
  B.msgs.push("TIDEWRAITH: ...Corwin. Yes. That... was me.");
  const d = Math.round(w.mhp * 0.22);
  hurt(w, d, 12);
  w.def = Math.floor(w.def * 0.6);
  w.ct += 500;
  pop(w, "REMEMBERED", 12, -8);
  for (const f of B.foes) if (f.key !== "wraith" && !f.dead) { f.hp = 0; f.dead = true; }
  setFlag("namedCorwin");
  flashT = 12;
  sfx(SFX.name);
}

// ---------- winning, losing ----------
function winBattle() {
  B.phase = "win";
  B.winT = 0;
  song(SONGS.win);
  let xp = 0, gold = 0;
  const found = [];
  for (const f of B.foes) {
    const F = FOES[f.key];
    xp += F.xp; gold += F.gold;
    for (const k of f.stolen) { give(k); found.push(ITEMS[k].name + " (back)"); }
    if (F.drop && rnd() < F.drop[1]) { give(F.drop[0]); found.push(ITEMS[F.drop[0]].name); }
  }
  G.gold += gold;
  const lines = ["XP +" + xp + "    GOLD +" + gold];
  for (const n of found) lines.push("FOUND " + n);
  for (const h of B.heroes) {
    const rec = G.heroes[h.id];
    rec.hp = h.dead ? 1 : h.hp;
    rec.mp = h.mp;
    if (h.dead) continue;
    rec.xp += xp;
    while (rec.lv < MAX_LEVEL && rec.xp >= xpFor(rec.lv)) {
      const before = skillsOf(h.id).length;
      rec.xp -= xpFor(rec.lv);
      rec.lv++;
      const s = stats(h.id);
      rec.hp = Math.min(s.hp, rec.hp + 12);
      lines.push(h.name + " is now LEVEL " + rec.lv + "!");
      const now = skillsOf(h.id);
      if (now.length > before) lines.push(h.name + " learned " + SKILLS[now[now.length - 1]].name + "!");
      sfx(SFX.level);
    }
  }
  B.winLines = lines;
}
function updateWin() {
  B.winT++;
  if (B.winT > 40 && btnp("a")) endBattle("win");
}
function updateLose() {
  B.loseT++;
  if (B.loseT < 60) return;
  if (btnp("up") || btnp("down")) { B.pick = 1 - B.pick; sfx(SFX.move); }
  if (btnp("a")) {
    if (B.pick === 0) {   // try again: put everything back how it was, and fight again
      G = JSON.parse(B.backup);
      const group = B.group, o = B.o;
      startBattle(group, o);
    } else {
      const g = load("game");
      if (g) { G = g; mode = "field"; B = null; script = null; loadArea(G.area, G.x, G.y, G.dir); }
      else { mode = "title"; B = null; script = null; }
    }
  }
}
function endBattle(result) {
  if (result === "run") for (const h of B.heroes) { G.heroes[h.id].hp = Math.max(1, h.hp); G.heroes[h.id].mp = h.mp; }
  lastResult = result;
  mode = "field";
  B = null;
  nowSong = -1;
  if (area.song !== undefined) song(typeof area.song === "function" ? area.song() : area.song);
}

// =============================================================
//  PART 10: DRAWING A BATTLE
// =============================================================
function drawBattle() {
  cls(0);
  drawBackdrop(B.bg);
  // foes, then heroes, each sorted top to bottom so nearer ones overlap
  const list = B.foes.slice().sort((a, b) => a.y + a.h - (b.y + b.h));
  for (const f of list) drawFoe(f);
  for (const h of B.heroes) drawHero(h);
  if (B.act) drawFx(B.act);
  for (const p of B.pops) {
    const y = p.y - Math.min(14, p.t * 0.7) - (p.t < 8 ? Math.sin(p.t / 8 * PI) * 4 : 0);
    if (p.t < 42 || (p.t & 2)) printo(p.text, p.x - textw(p.text) / 2, y, p.c, 0);
  }
  drawTurnStrip();
  drawPanel();
  if (B.banner && B.banner.t-- > 0) {
    const w = textw(B.banner.text) + 12;
    panel(80 - w / 2, 12, w, 13, B.banner.side === "foe" ? 6 : 18);
    center(B.banner.text, 16, 5);
  }
  if (B.msgs.length) {
    panel(2, 12, 156, 40, 22);
    wrapText(B.msgs[0], 36).slice(0, 4).forEach((l, i) => print(l, 8, 18 + i * 8, 5));
    if ((frame() >> 4) & 1) print("{A}", 146, 44, 12);
  }
  if (B.phase === "intro") {   // black bars open like a curtain
    const k = clamp(1 - B.t / 30, 0, 1);
    rectfill(0, 0, 160, Math.round(72 * k), 0);
    rectfill(0, 144 - Math.round(72 * k), 160, 72, 0);
  }
  if (B.phase === "win") drawWin();
  if (B.phase === "lose") drawLose();
}

// Backdrops are drawn with bands of color, mixed by dithering.
function band(y0, y1, c0, c1) {
  for (let y = y0; y < y1; y++) {
    const k = (y - y0) / Math.max(1, y1 - y0);
    for (let x = 0; x < 160; x++) pset(x, y, dith(x, y, k) ? c1 : c0);
  }
}
function drawBackdrop(kind) {
  const t = frame();
  if (kind === "shore" || kind === "town") {
    const night = kind === "town";
    band(10, 30, night ? 22 : 23, night ? 18 : 9);
    band(30, 44, night ? 18 : 9, night ? 19 : 12);
    if (!night) circfill(118, 44, 9, 13);
    else for (let i = 0; i < 14; i++) pset((i * 53) % 160, 12 + (i * 29) % 24, (t + i * 9) % 60 < 50 ? 5 : 3);
    rectfill(0, 44, 160, 14, night ? 18 : 19);
    for (let i = 0; i < 12; i++) {
      const x = (i * 37 + Math.floor(t / 8)) % 170 - 5, y = 46 + (i * 7) % 11;
      line(x, y, x + 6, y, night ? 19 : 20);
    }
    band(58, 64, night ? 18 : 19, night ? 27 : 28);
    rectfill(0, 64, 160, 32, night ? 27 : 28);
    for (let i = 0; i < 40; i++) pset((i * 71) % 160, 66 + (i * 13) % 28, night ? 26 : 27);
  } else if (kind === "cave" || kind === "boss") {
    band(10, 50, 0, 1);
    for (let i = 0; i < 9; i++) {   // stalactites
      const x = i * 19 + 4, h = 8 + (i * 7) % 14;
      for (let j = 0; j < h; j++) line(x + j / 3, 10 + j, x + 8 - j / 3, 10 + j, j > h - 3 ? 2 : 1);
    }
    band(50, 62, 1, 2);
    rectfill(0, 62, 160, 34, 2);
    for (let i = 0; i < 30; i++) pset((i * 71) % 160, 64 + (i * 13) % 30, 1);
    if (kind === "boss") {   // the glowing pool the light is pouring into
      const r = 26 + Math.sin(t / 20) * 2;
      for (let y = -8; y <= 8; y++) {
        const w = Math.sqrt(Math.max(0, 1 - (y * y) / 64)) * r;
        line(46 - w, 82 + y, 46 + w, 82 + y, Math.abs(y) < 4 ? 20 : 19);
      }
      for (let i = 0; i < 6; i++) pset(46 + Math.sin(t / 15 + i) * 20, 82 + Math.cos(t / 11 + i * 2) * 5, 21);
    } else {
      for (let i = 0; i < 4; i++) { const x = 10 + i * 40, y = 70 + (i * 11) % 16; line(x, y, x + 14, y, 19); line(x + 3, y + 1, x + 11, y + 1, 18); }
    }
  } else {   // "road": grass under a blue sky, hills far away
    band(10, 40, 19, 20);
    band(40, 50, 20, 21);
    for (let x = 0; x < 160; x++) {
      const h = 6 + Math.sin(x / 14) * 4 + Math.sin(x / 5) * 1.5;
      line(x, 56 - h, x, 56, 14);
    }
    band(56, 62, 14, 15);
    rectfill(0, 62, 160, 34, 15);
    for (let i = 0; i < 46; i++) { const x = (i * 71) % 160, y = 64 + (i * 13) % 30; pset(x, y, 16); pset(x + 1, y - 1, 16); }
    rectfill(0, 74, 160, 10, 28);
    for (let i = 0; i < 16; i++) pset((i * 41) % 160, 75 + (i * 7) % 8, 27);
  }
}

// A hero: the battle picture plus their weapon, posed by what's going on.
function drawHero(h) {
  const a = B.act, acting = a && a.user === h;
  let pose = "ready", x = h.x + h.ox, y = h.y;
  const lowHp = !h.dead && h.hp < h.mhp * 0.25;
  if (h.dead) {
    drawPic(h.id + "_hurt", x - 4, y + 12, h.look, { lie: true, flip: true });
    return;
  }
  if (acting && a.t > a.hit - 10 && a.t < a.hit + 8) pose = "act";
  if (h.shakeT) { pose = "hurt"; x += (h.shakeT & 2) ? 1 : -1; }
  if (B.phase === "win") { pose = (B.winT >> 4) & 1 ? "act" : "ready"; y -= (B.winT >> 4) & 1 ? 2 : 0; }
  // breathing: the body bobs a pixel, slower when hurt
  const bob = pose === "ready" && ((B.t + h.x) >> (lowHp ? 5 : 4)) & 1;
  shadow(x + 2, h.y + 24, 13);
  drawWeapon(h, x, y + bob, pose, acting ? a : null);
  drawPic(h.id + "_" + pose, x, y + bob, h.look, { flip: true, flash: h.flashT & 2 ? 5 : undefined, lean: lowHp && pose === "ready" ? 1 : 0 });
  if (B.menu && B.menu.who === h) {
    const b = (B.t >> 3) & 1;
    line(x + 6, y - 5 - b, x + 10, y - 5 - b, 12); line(x + 7, y - 4 - b, x + 9, y - 4 - b, 12); pset(x + 8, y - 3 - b, 12);
  }
  drawStatusTags(h, x + 15, y + 2);
}
// Rook's lamp on a pole, and Maren's bow, drawn with lines.
function drawWeapon(h, x, y, pose, a) {
  if (h.weapon === "pole") {
    let ang = 0.9;   // radians: 0 points left, bigger points up
    if (pose === "act") { const k = a ? clamp((a.t - (a.hit - 10)) / 10, 0, 1) : 0; ang = lerp(2.2, -0.5, k); }
    if (pose === "hurt") ang = 1.5;
    const hx = x + (pose === "act" ? 3 : 2), hy = y + (pose === "act" ? 1 : 14);
    const tx = hx - Math.cos(ang) * 15, ty = hy - Math.sin(ang) * 15;
    line(hx, hy, tx, ty, 26);
    line(hx + 1, hy, tx + 1, ty, 27);
    // the lantern hangs straight down from the tip
    const lx = Math.round(tx) - 2, ly = Math.round(ty) + 1;
    rect(lx, ly, 5, 6, 0);
    rectfill(lx + 1, ly + 1, 3, 4, (B.t >> 2) & 1 ? 12 : 13);
    pset(lx + 2, ly - 1, 0);
  } else if (h.weapon === "bow") {
    const hx = x + (pose === "act" ? 1 : 2), hy = y + (pose === "act" ? 11 : 13);
    const pull = pose === "act" ? 4 : 0;
    for (let i = -7; i <= 7; i++) pset(hx - 2 + Math.floor((i * i) / 14), hy + i, i === -7 || i === 7 ? 0 : 27);
    line(hx + 2, hy - 7, hx + 2 + pull, hy, 4);
    line(hx + 2 + pull, hy, hx + 2, hy + 7, 4);
    if (pose === "act") line(hx - 6, hy, hx + 2 + pull, hy, 5);
  }
}
function drawFoe(f) {
  if (f.dead && f.fade >= 1) return;
  let x = f.x + f.ox, y = f.y + f.oy;
  if (f.shakeT) x += (f.shakeT & 2) ? 2 : -2;
  const t = B.t + f.x * 3;
  // each kind of foe moves in its own way
  if (f.pic === "wisp") y += Math.round(Math.sin(t / 12) * 2);
  if (f.pic === "jelly") y += Math.round(Math.sin(t / 18) * 3);
  if (f.pic === "wraith") { y += Math.round(Math.sin(t / 24) * 2); x += Math.round(Math.sin(t / 37)); }
  let pic = f.pic;
  if (f.pic === "skraw") { pic = (t >> 3) & 1 ? "skraw_a" : "skraw_b"; y += (t >> 3) & 1 ? -2 : 0; }
  if (!f.flies && f.pic !== "wisp" && f.pic !== "jelly") shadow(f.x + 2, f.y + f.h, f.w - 4);
  else shadow(f.x + 4, f.y + f.h + 4, f.w - 8);
  if (f.pic === "crab" && !f.dead) y += ((t >> 4) & 1);
  const o = { flash: f.flashT & 2 ? 5 : undefined, cut: f.dead ? f.fade : 0 };
  if (f.st.sleep) o.flash = undefined;
  drawPic(pic, x, y, f.look, o);
  if (f.pic === "wraith" && !f.dead) {   // the stolen light, glowing in its chest
    const r = 3 + Math.sin(B.t / 10) * 1.5;
    circfill(x + 20, y + 29, r, 21);
    circfill(x + 20, y + 29, r - 2, 5);
  }
  if (B.menu && B.menu.level === "target" && !f.dead) {
    const m = B.menu;
    if (m.targets.includes(f) && (m.all || m.targets[m.t] === f)) {
      const b = (B.t >> 3) & 1, cx = x + f.w / 2;
      line(cx - 3, y - 6 - b, cx + 3, y - 6 - b, 12); line(cx - 2, y - 5 - b, cx + 2, y - 5 - b, 12); pset(cx, y - 4 - b, 12);
    }
  }
  if (!f.dead) drawStatusTags(f, x + f.w, y);
}
function drawStatusTags(f, x, y) {
  let i = 0;
  for (const s in f.st) {
    if (s === "guard") continue;
    printo(STATUS[s].tag, x, y + i * 7, STATUS[s].c, 0);
    i++;
  }
}

// ---------- effects: one drawing per kind, driven by the act's clock ----------
function mid(f) { return f.side === "foe" ? [f.x + f.w / 2, f.y + f.h / 2] : [f.x + 8, f.y + 12]; }
function drawFx(a) {
  const t = a.t, k = clamp(t / a.hit, 0, 1), after = t - a.hit, u = a.user;
  const [ux, uy] = mid(u);
  for (const tg of a.targets) {
    const [tx, ty] = mid(tg);
    const fx = a.move.fx;
    if (fx === "strike" || fx === "bump" || fx === "clutch") {
      if (after >= 0 && after < 10) {   // an impact star
        const r = 2 + after;
        for (let i = 0; i < 8; i++) { const ang = i * PI / 4 + after / 6; pset(tx + Math.cos(ang) * r, ty + Math.sin(ang) * r, after < 5 ? 5 : 12); }
        if (fx === "clutch") for (let i = 0; i < 4; i++) line(tx - 6 + i * 4, ty + 14, tx - 4 + i * 3, ty + 2 - after, 19);
      }
    } else if (fx === "flare") {
      if (t < a.hit) {   // a fireball flies over
        const x = lerp(ux - 10, tx, k), y = lerp(uy - 8, ty, k) - Math.sin(k * PI) * 18;
        circfill(x, y, 4, 11); circfill(x, y, 2, 13);
        if (t % 2 === 0) burst(x, y, [11, 12, 10], 2, { speed: 0.4, life: 14 });
      } else if (after < 16) {
        circ(tx, ty, after + 2, after < 8 ? 13 : 11);
        circfill(tx, ty, Math.max(0, 8 - after / 2), after < 6 ? 13 : 11);
        if (after === 0) burst(tx, ty, [11, 12, 13, 8], 24, { speed: 1.6, life: 24 });
      }
    } else if (fx === "arrow") {
      if (t < a.hit && t > 6) { const x = lerp(ux - 6, tx, (t - 6) / (a.hit - 6)), y = lerp(uy, ty, (t - 6) / (a.hit - 6)); line(x, y, x + 6, y, 5); pset(x, y, 12); }
      if (after >= 0 && after < 6) burst(tx, ty, [5, 4], 4, { speed: 1, life: 10 });
    } else if (fx === "volley") {
      for (let i = 0; i < 3; i++) {
        const tt = t - 8 - i * 4;
        if (tt > 0 && tt < 18) { const x = tx - 8 + i * 8 - (18 - tt), y = ty - 30 + tt * 1.7; line(x, y, x - 3, y - 5, 5); }
      }
    } else if (fx === "heal" || fx === "item") {
      if (t > 4) for (let i = 0; i < 6; i++) {
        const y = ty + 10 - ((t * 1.2 + i * 7) % 26), x = tx - 7 + i * 3;
        pset(x, y, i & 1 ? 16 : 17); pset(x, y - 1, 5);
      }
      if (after >= 0 && after < 10) circ(tx, ty, 12 - after, 16);
    } else if (fx === "survey" || fx === "mark") {
      const r = fx === "mark" ? lerp(20, 7, k) : 10;
      circ(tx, ty, r, fx === "mark" ? 8 : 12);
      line(tx - r - 3, ty, tx - r + 3, ty, fx === "mark" ? 8 : 12); line(tx + r - 3, ty, tx + r + 3, ty, fx === "mark" ? 8 : 12);
      if (fx === "survey") line(tx - 10, ty - 10 + (t * 2) % 20, tx + 10, ty - 10 + (t * 2) % 20, 13);
    } else if (fx === "chill") {
      if (t > a.hit - 12 && after < 10) for (let i = 0; i < 8; i++) { const ang = i * PI / 4, r = after < 0 ? (-after) * 2 : after; pset(tx + Math.cos(ang) * r, ty + Math.sin(ang) * r, 21); pset(tx + Math.cos(ang) * r * 0.5, ty + Math.sin(ang) * r * 0.5, 5); }
    } else if (fx === "shell" || fx === "guard") {
      circ(tx, ty, 10 + Math.sin(t / 3) * 2, fx === "shell" ? 12 : 20);
    } else if (fx === "fog" || fx === "lull") {
      for (let i = 0; i < 5; i++) { const x = tx - 10 + i * 5 + Math.sin(t / 6 + i) * 3, y = ty - 6 + Math.cos(t / 8 + i) * 4; circfill(x, y, 3, fx === "fog" ? 3 : 25); }
      if (fx === "lull") print("z", tx + 6, ty - 12 - (t % 12), 21);
    } else if (fx === "wave") {
      const x = lerp(-20, 170, t / a.end);
      for (let y = 10; y < 96; y += 2) { const w = 6 + Math.sin(y / 5 + t / 3) * 3; line(x - w, y, x, y, 19); pset(x + 1, y, 21); }
    } else if (fx === "bomb") {
      if (t < a.hit) { const x = lerp(ux, tx, k), y = lerp(uy, ty, k) - Math.sin(k * PI) * 24; rectfill(x - 2, y - 2, 4, 5, 11); pset(x, y - 3, 13); }
      else if (after < 14) { circfill(tx, ty, 10 - after / 2, after < 5 ? 13 : 11); if (after === 0) burst(tx, ty, [11, 12, 8], 16, { speed: 1.4, life: 20 }); }
    } else if (fx === "summon") {
      for (let i = 0; i < 10; i++) { const ang = i / 10 * PI * 2 + t / 10, r = 30 - k * 20; pset(ux + Math.cos(ang) * r, uy + Math.sin(ang) * r * 0.5, 24); }
    } else if (fx === "name") {
      const r = t * 2;
      circ(ux, uy, r % 60, 13); circ(ux, uy, (r + 20) % 60, 12);
      if (t > 30) for (let i = 0; i < 10; i++) line(tx, ty, tx + Math.cos(i * 0.6 + t / 20) * 30, ty + Math.sin(i * 0.6 + t / 20) * 30, 13);
    }
  }
  if (a.move.fx === "sweep") {   // a wall of light rolls across every foe
    const x = lerp(150, -10, t / a.end);
    for (let y = 10; y < 96; y++) { if ((y + t) % 3) pset(x + Math.sin(y / 4) * 2, y, 13); pset(x + 3, y, 12); }
    if (t > 4) for (let i = 0; i < 6; i++) pset(x + rnd(20), 14 + rnd(80), 5);
  }
}

// The turn strip: the next 8 turns, left to right.
function drawTurnStrip() {
  rectfill(0, 0, 160, 10, 0);
  print("NEXT", 2, 3, 2);
  const list = B.phase === "act" || B.phase === "menu" ? [B.turn].concat(turnOrder(7)) : turnOrder(8);
  list.forEach((f, i) => {
    const x = 22 + i * 17, hero = f.side === "hero";
    rectfill(x, 1, 15, 8, hero ? 19 : 7);
    if (i === 0) rect(x - 1, 0, 17, 10, 12);
    print(hero ? f.name.slice(0, 3) : f.name.split(" ").pop().slice(0, 3), x + 2, 3, 5);
  });
}
function drawPanel() {
  panel(0, 96, 160, 48);
  // the party, on the right
  B.heroes.forEach((h, i) => {
    const y = 101 + i * 10, now = B.turn === h && (B.phase === "menu" || B.phase === "act");
    print(h.name, 52, y, h.dead ? 8 : now ? 12 : 5);
    const hp = String(h.hp);
    print(hp, 108 - textw(hp), y, h.dead ? 8 : h.hp < h.mhp / 4 ? 11 : 5);
    bar(52, y + 6, 56, h.hp, h.mhp, h.hp < h.mhp / 4 ? 8 : 16);
    print(String(h.mp), 154 - textw(String(h.mp)), y, 21);
    print("MP", 116, y, 2);
    bar(116, y + 6, 38, h.mp, h.mmp, 20);
  });
  const m = B.menu;
  if (!m) {
    if (B.turn && B.phase === "act") print(B.turn.name.split(" ")[0], 6, 102, B.turn.side === "hero" ? 12 : 8);
    return;
  }
  COMMANDS.forEach((c, i) => {
    const dim = (c === "SKILL" && m.who.st.fog) || (c === "RUN" && B.boss);
    print(c, 12, 102 + i * 8, dim ? 2 : m.level === "cmd" && i === m.sel ? 12 : 5);
    if (m.level === "cmd" && i === m.sel) pointer(5, 101 + i * 8);
  });
  if (m.level === "skill" || m.level === "item") {
    panel(0, 40, 112, 56);
    const top = clamp(m.i - 4, 0, Math.max(0, m.list.length - 5));
    if (!m.list.length) print(m.level === "item" ? "NO ITEMS" : "NO SKILLS", 10, 47, 2);
    m.list.slice(top, top + 5).forEach((k, j) => {
      const i = j + top, sel = i === m.i;
      const name = m.level === "skill" ? SKILLS[k].name : ITEMS[k].name;
      const right = m.level === "skill" ? (SKILLS[k].mp ? SKILLS[k].mp + "MP" : "") : "x" + G.items[k];
      const dim = m.level === "skill" && SKILLS[k].mp > m.who.mp;
      print(name, 12, 46 + j * 9, dim ? 2 : sel ? 12 : 5);
      print(right, 106 - textw(right), 46 + j * 9, dim ? 2 : 3);
      if (sel) pointer(5, 45 + j * 9);
    });
    const k = m.list[m.i];
    if (k) {
      panel(0, 10, 160, 22, 22);
      wrapText(m.level === "skill" ? SKILLS[k].text : ITEMS[k].text, 37).slice(0, 2).forEach((l, i) => print(l, 6, 15 + i * 7, 5));
    }
  }
  if (m.level === "target") {
    const t = m.all ? null : m.targets[m.t];
    panel(0, 10, 160, 22, 22);
    if (m.all) print("EVERY " + (m.move.aim === "foes" ? "FOE" : "FRIEND"), 6, 15, 12);
    else {
      print(t.name, 6, 15, 12);
      let info = "";
      if (t.side === "hero") info = "HP " + t.hp + "/" + t.mhp;
      else if (t.known) info = "HP " + t.hp + "/" + t.mhp + (t.weak.length ? "  WEAK: " + t.weak.join(" ").toUpperCase() : "");
      else info = G.party.includes("maren") ? "HP ???  (MAREN'S SURVEY SHOWS IT)" : "HP ???";
      print(info, 6, 23, 3);
    }
  }
}
function drawWin() {
  panel(10, 16, 140, 20 + B.winLines.length * 8);
  center("VICTORY!", 22, 12);
  B.winLines.slice(0, 8).forEach((l, i) => center(l, 32 + i * 8, i ? 16 : 5));
  if (B.winT > 40 && (B.winT >> 4) & 1) print("{A}", 140, 24 + B.winLines.length * 8, 12);
}
function drawLose() {
  const k = clamp(B.loseT / 60, 0, 1);
  for (let y = 0; y < 144; y++) for (let x = 0; x < 160; x++) if (dith(x, y, k * 0.85)) pset(x, y, 0);
  if (B.loseT < 60) return;
  center("THE LIGHT GOES OUT...", 50, 8);
  ["TRY AGAIN", "LOAD SAVE"].forEach((c, i) => {
    print(c, 62, 72 + i * 10, B.pick === i ? 12 : 3);
    if (B.pick === i) pointer(54, 71 + i * 10);
  });
  center("TRY AGAIN starts this fight over.", 104, 2);
}
`;
