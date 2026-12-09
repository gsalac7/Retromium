// =====================================================================
//  api-docs.js: a short guide to every function a cart can call.
// ---------------------------------------------------------------------
//  The code editor uses this for its hints: the autocomplete list,
//  hover tooltips, and the "which argument am I typing?" helper.
//  Each entry: args (names, with ? for optional ones), what it does,
//  and an example. Keep it in step with the cheat sheet in index.html
//  and the full reference in docs/api.md (npm test checks both lists match).
// =====================================================================

export const API_DOCS = {
  // ---- game loop (you write these) ----
  init: { kind: 'yours', args: [], doc: 'You write this. Runs once when the game starts: set up variables here.', ex: 'function init() { score = 0; }' },
  update: { kind: 'yours', args: [], doc: 'You write this. Runs 60 times a second: read buttons and move things.', ex: 'function update() { if (btn("right")) x += 1; }' },
  draw: { kind: 'yours', args: [], doc: 'You write this. Runs after each update(): clear the screen and draw everything.', ex: 'function draw() { cls(0); spr(1, x, y); }' },

  // ---- drawing ----
  cls: { args: ['c?'], doc: 'Clear the whole screen to color c (0-31, default 0, black). Start draw() with it.', ex: 'cls(1)' },
  camera: { args: ['x?', 'y?'], doc: 'Scroll everything drawn after this by (-x, -y). camera() resets it. Use it to follow the player.', ex: 'camera(player.x - 76, 0)' },
  pset: { args: ['x', 'y', 'c?'], doc: 'Set one pixel to color c (0-31, default 5, white).', ex: 'pset(10, 20, 8)' },
  pget: { args: ['x', 'y'], doc: 'Get the color number (0-31) of the pixel at x, y.', ex: 'if (pget(x, y + 8) === 14) onGrass = true;' },
  line: { args: ['x0', 'y0', 'x1', 'y1', 'c?'], doc: 'Draw a line from (x0, y0) to (x1, y1) in color c (0-31).', ex: 'line(0, 0, 159, 143, 12)' },
  rect: { args: ['x', 'y', 'w', 'h', 'c?'], doc: 'Draw the outline of a box, w wide and h tall, with its top-left corner at x, y.', ex: 'rect(10, 10, 20, 12, 5)' },
  rectfill: { args: ['x', 'y', 'w', 'h', 'c?'], doc: 'Draw a filled box, w wide and h tall, with its top-left corner at x, y.', ex: 'rectfill(0, 120, 160, 24, 14)' },
  circ: { args: ['x', 'y', 'r', 'c?'], doc: 'Draw the outline of a circle centered on x, y with radius r.', ex: 'circ(80, 72, 10, 12)' },
  circfill: { args: ['x', 'y', 'r', 'c?'], doc: 'Draw a filled circle centered on x, y with radius r.', ex: 'circfill(80, 72, 10, 12)' },
  print: { args: ['text', 'x?', 'y?', 'c?', 'scale?'], doc: 'Write text on the screen in color c (0-31, default 5, white). Each letter is 4 pixels wide; scale 2 doubles the size. {A}, {B}, {DPAD}, {START} and {SELECT} show the key or the gamepad button, whichever the player is using.', ex: 'print("SCORE " + score, 4, 4, 5)' },
  textw: { args: ['text', 'scale?'], doc: 'How many pixels wide some text is. Handy for centering it.', ex: 'print(msg, (W - textw(msg)) / 2, 60)' },

  // ---- sprites and map ----
  spr: { args: ['n', 'x', 'y', 'opts?'], doc: 'Draw sprite n (from the SPRITES tab) with its top-left at x, y. opts: { flipX, flipY, w, h, pal, opaque }. w and h draw a block of sprites (2 = 16 pixels); pal uses palette 0-7 instead of the sprite\'s own.', ex: 'spr(1, x, y, { flipX: facingLeft })' },
  map: { args: ['cx?', 'cy?', 'sx?', 'sy?', 'w?', 'h?', 'opts?'], doc: 'Draw the GROUND layer of the MAP tab: w×h tiles starting at map tile (cx, cy), placed at screen x/y (sx, sy). map() draws all of it. opts: { pal, opaque }.', ex: 'map()' },
  maptop: { args: ['cx?', 'cy?', 'sx?', 'sy?', 'w?', 'h?'], doc: 'Draw the TOP layer of the MAP tab. Call it after drawing your sprites, so treetops and roofs cover the player.', ex: 'map(); spr(1, x, y); maptop();' },
  mget: { args: ['x', 'y', 'layer?'], doc: 'Which sprite number is on map tile (x, y)? Tiles are 8 pixels, so use flr(px / 8). Add "top" to read the TOP layer.', ex: 'const tile = mget(flr(x / 8), flr(y / 8));' },
  mset: { args: ['x', 'y', 'n', 'layer?'], doc: 'Put sprite n on map tile (x, y). 0 empties it. Great for collected coins or broken blocks. Add "top" to change the TOP layer.', ex: 'mset(tx, ty, 0)' },
  fget: { args: ['n', 'bit'], doc: 'Is flag number bit (0-7) of sprite n switched on? Set flags in the SPRITES tab. Flag 0 means solid to solid() and move(); the others mean whatever you choose.', ex: 'if (fget(mget(tx, ty), 0)) { /* solid! */ }' },
  fset: { args: ['n', 'bit', 'on'], doc: 'Switch flag bit (0-7) of sprite n on or off from code.', ex: 'fset(5, 0, true)' },
  setpal: { args: ['p', 'slot', 'c'], doc: 'Change palette p (0-7): slot (0-3) becomes master color c. Every sprite using that palette changes at once.', ex: 'setpal(1, 2, 8)  // make palette 1\'s middle color red' },
  getpal: { args: ['p', 'slot'], doc: 'Which master color is in slot (0-3) of palette p?', ex: 'const c = getpal(0, 1);' },
  sget: { args: ['x', 'y'], doc: 'Read the sprite sheet that is loaded now: the slot number (0-3) of pixel x, y on the whole 128×128 sheet.', ex: 'sget(8, 0)' },
  bank: { args: ['n?', 'first?', 'last?'], doc: 'Load sprite sheet n (0-7) in place of the one on screen now, like a new tileset for a cave or a town. bank(n, first, last) swaps only sprites first..last, so the hero can stay. bank() says which sheet was loaded last. Every game starts on sheet 0.', ex: 'bank(2, 64, 255)  // cave tiles, same hero' },

  // ---- shortcuts: less code for common jobs ----
  solid: { args: ['x', 'y'], doc: 'Is there a wall at pixel x, y? True if the map tile there (GROUND layer) has flag 0 switched on in the SPRITES tab.', ex: 'if (solid(p.x + 4, p.y + 9)) onFloor = true;' },
  overlap: { args: ['a', 'b'], doc: 'Are two things touching? Each is an object with x and y (and w, h if it isn\'t 8×8).', ex: 'if (overlap(player, coin)) score++;' },
  move: { args: ['obj', 'dx', 'dy'], doc: 'Move obj by dx, dy, stopping right at walls (flag 0 tiles). Returns { x, y, ground }: did it bump sideways, bump up or down, and is it standing on something?', ex: 'const hit = move(p, p.vx, p.vy);\nif (hit.y) p.vy = 0;' },
  anim: { args: ['frames', 'speed?', 'start?'], doc: 'Which sprite of a looping animation to show now. frames is a list of sprite numbers; speed is frames of the game per picture (default 8); start is the frame() it began on.', ex: 'spr(anim([1, 2, 3, 2]), x, y)' },
  say: { args: ['text', 'opts?'], doc: 'Show a text box that types itself out. The game waits until the player presses A (Z on the keyboard). Several say() calls show one after another. opts: { who, top, speed, sound }, or just a name for who.', ex: 'say("Welcome to the village!", { who: "ELDER" })' },
  talking: { args: [], doc: 'True while a say() box is on the screen.', ex: 'if (!talking() && btnp("a")) say("Hi!")' },

  // ---- effects ("juice") ----
  burst: { args: ['x', 'y', 'color?', 'count?', 'opts?'], doc: 'A puff of particles at x, y. color can be a list: they change from the first color to the last as they fade. opts: { speed, life, gravity, size, angle, spread }.', ex: 'burst(coin.x + 4, coin.y + 4, [12, 11, 5], 12)' },
  particles: { args: [], doc: 'Draw the particles now. You only need it to choose when they are drawn (for example, under your score). Otherwise they are drawn after draw().', ex: 'map(); particles(); print(score, 4, 4)' },
  tween: { args: ['obj', 'to', 'frames?', 'ease?'], doc: 'Slide numbers in obj to new values over some frames (60 = 1 second). ease: "out" (default), "in", "inout", "linear", "back", "bounce" or "elastic". Or { ease, delay, then }. Returns a handle with .done and .stop().', ex: 'tween(menu, { y: 40 }, 30, "back")' },
  ease: { args: ['t', 'kind?'], doc: 'An eased version of t (0 to 1). Good for your own smooth movement. kind is one of the tween ease names.', ex: 'y = 100 - ease(timer / 60, "bounce") * 60' },
  shake: { args: ['amount?', 'frames?'], doc: 'Shake the screen by up to amount pixels (default 3), calming down over frames (default 10). Great when something hits hard.', ex: 'shake(4, 15)' },

  // ---- scenes ----
  scene: { args: ['obj', 'how?'], doc: 'Switch to another part of your game: obj has its own init, update and draw. Add "fade" to fade through black. scene() tells you the current one.', ex: 'scene(playing, "fade")' },

  // ---- input ----
  btn: { args: ['b', 'player?'], doc: 'Is button b held down right now? b is "left" "right" "up" "down" "a" "b" "start" or "select". Use for walking. Add 2 for player 2 (W A S D, Q, E, 1, 2 or the second gamepad). Keys: arrows, Z = a, X = b, Enter = start, Shift = select.', ex: 'if (btn("left")) x -= 1;' },
  btnp: { args: ['b', 'player?'], doc: 'Was button b pressed this frame? True only once per press. Use for jumping, shooting and menus. Add 2 for player 2.', ex: 'if (btnp("a")) jump();' },

  // ---- sound ----
  sound: { args: ['ch', 'note', 'secs?', 'vol?', 'opts?'], doc: 'Play one note on channel ch (0, 1 pulse · 2 wave · 3 noise). note is a name like "C4" (middle C), "F#3" or "Bb5", or a MIDI number. secs defaults to 0.2, vol (0-1) to 0.5. opts: { duty (0-3), slide (semitones), decay }.', ex: 'sound(0, "C5", 0.1, 0.5, { slide: 12 })' },
  play: { args: ['ch', 'notes', 'opts?'], doc: 'Play a list of notes on channel ch. Each step is an 8th note: a name plays it, "-" holds it longer, "." is a rest. opts: { bpm, vol, loop, duty, decay }.', ex: 'play(0, "C4 E4 G4 - . C5", { bpm: 140 })' },
  quiet: { args: ['ch?'], doc: 'Stop whatever is playing on channel ch. quiet() stops every channel and the music.', ex: 'quiet(0)' },
  wave: { args: ['samples'], doc: 'Set the wave channel\'s shape: a list of 32 numbers from 0 to 15.', ex: 'wave([0,2,4,6,8,10,12,14,15,14,12,10,8,6,4,2, 0,2,4,6,8,10,12,14,15,14,12,10,8,6,4,2])' },
  music: { args: ['n?'], doc: 'Play song n (0-7) from the MUSIC tab. music() stops the music.', ex: 'music(0)' },
  sfx: { args: ['n', 'ch?'], doc: 'Play sound effect n (0-31) from the SFX tab, on its usual channel or on channel ch.', ex: 'sfx(3)' },

  // ---- save data ----
  save: { args: ['key', 'value'], doc: 'Keep a value (number, text, list or object) even after the game is closed. save(key, null) forgets it.', ex: 'save("best", score)' },
  load: { args: ['key', 'fallback?'], doc: 'Get a saved value back, or fallback if nothing was saved yet.', ex: 'best = load("best", 0);' },

  // ---- debugging ----
  watch: { args: ['name', 'value'], doc: 'Show a value live in the DEBUG panel under the console. Call it every frame in update().', ex: 'watch("vy", vy)' },
  hitbox: { args: ['x', 'y', 'w', 'h', 'c?'], doc: 'Outline a box, but only when HITBOXES is switched on in DEBUG. Check your collisions with it.', ex: 'hitbox(p.x, p.y, 8, 8)' },
  log: { args: ['...values'], doc: 'Print values in the panel under the console. Good for checking what\'s happening.', ex: 'log("jumped! vy =", vy)' },

  // ---- math and time ----
  t: { args: [], doc: 'Seconds since the game started.', ex: 'const bob = sin(t() * 4) * 2;' },
  frame: { args: [], doc: 'Frames since the game started. update() runs 60 times a second, so 60 frames = 1 second.', ex: 'if (frame() % 30 === 0) spawn();' },
  rnd: { args: ['n?'], doc: 'A random number from 0 up to (not including) n, with decimals. rnd() is 0 to 1.', ex: 'x = rnd(160)' },
  rndi: { args: ['n'], doc: 'A random whole number from 0 to n - 1. rndi(6) + 1 is a dice roll.', ex: 'const roll = rndi(6) + 1;' },
  flr: { args: ['v'], doc: 'Round down to a whole number: flr(3.7) is 3.', ex: 'const tx = flr(x / 8);' },
  ceil: { args: ['v'], doc: 'Round up to a whole number: ceil(3.2) is 4.', ex: 'ceil(3.2)' },
  round: { args: ['v'], doc: 'Round to the nearest whole number.', ex: 'round(3.5)' },
  abs: { args: ['v'], doc: 'The value without its minus sign: abs(-3) is 3. Handy for distances.', ex: 'if (abs(a.x - b.x) < 8) near = true;' },
  min: { args: ['a', 'b', '...'], doc: 'The smallest of the values.', ex: 'hp = min(hp + 1, maxHp)' },
  max: { args: ['a', 'b', '...'], doc: 'The biggest of the values.', ex: 'hp = max(hp - 1, 0)' },
  sqrt: { args: ['v'], doc: 'Square root. sqrt(dx*dx + dy*dy) is the distance between two points.', ex: 'const d = sqrt(dx * dx + dy * dy);' },
  sin: { args: ['angle'], doc: 'Sine of an angle in radians: goes smoothly between -1 and 1. Great for bobbing and waves.', ex: 'y = 60 + sin(t() * 3) * 10' },
  cos: { args: ['angle'], doc: 'Cosine of an angle in radians. With sin, moves things in circles.', ex: 'x = 80 + cos(t()) * 20' },
  atan2: { args: ['dy', 'dx'], doc: 'The angle (radians) pointing along dx, dy. Note dy comes first. Use it to aim at something.', ex: 'const a = atan2(p.y - e.y, p.x - e.x);' },
  sgn: { args: ['v'], doc: '-1 if v is negative, otherwise 1.', ex: 'x += sgn(target - x)' },
  clamp: { args: ['v', 'lo', 'hi'], doc: 'Keep v between lo and hi.', ex: 'x = clamp(x, 0, W - 8)' },
  lerp: { args: ['a', 'b', 'k'], doc: 'Blend from a to b: k = 0 gives a, k = 1 gives b, 0.1 moves a tenth of the way. Smooth cameras!', ex: 'camX = lerp(camX, p.x - 76, 0.1)' },
  PI: { value: true, args: [], doc: 'The number π (3.14159...), half a turn in radians.', ex: 'sin(PI / 2)' },
  W: { value: true, args: [], doc: 'The screen width: 160 pixels.', ex: 'x = clamp(x, 0, W - 8)' },
  H: { value: true, args: [], doc: 'The screen height: 144 pixels.', ex: 'y = H - 16' },
};

/** "spr(n, x, y, opts?)" */
export function signature(name) {
  const d = API_DOCS[name];
  if (!d) return name;
  return d.value ? name : `${name}(${d.args.join(', ')})`;
}
