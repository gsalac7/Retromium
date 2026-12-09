// =====================================================================
//  api-reference.js: the LEARN tab's "API reference" lesson.
// ---------------------------------------------------------------------
//  MADE BY A SCRIPT from docs/api.md: don't edit it here. Edit
//  docs/api.md, then run  npm run api-lesson  to rebuild this file.
// =====================================================================

export const API_REFERENCE = {
  id: 'api',
  title: 'API reference',
  genre: 'Basics',
  level: 'Look it up',
  summary: 'Every built-in function and value, with an example: drawing, sprites, the map, buttons, sound, time, math, saving.',
  doc: [
    [
      "h1",
      "Retromium API reference"
    ],
    [
      "p",
      "Everything a Retromium game can use without writing it yourself: every built-in function, every built-in value, and the numbers (colors, buttons, channels) those functions expect. Each one has a short example you can paste into the CODE tab."
    ],
    [
      "p",
      "The same descriptions show up inside Retromium: hover over a name in the code editor, or start typing one, and a hint pops up. The cheat sheet next to the code editor is the one-screen version of this page."
    ],
    [
      "h2",
      "The three functions you write"
    ],
    [
      "p",
      "Retromium calls these for you. You never call them yourself."
    ],
    [
      "h3",
      "<code>init()</code>"
    ],
    [
      "p",
      "Runs <b>once</b>, when the game starts. Give your variables their starting values here, so pressing RUN again starts a fresh game."
    ],
    [
      "code",
      "let x, y, score;\nfunction init() {\n  x = 76; y = 68; score = 0;\n}"
    ],
    [
      "h3",
      "<code>update()</code>"
    ],
    [
      "p",
      "Runs <b>60 times a second</b>. Read the buttons, move things, check what's touching. Don't draw here."
    ],
    [
      "code",
      "function update() {\n  if (btn(\"right\")) x += 1;\n}"
    ],
    [
      "h3",
      "<code>draw()</code>"
    ],
    [
      "p",
      "Runs right after every <code>update()</code>. Clear the screen, then draw everything again in its new place. Things drawn later cover things drawn earlier."
    ],
    [
      "code",
      "function draw() {\n  cls(0);          // clear to black\n  spr(1, x, y);    // draw sprite 1 where the player is\n}"
    ],
    [
      "p",
      "Every one of them is optional: a game with only <code>draw()</code> is fine."
    ],
    [
      "h2",
      "The screen, x and y"
    ],
    [
      "p",
      "The screen is <b>160 pixels wide and 144 tall</b>. A position is two numbers:"
    ],
    [
      "ul",
      [
        "<b>x</b> counts pixels from the <b>left</b> edge: 0 is the left, 159 is the right.",
        "<b>y</b> counts pixels from the <b>top</b> edge: 0 is the top, 143 is the bottom. <b>Bigger y is lower down</b>, which is the opposite of math class."
      ]
    ],
    [
      "h3",
      "<code>W</code>"
    ],
    [
      "p",
      "The screen width, <b>160</b>. Use <code>W</code> instead of typing 160, so your code says what it means."
    ],
    [
      "code",
      "x = clamp(x, 0, W - 8);   // keep an 8-pixel-wide player on screen"
    ],
    [
      "h3",
      "<code>H</code>"
    ],
    [
      "p",
      "The screen height, <b>144</b>."
    ],
    [
      "code",
      "if (y > H) lives -= 1;    // fell off the bottom"
    ],
    [
      "p",
      "The middle of the screen is <code>(W / 2, H / 2)</code>, which is (80, 72). Sprites and boxes are placed by their <b>top-left corner</b>, so to center an 8×8 sprite you draw it at (76, 68)."
    ],
    [
      "h3",
      "<code>camera(x?, y?)</code>"
    ],
    [
      "p",
      "Moves the view over a world bigger than the screen. After <code>camera(100, 0)</code>, something drawn at x = 100 appears at the left edge of the screen. <code>camera()</code> puts the view back to (0, 0). Call it at the top of <code>draw()</code>, then draw your HUD (score, lives) after <code>camera()</code> so it stays still."
    ],
    [
      "code",
      "function draw() {\n  cls(0);\n  camera(player.x - 76, 0);   // keep the player in the middle\n  map();\n  spr(1, player.x, player.y);\n  camera();                   // back to the screen for the HUD\n  print(\"SCORE \" + score, 4, 4);\n}"
    ],
    [
      "h2",
      "Colors and palettes"
    ],
    [
      "h3",
      "The 32 colors"
    ],
    [
      "p",
      "Every pixel on screen is one of these 32 colors. Wherever a function asks for a color <code>c</code> (<code>cls</code>, <code>pset</code>, <code>line</code>, <code>rect</code>, <code>circ</code>, <code>print</code>, <code>burst</code> and so on), give it one of these numbers."
    ],
    [
      "table",
      [
        [
          "#",
          "Color",
          "#",
          "Color",
          "#",
          "Color",
          "#",
          "Color"
        ],
        [
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#0d0b14\"></span>0",
          "near-black",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#e8484d\"></span>8",
          "red",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#6cc04a\"></span>16",
          "green",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#b070d8\"></span>24",
          "light purple"
        ],
        [
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#2e2a3a\"></span>1",
          "dark gray",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#ff9a8a\"></span>9",
          "pink",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#c4f08a\"></span>17",
          "pale green",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#f0b8f0\"></span>25",
          "pale pink"
        ],
        [
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#5d5a6e\"></span>2",
          "gray",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#7a3a10\"></span>10",
          "brown-orange",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#123a5a\"></span>18",
          "dark blue",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#4a2c1c\"></span>26",
          "dark brown"
        ],
        [
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#9a97a8\"></span>3",
          "light gray",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#d9761c\"></span>11",
          "orange",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#1f6fb0\"></span>19",
          "blue",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#8a5a34\"></span>27",
          "brown"
        ],
        [
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#d6d4de\"></span>4",
          "very light gray",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#f7c23a\"></span>12",
          "yellow",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#4fb0e8\"></span>20",
          "sky blue",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#d8a070\"></span>28",
          "tan"
        ],
        [
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#fbf7f3\"></span>5",
          "white",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#fff2a0\"></span>13",
          "pale yellow",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#a8e4f8\"></span>21",
          "pale blue",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#ffd8b0\"></span>29",
          "skin"
        ],
        [
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#4a1424\"></span>6",
          "dark red",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#0f3a2a\"></span>14",
          "dark green",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#2c1a4a\"></span>22",
          "dark purple",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#0f380f\"></span>30",
          "handheld dark green"
        ],
        [
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#a3283a\"></span>7",
          "crimson",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#2c7a3c\"></span>15",
          "forest green",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#6a3a9a\"></span>23",
          "purple",
          "<span style=\"display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:middle;border:1px solid #0008;background:#9bbc0f\"></span>31",
          "handheld light green"
        ]
      ]
    ],
    [
      "p",
      "They come in <b>ramps</b>, dark to light: grays 0-5, reds 6-9, oranges and yellows 10-13, greens 14-17, blues 18-21, purples 22-25, browns and skin 26-29. To shade something, use the next number down in its ramp. The exact colors are in src/console/specs.js."
    ],
    [
      "p",
      "If you leave the color out, shapes and text are drawn in <b>5 (white)</b> and <code>cls()</code> clears to <b>0 (black)</b>."
    ],
    [
      "h3",
      "Palettes"
    ],
    [
      "p",
      "Sprites and map tiles don't store real colors. Each pixel of a sprite is a number from <b>0 to 3</b>, a \"slot\", and the sprite's <b>palette</b> says which of the 32 colors each slot shows. There are <b>8 palettes (0-7)</b> of 4 slots each. <b>Slot 0 is see-through</b>: it isn't drawn, so the background shows through."
    ],
    [
      "p",
      "You pick a sprite's palette in the SPRITES tab. Changing a palette in code changes every sprite that uses it at once, which is how old games made things flash or glow."
    ],
    [
      "h3",
      "<code>setpal(p, slot, c)</code>"
    ],
    [
      "p",
      "Make slot <code>slot</code> (0-3) of palette <code>p</code> (0-7) show color <code>c</code> (0-31)."
    ],
    [
      "code",
      "setpal(2, 1, 8);   // palette 2's slot 1 turns red"
    ],
    [
      "h3",
      "<code>getpal(p, slot)</code>"
    ],
    [
      "p",
      "Which color (0-31) slot <code>slot</code> of palette <code>p</code> shows right now. Handy for saving a color before you change it."
    ],
    [
      "code",
      "const old = getpal(2, 1);\nsetpal(2, 1, 5);       // flash white...\n// later: setpal(2, 1, old);"
    ],
    [
      "h2",
      "Drawing shapes and text"
    ],
    [
      "p",
      "Call these from <code>draw()</code>. In every one, <code>c</code> is a color from 0 to 31 and is optional."
    ],
    [
      "h3",
      "<code>cls(c?)</code>"
    ],
    [
      "p",
      "Fill the whole screen with color <code>c</code> (default 0, black). Start <code>draw()</code> with it, or last frame's picture stays behind."
    ],
    [
      "code",
      "cls(18);   // dark blue sky"
    ],
    [
      "h3",
      "<code>pset(x, y, c?)</code>"
    ],
    [
      "p",
      "Color one pixel."
    ],
    [
      "code",
      "pset(80, 72, 12);   // a yellow dot in the middle"
    ],
    [
      "h3",
      "<code>pget(x, y)</code>"
    ],
    [
      "p",
      "The color number (0-31) of the pixel at x, y on the screen right now."
    ],
    [
      "code",
      "if (pget(x, y + 8) === 15) onGrass = true;"
    ],
    [
      "h3",
      "<code>line(x0, y0, x1, y1, c?)</code>"
    ],
    [
      "p",
      "A straight line from (x0, y0) to (x1, y1)."
    ],
    [
      "code",
      "line(0, 120, 159, 120, 3);   // a gray floor line"
    ],
    [
      "h3",
      "<code>rect(x, y, w, h, c?)</code>"
    ],
    [
      "p",
      "The outline of a box <code>w</code> pixels wide and <code>h</code> tall, with its top-left corner at x, y."
    ],
    [
      "code",
      "rect(10, 10, 30, 20, 5);"
    ],
    [
      "h3",
      "<code>rectfill(x, y, w, h, c?)</code>"
    ],
    [
      "p",
      "The same box, filled in."
    ],
    [
      "code",
      "rectfill(0, 128, W, 16, 15);   // grass along the bottom"
    ],
    [
      "h3",
      "<code>circ(x, y, r, c?)</code>"
    ],
    [
      "p",
      "The outline of a circle centered on x, y with radius <code>r</code>."
    ],
    [
      "code",
      "circ(80, 72, 20, 20);"
    ],
    [
      "h3",
      "<code>circfill(x, y, r, c?)</code>"
    ],
    [
      "p",
      "A filled circle."
    ],
    [
      "code",
      "circfill(130, 25, 10, 12);   // the sun"
    ],
    [
      "h3",
      "<code>print(text, x?, y?, c?, scale?)</code>"
    ],
    [
      "p",
      "Write text. Letters are 3 pixels wide with 1 pixel of space (so 4 pixels each) and 5 pixels tall; lowercase is shown as capitals. <code>scale</code> 2 or 3 makes it bigger. <code>\"\\n\"</code> starts a new line. It returns the x position just after the text."
    ],
    [
      "p",
      "<code>{A}</code>, <code>{B}</code>, <code>{DPAD}</code>, <code>{START}</code> and <code>{SELECT}</code> in the text turn into the right key or gamepad button for whoever is playing."
    ],
    [
      "code",
      "print(\"SCORE \" + score, 4, 4, 5);\nprint(\"GAME OVER\", 44, 60, 8, 2);\nprint(\"PRESS {A} TO START\", 40, 100);"
    ],
    [
      "h3",
      "<code>textw(text, scale?)</code>"
    ],
    [
      "p",
      "How many pixels wide some text is. Use it to center text."
    ],
    [
      "code",
      "const msg = \"YOU WIN!\";\nprint(msg, (W - textw(msg)) / 2, 60);"
    ],
    [
      "h2",
      "Sprites and the map"
    ],
    [
      "p",
      "A <b>sprite</b> is an 8×8 picture from the SPRITES tab. There are <b>256 of them (0-255)</b>, laid out as a 16×16 grid; the number under each one is the number you use in code. Sprite 0 is usually left empty."
    ],
    [
      "p",
      "The <b>map</b> is a grid of <b>128 × 64 tiles</b>, drawn in the MAP tab. Each tile is a sprite number, so one tile covers 8×8 pixels and the whole map is 1024 × 512 pixels (about 6 screens wide and 3½ tall). The map has two <b>layers</b>: GROUND (floors and walls) and TOP (treetops and roofs that cover the player)."
    ],
    [
      "p",
      "<b>Pixels vs tiles:</b> the map counts in tiles, the screen counts in pixels. To find the tile under pixel (x, y), divide by 8 and round down: <code>flr(x / 8)</code>. To find the pixel where tile (tx, ty) starts, multiply by 8."
    ],
    [
      "h3",
      "<code>spr(n, x, y, opts?)</code>"
    ],
    [
      "p",
      "Draw sprite <code>n</code> with its top-left corner at x, y. <code>opts</code> is optional, and may contain:"
    ],
    [
      "ul",
      [
        "<code>flipX: true</code> mirror left-to-right (face the other way); <code>flipY: true</code> upside down.",
        "<code>w</code>, <code>h</code>: draw a block of sprites, <code>w</code> across and <code>h</code> down, for something bigger than 8×8. <code>spr(1, x, y, { w: 2, h: 2 })</code> draws sprites 1, 2, 17 and 18 as one 16×16 picture.",
        "<code>pal</code>: use palette 0-7 instead of the sprite's own (a red enemy and a blue one from the same drawing).",
        "<code>opaque: true</code>: draw slot 0 instead of leaving it see-through."
      ]
    ],
    [
      "code",
      "spr(1, x, y);\nspr(1, x, y, { flipX: facingLeft });\nspr(32, boss.x, boss.y, { w: 2, h: 2, pal: 7 });"
    ],
    [
      "h3",
      "<code>map(cx?, cy?, sx?, sy?, w?, h?, opts?)</code>"
    ],
    [
      "p",
      "Draw the GROUND layer. With no numbers it draws the whole map from the top-left corner of the world, which together with <code>camera()</code> is usually all you need. The numbers pick a piece of it: start at map tile (cx, cy), put it at screen pixel (sx, sy), and draw <code>w</code> × <code>h</code> tiles. <code>opts</code> may contain <code>pal</code> and <code>opaque</code> like <code>spr</code>. Tiles holding sprite 0 are left empty."
    ],
    [
      "code",
      "map();                       // the whole ground layer\nmap(16, 0, 0, 0, 20, 18);    // just the second room"
    ],
    [
      "h3",
      "<code>maptop(cx?, cy?, sx?, sy?, w?, h?, opts?)</code>"
    ],
    [
      "p",
      "Draw the TOP layer, with the same numbers as <code>map()</code>. Call it <b>after</b> drawing your sprites so the top layer covers them."
    ],
    [
      "code",
      "map(); spr(1, x, y); maptop();"
    ],
    [
      "h3",
      "<code>mget(tx, ty, layer?)</code>"
    ],
    [
      "p",
      "Which sprite number is on map tile (tx, ty). Outside the map it's 0. Add <code>\"top\"</code> to read the TOP layer."
    ],
    [
      "code",
      "const tile = mget(flr(x / 8), flr(y / 8));\nif (tile === 9) touchedDoor();"
    ],
    [
      "h3",
      "<code>mset(tx, ty, n, layer?)</code>"
    ],
    [
      "p",
      "Put sprite <code>n</code> on map tile (tx, ty). 0 empties the tile. Use it to remove a collected coin or a broken block. Add <code>\"top\"</code> to change the TOP layer. It only changes the running game: your map in the MAP tab is untouched."
    ],
    [
      "code",
      "mset(tx, ty, 0);   // the coin is gone"
    ],
    [
      "h3",
      "Sprite flags: <code>fget(n, bit?)</code> and <code>fset(n, bit, on)</code>"
    ],
    [
      "p",
      "Each sprite has <b>8 on/off flags, numbered 0-7</b>, set with the little buttons in the SPRITES tab. They mean whatever you decide, except <b>flag 0, which means \"solid\"</b> to <code>solid()</code> and <code>move()</code>."
    ],
    [
      "p",
      "<code>fget(n, bit)</code> is true if flag <code>bit</code> of sprite <code>n</code> is on. <code>fset(n, bit, on)</code> switches it from code."
    ],
    [
      "code",
      "if (fget(mget(tx, ty), 1)) collectCoin();   // you chose flag 1 = coin\nfset(20, 0, false);                         // the gate (sprite 20) is open now"
    ],
    [
      "p",
      "(<code>fget(n)</code> with no bit gives all 8 flags as one number, and <code>fset(n, number)</code> sets all 8 at once. You'll rarely need that.)"
    ],
    [
      "h3",
      "<code>sget(x, y)</code>"
    ],
    [
      "p",
      "Read one pixel of the sprite sheet: the slot (0-3) at pixel x, y of the whole 128×128 sheet. Useful for using a sprite as a texture or a little level picture."
    ],
    [
      "code",
      "const slot = sget(8, 0);   // top-left pixel of sprite 1"
    ],
    [
      "h3",
      "<code>bank(n?, first?, last?)</code>"
    ],
    [
      "p",
      "A game can have <b>8 sprite sheets (0-7)</b>, but only one is loaded at a time, like real handhelds. Every game starts on sheet 0. <code>bank(n)</code> swaps sheet <code>n</code> in, for example a cave tileset. <code>bank(n, first, last)</code> swaps only sprites <code>first</code> to <code>last</code>, so the hero can stay. <code>bank()</code> says which sheet was loaded last."
    ],
    [
      "code",
      "bank(2, 64, 255);   // cave tiles, same hero (sprites 0-63 stay)"
    ],
    [
      "h2",
      "Buttons"
    ],
    [
      "p",
      "The console has 8 buttons. Write their names in quotes:"
    ],
    [
      "table",
      [
        [
          "Button",
          "Name in code",
          "Keyboard (player 1)",
          "Keyboard (player 2)"
        ],
        [
          "D-pad left",
          "<code>\"left\"</code>",
          "←",
          "A"
        ],
        [
          "D-pad right",
          "<code>\"right\"</code>",
          "→",
          "D"
        ],
        [
          "D-pad up",
          "<code>\"up\"</code>",
          "↑",
          "W"
        ],
        [
          "D-pad down",
          "<code>\"down\"</code>",
          "↓",
          "S"
        ],
        [
          "A",
          "<code>\"a\"</code>",
          "Z",
          "Q"
        ],
        [
          "B",
          "<code>\"b\"</code>",
          "X",
          "E"
        ],
        [
          "Start",
          "<code>\"start\"</code>",
          "Enter",
          "1"
        ],
        [
          "Select",
          "<code>\"select\"</code>",
          "Shift",
          "2"
        ]
      ]
    ],
    [
      "p",
      "A gamepad and the on-screen buttons work too. The first gamepad is player 1, the second is player 2."
    ],
    [
      "h3",
      "<code>btn(b, player?)</code>"
    ],
    [
      "p",
      "True <b>the whole time</b> button <code>b</code> is held down. Use it for walking and anything else that keeps going."
    ],
    [
      "code",
      "if (btn(\"left\"))  x -= 1;\nif (btn(\"right\")) x += 1;"
    ],
    [
      "h3",
      "<code>btnp(b, player?)</code>"
    ],
    [
      "p",
      "True <b>only on the frame the button goes down</b>. Holding it doesn't repeat. Use it for jumping, shooting and menus, so one press does one thing."
    ],
    [
      "code",
      "if (btnp(\"a\")) vy = -3;    // jump once per press"
    ],
    [
      "p",
      "For player 2, add <code>2</code>: <code>btn(\"left\", 2)</code>. (Numbers 0-7 also work in place of names, in the order of the table, but names are easier to read.)"
    ],
    [
      "h2",
      "Shortcuts: collisions, animation, text boxes"
    ],
    [
      "p",
      "Jobs almost every game needs, built in so you don't have to get the fiddly parts right yourself."
    ],
    [
      "p",
      "A \"thing\" here is any object with <code>x</code> and <code>y</code> (its top-left corner), and <code>w</code> and <code>h</code> if it isn't 8×8:"
    ],
    [
      "code",
      "let player = { x: 20, y: 40 };             // 8×8\nlet boss   = { x: 90, y: 30, w: 16, h: 16 };"
    ],
    [
      "h3",
      "<code>solid(x, y)</code>"
    ],
    [
      "p",
      "Is there a wall at pixel x, y? True if the GROUND map tile there is a sprite with <b>flag 0</b> switched on."
    ],
    [
      "code",
      "if (solid(p.x + 4, p.y + 8)) onFloor = true;"
    ],
    [
      "h3",
      "<code>overlap(a, b)</code>"
    ],
    [
      "p",
      "Are two things touching?"
    ],
    [
      "code",
      "if (overlap(player, coin)) score += 1;"
    ],
    [
      "h3",
      "<code>move(obj, dx, dy)</code>"
    ],
    [
      "p",
      "Move <code>obj</code> by <code>dx</code> across and <code>dy</code> down, stopping right at walls (flag 0 tiles), and sliding along them instead of sticking. It changes <code>obj.x</code> and <code>obj.y</code> for you and tells you what happened: <code>{ x, y, ground }</code>, where <code>x</code> is true if it bumped something sideways, <code>y</code> if it bumped up or down, and <code>ground</code> if it's standing on something."
    ],
    [
      "code",
      "p.vy += 0.2;                        // gravity\nconst hit = move(p, p.vx, p.vy);\nif (hit.y) p.vy = 0;                // landed, or hit the ceiling\nif (hit.ground && btnp(\"a\")) p.vy = -3;"
    ],
    [
      "h3",
      "<code>anim(frames, speed?, start?)</code>"
    ],
    [
      "p",
      "Which sprite of a looping animation to show right now. <code>frames</code> is a list of sprite numbers; <code>speed</code> is how many game frames each picture lasts (default 8). <code>start</code> is the <code>frame()</code> the animation began on, so it starts from its first picture."
    ],
    [
      "code",
      "spr(walking ? anim([1, 2, 3, 2]) : 1, x, y);"
    ],
    [
      "h3",
      "<code>say(text, opts?)</code>"
    ],
    [
      "p",
      "Show a text box at the bottom of the screen that types itself out. The game holds still (<code>update()</code> isn't called) until the player presses A (or B) to finish it; <code>draw()</code> keeps going so the world stays on screen. Several <code>say()</code> calls show one after another, and long text is split into pages for you."
    ],
    [
      "p",
      "<code>opts</code> may contain <code>who</code> (a name shown on the box), <code>top: true</code> (put the box at the top), <code>speed</code> (letters per frame, default 1) and <code>sound: false</code> (no typing blips). A plain text second argument is the same as <code>{ who }</code>."
    ],
    [
      "code",
      "say(\"Welcome to the village!\", { who: \"ELDER\" });\nsay(\"Take this sword.\", \"ELDER\");"
    ],
    [
      "h3",
      "<code>talking()</code>"
    ],
    [
      "p",
      "True while a <code>say()</code> box is showing. Use it so pressing A to close a box doesn't also start the next conversation."
    ],
    [
      "code",
      "if (!talking() && overlap(p, elder) && btnp(\"a\")) say(\"Hello again!\");"
    ],
    [
      "h2",
      "Effects (\"juice\")"
    ],
    [
      "p",
      "Small touches that make a game feel alive. Each is one line; the console updates them every frame for you."
    ],
    [
      "h3",
      "<code>burst(x, y, color?, count?, opts?)</code>"
    ],
    [
      "p",
      "A puff of particles at x, y. <code>color</code> is one color (default 12, yellow) or a list that the particles fade through as they die out. <code>count</code> is how many (default 10). <code>opts</code> may contain <code>speed</code> (default 1.5), <code>life</code> in frames (default 30), <code>gravity</code> (try 0.1), <code>size</code> (pixels, default 1), and <code>angle</code> and <code>spread</code> in radians to aim them."
    ],
    [
      "code",
      "burst(coin.x + 4, coin.y + 4, [12, 11, 5], 12);\nburst(p.x + 4, p.y + 8, 3, 6, { angle: -PI / 2, gravity: 0.1 });   // dust kicked up"
    ],
    [
      "h3",
      "<code>particles()</code>"
    ],
    [
      "p",
      "Draw the particles now. You only need it to choose what goes on top: particles are otherwise drawn after your <code>draw()</code>, on top of everything."
    ],
    [
      "code",
      "map(); particles(); print(score, 4, 4);   // score stays on top of sparks"
    ],
    [
      "h3",
      "<code>tween(obj, to, frames?, ease?)</code>"
    ],
    [
      "p",
      "Slide numbers in <code>obj</code> to new values over <code>frames</code> frames (default 30; 60 frames = 1 second). <code>ease</code> is how it speeds up and slows down: <code>\"out\"</code> (default), <code>\"in\"</code>, <code>\"inout\"</code>, <code>\"linear\"</code>, <code>\"back\"</code>, <code>\"bounce\"</code> or <code>\"elastic\"</code>. Instead of a name you can give <code>{ ease, delay, then }</code>, where <code>delay</code> waits that many frames first and <code>then</code> is a function to run when it finishes. It returns a handle: <code>handle.done</code> becomes true at the end, and <code>handle.stop()</code> cancels it."
    ],
    [
      "code",
      "tween(menu, { y: 40 }, 30, \"back\");\ntween(door, { y: door.y - 16 }, 45, { ease: \"inout\", then: () => say(\"It's open!\") });"
    ],
    [
      "h3",
      "<code>ease(t, kind?)</code>"
    ],
    [
      "p",
      "The eased version of <code>t</code>, a number from 0 to 1, using the same names as <code>tween</code>. For when you want to animate something yourself."
    ],
    [
      "code",
      "y = 100 - ease(timer / 60, \"bounce\") * 60;"
    ],
    [
      "h3",
      "<code>shake(amount?, frames?)</code>"
    ],
    [
      "p",
      "Shake the screen by up to <code>amount</code> pixels (default 3), calming down over <code>frames</code> frames (default 10)."
    ],
    [
      "code",
      "shake(4, 15);   // the player got hit"
    ],
    [
      "h2",
      "Scenes"
    ],
    [
      "p",
      "Bigger games have parts: a title screen, the level, a game over screen. Make each one an object with its own <code>init</code>, <code>update</code> and <code>draw</code>, and switch between them with <code>scene()</code>."
    ],
    [
      "h3",
      "<code>scene(obj, how?)</code>"
    ],
    [
      "p",
      "Switch to <code>obj</code>: its <code>init()</code> runs once, then its <code>update()</code> and <code>draw()</code> run every frame. Add <code>\"fade\"</code> to fade through black. <code>scene()</code> with nothing tells you which scene is on now. If you also wrote plain <code>update()</code> and <code>draw()</code> functions, they still run, before the scene's."
    ],
    [
      "code",
      "const title = {\n  draw() { cls(0); print(\"PRESS {A}\", 60, 70); },\n  update() { if (btnp(\"a\")) scene(playing, \"fade\"); },\n};\nconst playing = {\n  init() { score = 0; },\n  update() { /* the game */ },\n  draw() { cls(18); map(); },\n};\nfunction init() { scene(title); }"
    ],
    [
      "h2",
      "Sound and music"
    ],
    [
      "p",
      "The sound chip has <b>4 channels</b>, each playing one note at a time:"
    ],
    [
      "table",
      [
        [
          "Channel",
          "Sound",
          "Good for"
        ],
        [
          "0",
          "pulse",
          "melody, jump and coin sounds"
        ],
        [
          "1",
          "pulse",
          "a second melody, effects"
        ],
        [
          "2",
          "wave",
          "bass and soft tones (shape it with <code>wave()</code>)"
        ],
        [
          "3",
          "noise",
          "drums, explosions, footsteps"
        ]
      ]
    ],
    [
      "p",
      "<b>Notes</b> are written as a letter, an optional <code>#</code> (sharp) or <code>b</code> (flat), and an octave number: <code>\"C4\"</code> is middle C, <code>\"C5\"</code> is one octave higher, <code>\"F#3\"</code> and <code>\"Bb5\"</code> work too. You can also use a MIDI number (60 is middle C)."
    ],
    [
      "p",
      "Sound effects and music share the channels: while an effect plays on a channel, the music on that channel goes quiet, then comes back."
    ],
    [
      "h3",
      "<code>sfx(n, ch?)</code>"
    ],
    [
      "p",
      "Play sound effect <code>n</code> (0-31) that you made in the SFX tab. It plays on its usual channel unless you give <code>ch</code>. This is the easiest way to add sound."
    ],
    [
      "code",
      "if (overlap(p, coin)) sfx(0);"
    ],
    [
      "h3",
      "<code>music(n?)</code>"
    ],
    [
      "p",
      "Play song <code>n</code> (0-7) from the MUSIC tab. It repeats if the song is set to loop there. <code>music()</code> stops the music."
    ],
    [
      "code",
      "function init() { music(0); }"
    ],
    [
      "h3",
      "<code>sound(ch, note, secs?, vol?, opts?)</code>"
    ],
    [
      "p",
      "Play one note on channel <code>ch</code> right now, for <code>secs</code> seconds (default 0.2) at volume <code>vol</code> from 0 to 1 (default 0.5). <code>opts</code> may contain <code>duty</code> (0-3, the pulse shape: 0 is thin and buzzy, 2 is the classic square), <code>slide</code> (bend the pitch by this many semitones over the note: 12 is up an octave, -12 down), and <code>decay: true</code> (fade out over the note instead of stopping sharply)."
    ],
    [
      "code",
      "sound(0, \"C5\", 0.1, 0.5, { slide: 12 });   // a jump \"boing\"\nsound(3, \"C3\", 0.3, 0.6, { decay: true }); // an explosion"
    ],
    [
      "h3",
      "<code>play(ch, notes, opts?)</code>"
    ],
    [
      "p",
      "Play a tune on one channel. <code>notes</code> is a list of steps separated by spaces; each step is an 8th note. A note name plays it, <code>\"-\"</code> holds the note before one step longer, and <code>\".\"</code> is a rest. <code>opts</code> may contain <code>bpm</code> (speed, default 120), <code>vol</code> (0-1, default 0.5), <code>loop: true</code> (repeat forever), <code>duty</code> and <code>decay</code> like <code>sound</code>."
    ],
    [
      "code",
      "play(0, \"C4 E4 G4 - . C5\", { bpm: 140 });\nplay(2, \"C2 . G2 . A2 . G2 .\", { loop: true });"
    ],
    [
      "h3",
      "<code>quiet(ch?)</code>"
    ],
    [
      "p",
      "Stop whatever <code>sound()</code> or <code>play()</code> started on channel <code>ch</code>. <code>quiet()</code> with nothing stops every channel and the music too."
    ],
    [
      "code",
      "quiet(2);"
    ],
    [
      "h3",
      "<code>wave(samples)</code>"
    ],
    [
      "p",
      "Change the shape of the wave channel (2): a list of 32 numbers from 0 to 15, one cycle of the sound. Smooth shapes sound soft, jagged ones sound buzzy."
    ],
    [
      "code",
      "wave([0,2,4,6,8,10,12,14,15,14,12,10,8,6,4,2, 0,2,4,6,8,10,12,14,15,14,12,10,8,6,4,2]);"
    ],
    [
      "h2",
      "Time"
    ],
    [
      "p",
      "The game runs at a steady <b>60 frames per second</b>: <code>update()</code> is called 60 times a second however fast the computer is. That means \"add 1 to x every update\" moves 60 pixels per second on every computer."
    ],
    [
      "h3",
      "<code>frame()</code>"
    ],
    [
      "p",
      "How many frames since the game started: 0, 1, 2, ... Good for doing something every so often."
    ],
    [
      "code",
      "if (frame() % 60 === 0) spawnEnemy();   // once a second"
    ],
    [
      "h3",
      "<code>t()</code>"
    ],
    [
      "p",
      "How many seconds since the game started (<code>frame()</code> divided by 60), with decimals. Good for smooth motion."
    ],
    [
      "code",
      "const bob = sin(t() * 4) * 2;\nspr(5, x, y + bob);"
    ],
    [
      "p",
      "To count time yourself, use a variable: <code>timer += 1</code> in <code>update()</code> is one more frame, so <code>timer &gt;= 120</code> means two seconds have passed."
    ],
    [
      "h2",
      "Math and random numbers"
    ],
    [
      "h3",
      "Random numbers"
    ],
    [
      "h3",
      "<code>rnd(n?)</code>"
    ],
    [
      "p",
      "A random number from 0 up to (not including) <code>n</code>, with decimals. <code>rnd()</code> is between 0 and 1."
    ],
    [
      "code",
      "coin.x = rnd(W - 8);\nif (rnd() < 0.25) dropHeart();   // a 1-in-4 chance"
    ],
    [
      "h3",
      "<code>rndi(n)</code>"
    ],
    [
      "p",
      "A random <b>whole</b> number from 0 to n - 1."
    ],
    [
      "code",
      "const roll = rndi(6) + 1;   // a dice roll, 1 to 6\nconst pick = colors[rndi(colors.length)];"
    ],
    [
      "h3",
      "Rounding"
    ],
    [
      "h3",
      "<code>flr(v)</code>"
    ],
    [
      "p",
      "Round <b>down</b> to a whole number: <code>flr(3.7)</code> is 3. Use it to turn pixels into map tiles."
    ],
    [
      "code",
      "const tx = flr(x / 8);"
    ],
    [
      "h3",
      "<code>ceil(v)</code>"
    ],
    [
      "p",
      "Round <b>up</b>: <code>ceil(3.2)</code> is 4."
    ],
    [
      "code",
      "const pages = ceil(items / 5);"
    ],
    [
      "h3",
      "<code>round(v)</code>"
    ],
    [
      "p",
      "Round to the nearest whole number: <code>round(3.5)</code> is 4, <code>round(3.4)</code> is 3."
    ],
    [
      "code",
      "print(round(speed), 4, 4);"
    ],
    [
      "h3",
      "Sizes and limits"
    ],
    [
      "h3",
      "<code>abs(v)</code>"
    ],
    [
      "p",
      "The number without its minus sign: <code>abs(-3)</code> is 3. Handy for \"how far apart\", whichever side."
    ],
    [
      "code",
      "if (abs(enemy.x - p.x) < 40) chase = true;"
    ],
    [
      "h3",
      "<code>sgn(v)</code>"
    ],
    [
      "p",
      "-1 if <code>v</code> is negative, otherwise 1. Which way something is going."
    ],
    [
      "code",
      "x += sgn(target - x);   // step one pixel towards the target"
    ],
    [
      "h3",
      "<code>min(a, b, ...)</code> and <code>max(a, b, ...)</code>"
    ],
    [
      "p",
      "The smallest or the biggest of the numbers."
    ],
    [
      "code",
      "hp = min(hp + 1, maxHp);   // heal, but not past the max\nhp = max(hp - 1, 0);       // hurt, but not below 0"
    ],
    [
      "h3",
      "<code>clamp(v, lo, hi)</code>"
    ],
    [
      "p",
      "Keep <code>v</code> between <code>lo</code> and <code>hi</code>."
    ],
    [
      "code",
      "x = clamp(x, 0, W - 8);"
    ],
    [
      "h3",
      "<code>lerp(a, b, k)</code>"
    ],
    [
      "p",
      "Blend from <code>a</code> to <code>b</code>. <code>k</code> = 0 gives <code>a</code>, 1 gives <code>b</code>, 0.1 moves a tenth of the way. Done every frame, it makes smooth, slowing-down movement."
    ],
    [
      "code",
      "camX = lerp(camX, p.x - 76, 0.1);   // a camera that glides"
    ],
    [
      "h3",
      "Distances and angles"
    ],
    [
      "h3",
      "<code>sqrt(v)</code>"
    ],
    [
      "p",
      "Square root. <code>sqrt(dx * dx + dy * dy)</code> is the distance between two points."
    ],
    [
      "code",
      "const dx = e.x - p.x, dy = e.y - p.y;\nif (sqrt(dx * dx + dy * dy) < 30) alert = true;"
    ],
    [
      "h3",
      "<code>sin(angle)</code> and <code>cos(angle)</code>"
    ],
    [
      "p",
      "Smooth waves between -1 and 1. Angles are in <b>radians</b>: a full turn is <code>2 * PI</code>. Use <code>sin</code> for bobbing and floating; use <code>cos</code> for x and <code>sin</code> for y to move in a circle."
    ],
    [
      "code",
      "y = 60 + sin(t() * 3) * 10;                // float up and down\nx = 80 + cos(t()) * 30; y = 72 + sin(t()) * 30;   // circle the middle"
    ],
    [
      "h3",
      "<code>atan2(dy, dx)</code>"
    ],
    [
      "p",
      "The angle (in radians) that points along dx, dy. Use it to aim at something, then <code>cos</code> and <code>sin</code> to move that way. Note that <b>dy comes first</b>."
    ],
    [
      "code",
      "const a = atan2(p.y - e.y, p.x - e.x);   // from the enemy to the player\ne.x += cos(a); e.y += sin(a);            // move 1 pixel towards them"
    ],
    [
      "h3",
      "<code>PI</code>"
    ],
    [
      "p",
      "The number π, about 3.14159: half a turn in radians. A full turn is <code>2 * PI</code>, a quarter turn is <code>PI / 2</code>."
    ],
    [
      "code",
      "burst(x, y, 12, 8, { angle: -PI / 2 });   // sparks shooting up"
    ],
    [
      "h2",
      "Saving"
    ],
    [
      "p",
      "Saved values stay after the game is closed, so you can keep a high score. Each game has its own saves."
    ],
    [
      "h3",
      "<code>save(key, value)</code>"
    ],
    [
      "p",
      "Keep <code>value</code> (a number, text, list or object) under the name <code>key</code>. <code>save(key, null)</code> forgets it."
    ],
    [
      "code",
      "if (score > best) { best = score; save(\"best\", best); }"
    ],
    [
      "h3",
      "<code>load(key, fallback?)</code>"
    ],
    [
      "p",
      "Get a saved value back, or <code>fallback</code> if nothing was saved yet (for example, the first time anyone plays)."
    ],
    [
      "code",
      "function init() { best = load(\"best\", 0); }"
    ],
    [
      "h2",
      "Debugging"
    ],
    [
      "p",
      "Tools for finding out why your game isn't doing what you expect. Their output appears in the panel under the console."
    ],
    [
      "h3",
      "<code>log(...values)</code>"
    ],
    [
      "p",
      "Print values in the panel. Give it as many as you like."
    ],
    [
      "code",
      "log(\"jumped! vy =\", vy);"
    ],
    [
      "h3",
      "<code>watch(name, value)</code>"
    ],
    [
      "p",
      "Show a value live in the DEBUG panel, updated every frame. Better than <code>log</code> for numbers that change all the time."
    ],
    [
      "code",
      "function update() { watch(\"vy\", vy); }"
    ],
    [
      "h3",
      "<code>hitbox(x, y, w, h, c?)</code>"
    ],
    [
      "p",
      "Outline a box, but only when HITBOXES is switched on in DEBUG. Use it to see the boxes your collision code is really using."
    ],
    [
      "code",
      "hitbox(p.x, p.y, 8, 8);"
    ],
    [
      "h2",
      "Your own variables"
    ],
    [
      "p",
      "Everything above is built in. Everything else in a game (score, lives, the player's position, a list of enemies) is a variable <b>you</b> make:"
    ],
    [
      "code",
      "let score = 0;                    // a number that changes\nconst GRAVITY = 0.2;              // a number that never changes\nlet player = { x: 20, y: 40 };    // a thing with parts\nlet enemies = [];                 // a list of things"
    ],
    [
      "ul",
      [
        "Make them at the <b>top</b> of your code, outside any function, so <code>init</code>, <code>update</code> and <code>draw</code> can all use them.",
        "Use <code>let</code> for anything that changes and <code>const</code> for settings that don't. Changing a <code>const</code> is an error.",
        "Give them their starting values in <code>init()</code> too, so pressing RUN again starts a fresh game.",
        "You can use a built-in name for your own variable (for example <code>let t = 0</code>), but then you can't call that built-in in the same code. Picking a different name is clearer."
      ]
    ],
    [
      "p",
      "When something goes wrong, the error screen explains it in plain words and often suggests the name you meant. The LEARN tab walks through all of this one step at a time."
    ]
  ],
};
