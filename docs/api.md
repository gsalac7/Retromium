# Retromium API reference

Everything a Retromium game can use without writing it yourself: every built-in function, every built-in value, and the numbers (colors, buttons, channels) those functions expect. Each one has a short example you can paste into the CODE tab.

The same descriptions show up inside Retromium: hover over a name in the code editor, or start typing one, and a hint pops up. The cheat sheet next to the code editor is the one-screen version of this page.

**Contents**

1. [The three functions you write](#1-the-three-functions-you-write)
2. [The screen, x and y](#2-the-screen-x-and-y)
3. [Colors and palettes](#3-colors-and-palettes)
4. [Drawing shapes and text](#4-drawing-shapes-and-text)
5. [Sprites and the map](#5-sprites-and-the-map)
6. [Buttons](#6-buttons)
7. [Shortcuts: collisions, animation, text boxes](#7-shortcuts-collisions-animation-text-boxes)
8. [Effects ("juice")](#8-effects-juice)
9. [Scenes](#9-scenes)
10. [Sound and music](#10-sound-and-music)
11. [Time](#11-time)
12. [Math and random numbers](#12-math-and-random-numbers)
13. [Saving](#13-saving)
14. [Debugging](#14-debugging)
15. [Your own variables](#15-your-own-variables)

---

## 1. The three functions you write

Retromium calls these for you. You never call them yourself.

### `init()`
Runs **once**, when the game starts. Give your variables their starting values here, so pressing RUN again starts a fresh game.

```js
let x, y, score;
function init() {
  x = 76; y = 68; score = 0;
}
```

### `update()`
Runs **60 times a second**. Read the buttons, move things, check what's touching. Don't draw here.

```js
function update() {
  if (btn("right")) x += 1;
}
```

### `draw()`
Runs right after every `update()`. Clear the screen, then draw everything again in its new place. Things drawn later cover things drawn earlier.

```js
function draw() {
  cls(0);          // clear to black
  spr(1, x, y);    // draw sprite 1 where the player is
}
```

Every one of them is optional: a game with only `draw()` is fine.

---

## 2. The screen, x and y

The screen is **160 pixels wide and 144 tall**. A position is two numbers:

- **x** counts pixels from the **left** edge: 0 is the left, 159 is the right.
- **y** counts pixels from the **top** edge: 0 is the top, 143 is the bottom. **Bigger y is lower down**, which is the opposite of math class.

### `W`
The screen width, **160**. Use `W` instead of typing 160, so your code says what it means.

```js
x = clamp(x, 0, W - 8);   // keep an 8-pixel-wide player on screen
```

### `H`
The screen height, **144**.

```js
if (y > H) lives -= 1;    // fell off the bottom
```

The middle of the screen is `(W / 2, H / 2)`, which is (80, 72). Sprites and boxes are placed by their **top-left corner**, so to center an 8×8 sprite you draw it at (76, 68).

### `camera(x?, y?)`
Moves the view over a world bigger than the screen. After `camera(100, 0)`, something drawn at x = 100 appears at the left edge of the screen. `camera()` puts the view back to (0, 0). Call it at the top of `draw()`, then draw your HUD (score, lives) after `camera()` so it stays still.

```js
function draw() {
  cls(0);
  camera(player.x - 76, 0);   // keep the player in the middle
  map();
  spr(1, player.x, player.y);
  camera();                   // back to the screen for the HUD
  print("SCORE " + score, 4, 4);
}
```

---

## 3. Colors and palettes

### The 32 colors

Every pixel on screen is one of these 32 colors. Wherever a function asks for a color `c` (`cls`, `pset`, `line`, `rect`, `circ`, `print`, `burst` and so on), give it one of these numbers.

| # | Color | # | Color | # | Color | # | Color |
|---|---|---|---|---|---|---|---|
| 0 | near-black | 8 | red | 16 | green | 24 | light purple |
| 1 | dark gray | 9 | pink | 17 | pale green | 25 | pale pink |
| 2 | gray | 10 | brown-orange | 18 | dark blue | 26 | dark brown |
| 3 | light gray | 11 | orange | 19 | blue | 27 | brown |
| 4 | very light gray | 12 | yellow | 20 | sky blue | 28 | tan |
| 5 | white | 13 | pale yellow | 21 | pale blue | 29 | skin |
| 6 | dark red | 14 | dark green | 22 | dark purple | 30 | handheld dark green |
| 7 | crimson | 15 | forest green | 23 | purple | 31 | handheld light green |

They come in **ramps**, dark to light: grays 0-5, reds 6-9, oranges and yellows 10-13, greens 14-17, blues 18-21, purples 22-25, browns and skin 26-29. To shade something, use the next number down in its ramp. The exact colors are in [src/console/specs.js](../src/console/specs.js).

If you leave the color out, shapes and text are drawn in **5 (white)** and `cls()` clears to **0 (black)**.

### Palettes

Sprites and map tiles don't store real colors. Each pixel of a sprite is a number from **0 to 3**, a "slot", and the sprite's **palette** says which of the 32 colors each slot shows. There are **8 palettes (0-7)** of 4 slots each. **Slot 0 is see-through**: it isn't drawn, so the background shows through.

You pick a sprite's palette in the SPRITES tab. Changing a palette in code changes every sprite that uses it at once, which is how old games made things flash or glow.

### `setpal(p, slot, c)`
Make slot `slot` (0-3) of palette `p` (0-7) show color `c` (0-31).

```js
setpal(2, 1, 8);   // palette 2's slot 1 turns red
```

### `getpal(p, slot)`
Which color (0-31) slot `slot` of palette `p` shows right now. Handy for saving a color before you change it.

```js
const old = getpal(2, 1);
setpal(2, 1, 5);       // flash white...
// later: setpal(2, 1, old);
```

---

## 4. Drawing shapes and text

Call these from `draw()`. In every one, `c` is a color from 0 to 31 and is optional.

### `cls(c?)`
Fill the whole screen with color `c` (default 0, black). Start `draw()` with it, or last frame's picture stays behind.

```js
cls(18);   // dark blue sky
```

### `pset(x, y, c?)`
Color one pixel.

```js
pset(80, 72, 12);   // a yellow dot in the middle
```

### `pget(x, y)`
The color number (0-31) of the pixel at x, y on the screen right now.

```js
if (pget(x, y + 8) === 15) onGrass = true;
```

### `line(x0, y0, x1, y1, c?)`
A straight line from (x0, y0) to (x1, y1).

```js
line(0, 120, 159, 120, 3);   // a gray floor line
```

### `rect(x, y, w, h, c?)`
The outline of a box `w` pixels wide and `h` tall, with its top-left corner at x, y.

```js
rect(10, 10, 30, 20, 5);
```

### `rectfill(x, y, w, h, c?)`
The same box, filled in.

```js
rectfill(0, 128, W, 16, 15);   // grass along the bottom
```

### `circ(x, y, r, c?)`
The outline of a circle centered on x, y with radius `r`.

```js
circ(80, 72, 20, 20);
```

### `circfill(x, y, r, c?)`
A filled circle.

```js
circfill(130, 25, 10, 12);   // the sun
```

### `print(text, x?, y?, c?, scale?)`
Write text. Letters are 3 pixels wide with 1 pixel of space (so 4 pixels each) and 5 pixels tall; lowercase is shown as capitals. `scale` 2 or 3 makes it bigger. `"\n"` starts a new line. It returns the x position just after the text.

`{A}`, `{B}`, `{DPAD}`, `{START}` and `{SELECT}` in the text turn into the right key or gamepad button for whoever is playing.

```js
print("SCORE " + score, 4, 4, 5);
print("GAME OVER", 44, 60, 8, 2);
print("PRESS {A} TO START", 40, 100);
```

### `textw(text, scale?)`
How many pixels wide some text is. Use it to center text.

```js
const msg = "YOU WIN!";
print(msg, (W - textw(msg)) / 2, 60);
```

---

## 5. Sprites and the map

A **sprite** is an 8×8 picture from the SPRITES tab. There are **256 of them (0-255)**, laid out as a 16×16 grid; the number under each one is the number you use in code. Sprite 0 is usually left empty.

The **map** is a grid of **128 × 64 tiles**, drawn in the MAP tab. Each tile is a sprite number, so one tile covers 8×8 pixels and the whole map is 1024 × 512 pixels (about 6 screens wide and 3½ tall). The map has two **layers**: GROUND (floors and walls) and TOP (treetops and roofs that cover the player).

**Pixels vs tiles:** the map counts in tiles, the screen counts in pixels. To find the tile under pixel (x, y), divide by 8 and round down: `flr(x / 8)`. To find the pixel where tile (tx, ty) starts, multiply by 8.

### `spr(n, x, y, opts?)`
Draw sprite `n` with its top-left corner at x, y. `opts` is optional, and may contain:

- `flipX: true` mirror left-to-right (face the other way); `flipY: true` upside down.
- `w`, `h`: draw a block of sprites, `w` across and `h` down, for something bigger than 8×8. `spr(1, x, y, { w: 2, h: 2 })` draws sprites 1, 2, 17 and 18 as one 16×16 picture.
- `pal`: use palette 0-7 instead of the sprite's own (a red enemy and a blue one from the same drawing).
- `opaque: true`: draw slot 0 instead of leaving it see-through.

```js
spr(1, x, y);
spr(1, x, y, { flipX: facingLeft });
spr(32, boss.x, boss.y, { w: 2, h: 2, pal: 7 });
```

### `map(cx?, cy?, sx?, sy?, w?, h?, opts?)`
Draw the GROUND layer. With no numbers it draws the whole map from the top-left corner of the world, which together with `camera()` is usually all you need. The numbers pick a piece of it: start at map tile (cx, cy), put it at screen pixel (sx, sy), and draw `w` × `h` tiles. `opts` may contain `pal` and `opaque` like `spr`. Tiles holding sprite 0 are left empty.

```js
map();                       // the whole ground layer
map(16, 0, 0, 0, 20, 18);    // just the second room
```

### `maptop(cx?, cy?, sx?, sy?, w?, h?, opts?)`
Draw the TOP layer, with the same numbers as `map()`. Call it **after** drawing your sprites so the top layer covers them.

```js
map(); spr(1, x, y); maptop();
```

### `mget(tx, ty, layer?)`
Which sprite number is on map tile (tx, ty). Outside the map it's 0. Add `"top"` to read the TOP layer.

```js
const tile = mget(flr(x / 8), flr(y / 8));
if (tile === 9) touchedDoor();
```

### `mset(tx, ty, n, layer?)`
Put sprite `n` on map tile (tx, ty). 0 empties the tile. Use it to remove a collected coin or a broken block. Add `"top"` to change the TOP layer. It only changes the running game: your map in the MAP tab is untouched.

```js
mset(tx, ty, 0);   // the coin is gone
```

### Sprite flags: `fget(n, bit?)` and `fset(n, bit, on)`
Each sprite has **8 on/off flags, numbered 0-7**, set with the little buttons in the SPRITES tab. They mean whatever you decide, except **flag 0, which means "solid"** to `solid()` and `move()`.

`fget(n, bit)` is true if flag `bit` of sprite `n` is on. `fset(n, bit, on)` switches it from code.

```js
if (fget(mget(tx, ty), 1)) collectCoin();   // you chose flag 1 = coin
fset(20, 0, false);                         // the gate (sprite 20) is open now
```

(`fget(n)` with no bit gives all 8 flags as one number, and `fset(n, number)` sets all 8 at once. You'll rarely need that.)

### `sget(x, y)`
Read one pixel of the sprite sheet: the slot (0-3) at pixel x, y of the whole 128×128 sheet. Useful for using a sprite as a texture or a little level picture.

```js
const slot = sget(8, 0);   // top-left pixel of sprite 1
```

### `bank(n?, first?, last?)`
A game can have **8 sprite sheets (0-7)**, but only one is loaded at a time, like real handhelds. Every game starts on sheet 0. `bank(n)` swaps sheet `n` in, for example a cave tileset. `bank(n, first, last)` swaps only sprites `first` to `last`, so the hero can stay. `bank()` says which sheet was loaded last.

```js
bank(2, 64, 255);   // cave tiles, same hero (sprites 0-63 stay)
```

---

## 6. Buttons

The console has 8 buttons. Write their names in quotes:

| Button | Name in code | Keyboard (player 1) | Keyboard (player 2) |
|---|---|---|---|
| D-pad left | `"left"` | ← | A |
| D-pad right | `"right"` | → | D |
| D-pad up | `"up"` | ↑ | W |
| D-pad down | `"down"` | ↓ | S |
| A | `"a"` | Z | Q |
| B | `"b"` | X | E |
| Start | `"start"` | Enter | 1 |
| Select | `"select"` | Shift | 2 |

A gamepad and the on-screen buttons work too. The first gamepad is player 1, the second is player 2.

### `btn(b, player?)`
True **the whole time** button `b` is held down. Use it for walking and anything else that keeps going.

```js
if (btn("left"))  x -= 1;
if (btn("right")) x += 1;
```

### `btnp(b, player?)`
True **only on the frame the button goes down**. Holding it doesn't repeat. Use it for jumping, shooting and menus, so one press does one thing.

```js
if (btnp("a")) vy = -3;    // jump once per press
```

For player 2, add `2`: `btn("left", 2)`. (Numbers 0-7 also work in place of names, in the order of the table, but names are easier to read.)

---

## 7. Shortcuts: collisions, animation, text boxes

Jobs almost every game needs, built in so you don't have to get the fiddly parts right yourself.

A "thing" here is any object with `x` and `y` (its top-left corner), and `w` and `h` if it isn't 8×8:

```js
let player = { x: 20, y: 40 };             // 8×8
let boss   = { x: 90, y: 30, w: 16, h: 16 };
```

### `solid(x, y)`
Is there a wall at pixel x, y? True if the GROUND map tile there is a sprite with **flag 0** switched on.

```js
if (solid(p.x + 4, p.y + 8)) onFloor = true;
```

### `overlap(a, b)`
Are two things touching?

```js
if (overlap(player, coin)) score += 1;
```

### `move(obj, dx, dy)`
Move `obj` by `dx` across and `dy` down, stopping right at walls (flag 0 tiles), and sliding along them instead of sticking. It changes `obj.x` and `obj.y` for you and tells you what happened: `{ x, y, ground }`, where `x` is true if it bumped something sideways, `y` if it bumped up or down, and `ground` if it's standing on something.

```js
p.vy += 0.2;                        // gravity
const hit = move(p, p.vx, p.vy);
if (hit.y) p.vy = 0;                // landed, or hit the ceiling
if (hit.ground && btnp("a")) p.vy = -3;
```

### `anim(frames, speed?, start?)`
Which sprite of a looping animation to show right now. `frames` is a list of sprite numbers; `speed` is how many game frames each picture lasts (default 8). `start` is the `frame()` the animation began on, so it starts from its first picture.

```js
spr(walking ? anim([1, 2, 3, 2]) : 1, x, y);
```

### `say(text, opts?)`
Show a text box at the bottom of the screen that types itself out. The game holds still (`update()` isn't called) until the player presses A (or B) to finish it; `draw()` keeps going so the world stays on screen. Several `say()` calls show one after another, and long text is split into pages for you.

`opts` may contain `who` (a name shown on the box), `top: true` (put the box at the top), `speed` (letters per frame, default 1) and `sound: false` (no typing blips). A plain text second argument is the same as `{ who }`.

```js
say("Welcome to the village!", { who: "ELDER" });
say("Take this sword.", "ELDER");
```

### `talking()`
True while a `say()` box is showing. Use it so pressing A to close a box doesn't also start the next conversation.

```js
if (!talking() && overlap(p, elder) && btnp("a")) say("Hello again!");
```

---

## 8. Effects ("juice")

Small touches that make a game feel alive. Each is one line; the console updates them every frame for you.

### `burst(x, y, color?, count?, opts?)`
A puff of particles at x, y. `color` is one color (default 12, yellow) or a list that the particles fade through as they die out. `count` is how many (default 10). `opts` may contain `speed` (default 1.5), `life` in frames (default 30), `gravity` (try 0.1), `size` (pixels, default 1), and `angle` and `spread` in radians to aim them.

```js
burst(coin.x + 4, coin.y + 4, [12, 11, 5], 12);
burst(p.x + 4, p.y + 8, 3, 6, { angle: -PI / 2, gravity: 0.1 });   // dust kicked up
```

### `particles()`
Draw the particles now. You only need it to choose what goes on top: particles are otherwise drawn after your `draw()`, on top of everything.

```js
map(); particles(); print(score, 4, 4);   // score stays on top of sparks
```

### `tween(obj, to, frames?, ease?)`
Slide numbers in `obj` to new values over `frames` frames (default 30; 60 frames = 1 second). `ease` is how it speeds up and slows down: `"out"` (default), `"in"`, `"inout"`, `"linear"`, `"back"`, `"bounce"` or `"elastic"`. Instead of a name you can give `{ ease, delay, then }`, where `delay` waits that many frames first and `then` is a function to run when it finishes. It returns a handle: `handle.done` becomes true at the end, and `handle.stop()` cancels it.

```js
tween(menu, { y: 40 }, 30, "back");
tween(door, { y: door.y - 16 }, 45, { ease: "inout", then: () => say("It's open!") });
```

### `ease(t, kind?)`
The eased version of `t`, a number from 0 to 1, using the same names as `tween`. For when you want to animate something yourself.

```js
y = 100 - ease(timer / 60, "bounce") * 60;
```

### `shake(amount?, frames?)`
Shake the screen by up to `amount` pixels (default 3), calming down over `frames` frames (default 10).

```js
shake(4, 15);   // the player got hit
```

---

## 9. Scenes

Bigger games have parts: a title screen, the level, a game over screen. Make each one an object with its own `init`, `update` and `draw`, and switch between them with `scene()`.

### `scene(obj, how?)`
Switch to `obj`: its `init()` runs once, then its `update()` and `draw()` run every frame. Add `"fade"` to fade through black. `scene()` with nothing tells you which scene is on now. If you also wrote plain `update()` and `draw()` functions, they still run, before the scene's.

```js
const title = {
  draw() { cls(0); print("PRESS {A}", 60, 70); },
  update() { if (btnp("a")) scene(playing, "fade"); },
};
const playing = {
  init() { score = 0; },
  update() { /* the game */ },
  draw() { cls(18); map(); },
};
function init() { scene(title); }
```

---

## 10. Sound and music

The sound chip has **4 channels**, each playing one note at a time:

| Channel | Sound | Good for |
|---|---|---|
| 0 | pulse | melody, jump and coin sounds |
| 1 | pulse | a second melody, effects |
| 2 | wave | bass and soft tones (shape it with `wave()`) |
| 3 | noise | drums, explosions, footsteps |

**Notes** are written as a letter, an optional `#` (sharp) or `b` (flat), and an octave number: `"C4"` is middle C, `"C5"` is one octave higher, `"F#3"` and `"Bb5"` work too. You can also use a MIDI number (60 is middle C).

Sound effects and music share the channels: while an effect plays on a channel, the music on that channel goes quiet, then comes back.

### `sfx(n, ch?)`
Play sound effect `n` (0-31) that you made in the SFX tab. It plays on its usual channel unless you give `ch`. This is the easiest way to add sound.

```js
if (overlap(p, coin)) sfx(0);
```

### `music(n?)`
Play song `n` (0-7) from the MUSIC tab. It repeats if the song is set to loop there. `music()` stops the music.

```js
function init() { music(0); }
```

### `sound(ch, note, secs?, vol?, opts?)`
Play one note on channel `ch` right now, for `secs` seconds (default 0.2) at volume `vol` from 0 to 1 (default 0.5). `opts` may contain `duty` (0-3, the pulse shape: 0 is thin and buzzy, 2 is the classic square), `slide` (bend the pitch by this many semitones over the note: 12 is up an octave, -12 down), and `decay: true` (fade out over the note instead of stopping sharply).

```js
sound(0, "C5", 0.1, 0.5, { slide: 12 });   // a jump "boing"
sound(3, "C3", 0.3, 0.6, { decay: true }); // an explosion
```

### `play(ch, notes, opts?)`
Play a tune on one channel. `notes` is a list of steps separated by spaces; each step is an 8th note. A note name plays it, `"-"` holds the note before one step longer, and `"."` is a rest. `opts` may contain `bpm` (speed, default 120), `vol` (0-1, default 0.5), `loop: true` (repeat forever), `duty` and `decay` like `sound`.

```js
play(0, "C4 E4 G4 - . C5", { bpm: 140 });
play(2, "C2 . G2 . A2 . G2 .", { loop: true });
```

### `quiet(ch?)`
Stop whatever `sound()` or `play()` started on channel `ch`. `quiet()` with nothing stops every channel and the music too.

```js
quiet(2);
```

### `wave(samples)`
Change the shape of the wave channel (2): a list of 32 numbers from 0 to 15, one cycle of the sound. Smooth shapes sound soft, jagged ones sound buzzy.

```js
wave([0,2,4,6,8,10,12,14,15,14,12,10,8,6,4,2, 0,2,4,6,8,10,12,14,15,14,12,10,8,6,4,2]);
```

---

## 11. Time

The game runs at a steady **60 frames per second**: `update()` is called 60 times a second however fast the computer is. That means "add 1 to x every update" moves 60 pixels per second on every computer.

### `frame()`
How many frames since the game started: 0, 1, 2, ... Good for doing something every so often.

```js
if (frame() % 60 === 0) spawnEnemy();   // once a second
```

### `t()`
How many seconds since the game started (`frame()` divided by 60), with decimals. Good for smooth motion.

```js
const bob = sin(t() * 4) * 2;
spr(5, x, y + bob);
```

To count time yourself, use a variable: `timer += 1` in `update()` is one more frame, so `timer >= 120` means two seconds have passed.

---

## 12. Math and random numbers

### Random numbers

### `rnd(n?)`
A random number from 0 up to (not including) `n`, with decimals. `rnd()` is between 0 and 1.

```js
coin.x = rnd(W - 8);
if (rnd() < 0.25) dropHeart();   // a 1-in-4 chance
```

### `rndi(n)`
A random **whole** number from 0 to n - 1.

```js
const roll = rndi(6) + 1;   // a dice roll, 1 to 6
const pick = colors[rndi(colors.length)];
```

### Rounding

### `flr(v)`
Round **down** to a whole number: `flr(3.7)` is 3. Use it to turn pixels into map tiles.

```js
const tx = flr(x / 8);
```

### `ceil(v)`
Round **up**: `ceil(3.2)` is 4.

```js
const pages = ceil(items / 5);
```

### `round(v)`
Round to the nearest whole number: `round(3.5)` is 4, `round(3.4)` is 3.

```js
print(round(speed), 4, 4);
```

### Sizes and limits

### `abs(v)`
The number without its minus sign: `abs(-3)` is 3. Handy for "how far apart", whichever side.

```js
if (abs(enemy.x - p.x) < 40) chase = true;
```

### `sgn(v)`
-1 if `v` is negative, otherwise 1. Which way something is going.

```js
x += sgn(target - x);   // step one pixel towards the target
```

### `min(a, b, ...)` and `max(a, b, ...)`
The smallest or the biggest of the numbers.

```js
hp = min(hp + 1, maxHp);   // heal, but not past the max
hp = max(hp - 1, 0);       // hurt, but not below 0
```

### `clamp(v, lo, hi)`
Keep `v` between `lo` and `hi`.

```js
x = clamp(x, 0, W - 8);
```

### `lerp(a, b, k)`
Blend from `a` to `b`. `k` = 0 gives `a`, 1 gives `b`, 0.1 moves a tenth of the way. Done every frame, it makes smooth, slowing-down movement.

```js
camX = lerp(camX, p.x - 76, 0.1);   // a camera that glides
```

### Distances and angles

### `sqrt(v)`
Square root. `sqrt(dx * dx + dy * dy)` is the distance between two points.

```js
const dx = e.x - p.x, dy = e.y - p.y;
if (sqrt(dx * dx + dy * dy) < 30) alert = true;
```

### `sin(angle)` and `cos(angle)`
Smooth waves between -1 and 1. Angles are in **radians**: a full turn is `2 * PI`. Use `sin` for bobbing and floating; use `cos` for x and `sin` for y to move in a circle.

```js
y = 60 + sin(t() * 3) * 10;                // float up and down
x = 80 + cos(t()) * 30; y = 72 + sin(t()) * 30;   // circle the middle
```

### `atan2(dy, dx)`
The angle (in radians) that points along dx, dy. Use it to aim at something, then `cos` and `sin` to move that way. Note that **dy comes first**.

```js
const a = atan2(p.y - e.y, p.x - e.x);   // from the enemy to the player
e.x += cos(a); e.y += sin(a);            // move 1 pixel towards them
```

### `PI`
The number π, about 3.14159: half a turn in radians. A full turn is `2 * PI`, a quarter turn is `PI / 2`.

```js
burst(x, y, 12, 8, { angle: -PI / 2 });   // sparks shooting up
```

---

## 13. Saving

Saved values stay after the game is closed, so you can keep a high score. Each game has its own saves.

### `save(key, value)`
Keep `value` (a number, text, list or object) under the name `key`. `save(key, null)` forgets it.

```js
if (score > best) { best = score; save("best", best); }
```

### `load(key, fallback?)`
Get a saved value back, or `fallback` if nothing was saved yet (for example, the first time anyone plays).

```js
function init() { best = load("best", 0); }
```

---

## 14. Debugging

Tools for finding out why your game isn't doing what you expect. Their output appears in the panel under the console.

### `log(...values)`
Print values in the panel. Give it as many as you like.

```js
log("jumped! vy =", vy);
```

### `watch(name, value)`
Show a value live in the DEBUG panel, updated every frame. Better than `log` for numbers that change all the time.

```js
function update() { watch("vy", vy); }
```

### `hitbox(x, y, w, h, c?)`
Outline a box, but only when HITBOXES is switched on in DEBUG. Use it to see the boxes your collision code is really using.

```js
hitbox(p.x, p.y, 8, 8);
```

---

## 15. Your own variables

Everything above is built in. Everything else in a game (score, lives, the player's position, a list of enemies) is a variable **you** make:

```js
let score = 0;                    // a number that changes
const GRAVITY = 0.2;              // a number that never changes
let player = { x: 20, y: 40 };    // a thing with parts
let enemies = [];                 // a list of things
```

- Make them at the **top** of your code, outside any function, so `init`, `update` and `draw` can all use them.
- Use `let` for anything that changes and `const` for settings that don't. Changing a `const` is an error.
- Give them their starting values in `init()` too, so pressing RUN again starts a fresh game.
- You can use a built-in name for your own variable (for example `let t = 0`), but then you can't call that built-in in the same code. Picking a different name is clearer.

When something goes wrong, the error screen explains it in plain words and often suggests the name you meant. The LEARN tab walks through all of this one step at a time.
