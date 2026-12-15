// =====================================================================
//  TIPS AND TRICKS: short, skimmable lists of advice for code, sprites,
//  sound effects and music. Each one points to the longer lesson that
//  explains the idea step by step. ['try'] examples can be run.
// =====================================================================

const lesson = (id, title, summary, doc) => ({ id, title, genre: 'Tips', level: 'Quick read', summary, doc });

export const TIPS = [
  // -------------------------------------------------------------------
  lesson('t-code', 'Programming tips', 'Habits that keep game code working: small steps, named numbers, lists of objects, timers and states.', [
    ['h1', 'Programming tips and tricks'],
    ['p', 'You don\'t need to be an expert programmer to make games. These habits, which most game developers use, will save you hours. New to code? Read <b>JavaScript in 15 minutes</b> in BASICS first.'],

    ['h2', 'Working habits'],
    ['ul', [
      '<b>Change one thing, then run it.</b> Press <b>Ctrl/Cmd+Enter</b> after every small change. If something breaks, you know exactly what did it.',
      '<b>Get something on screen first.</b> A gray box that moves is a better start than a perfect sprite that doesn\'t. Make it work, then make it pretty.',
      '<b>Read the red error.</b> It gives the line number, and the <b>💡</b> hint under it usually says what went wrong (a typo, a missing bracket, a name that doesn\'t exist yet).',
      '<b>Don\'t start from a blank page.</b> Load a tutorial cart from LEARN, find the part that does what you want, and borrow it.',
      '<b>Save often</b>, and keep a copy of your cart (FILE → Download backup…) before a big change.',
    ]],

    ['h2', 'Keep update() and draw() separate'],
    ['p', '<code>update()</code> changes the world; <code>draw()</code> only paints it. Never move things or check buttons in <code>draw()</code>. Keeping them apart means the game behaves the same however it\'s drawn, and bugs are easier to find.'],

    ['h2', 'Give your numbers names'],
    ['p', 'Put tuning numbers at the top of the code, in CAPITALS. When the jump feels floaty, you change one line instead of hunting for every <code>0.3</code>.'],
    ['try', `const GRAVITY = 0.3;   // try 0.15 (moon) or 0.6 (heavy)
const JUMP = -5;
const FLOOR = 110;
let y = FLOOR, vy = 0;

function update() {
  vy += GRAVITY;
  y += vy;
  if (y > FLOOR) { y = FLOOR; vy = 0; }
  if (btnp("a") && y === FLOOR) vy = JUMP;
}
function draw() {
  cls(1);
  rectfill(0, FLOOR + 8, 160, 30, 14);
  rectfill(76, y, 8, 8, 12);
  print("PRESS {A} TO JUMP", 4, 4, 5);
}`],

    ['h2', 'One object per thing, one list per kind'],
    ['p', 'Store each enemy, bullet or coin as an object like <code>{ x, y, vx, vy }</code>, and keep them in a list. Then one loop moves them all. When you remove things from a list while looping, <b>loop backwards</b>, so removing one doesn\'t skip the next.'],
    ['try', `let sparks = [];

function update() {
  // add a few new sparks every frame
  for (let i = 0; i < 2; i++) {
    sparks.push({ x: 80, y: 72, vx: rnd(2) - 1, vy: rnd(2) - 2, life: 40 + rndi(30) });
  }
  // move them; loop BACKWARDS so splice() doesn't skip anything
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.vy += 0.05;
    s.x += s.vx;
    s.y += s.vy;
    s.life -= 1;
    if (s.life <= 0) sparks.splice(i, 1);
  }
}
function draw() {
  cls(0);
  for (const s of sparks) pset(s.x, s.y, s.life > 20 ? 12 : 8);
  print("SPARKS: " + sparks.length, 4, 4, 5);
}`],

    ['h2', 'Count frames for timers'],
    ['p', 'The game runs 60 frames a second, so to wait, count frames. Set a number and count it down in <code>update()</code>. That one trick gives you cooldowns, invincibility after a hit, flashing and spawn timers.'],
    ['try', `let cooldown = 0;   // frames until we can shoot again
let flash = 0;      // frames left to flash

function update() {
  if (cooldown > 0) cooldown -= 1;
  if (flash > 0) flash -= 1;
  if (btn("a") && cooldown === 0) {
    cooldown = 20;     // 20 frames = a third of a second
    flash = 6;
  }
}
function draw() {
  cls(1);
  // blink: only draw on some frames while flashing
  if (flash === 0 || frame() % 2 === 0) circfill(80, 72, 10, flash > 0 ? 5 : 19);
  print("HOLD {A}. COOLDOWN: " + cooldown, 4, 4, 5);
}`],

    ['h2', 'More quick tips'],
    ['ul', [
      '<b>btn() vs btnp():</b> <code>btn</code> is true every frame a button is held (for walking); <code>btnp</code> only on the frame it\'s pressed (for jumping, shooting, menus).',
      '<b>Keep things on screen</b> with <code>clamp</code>: <code>x = clamp(x, 0, W - 8);</code>',
      '<b>Use a state variable</b> (<code>"title"</code>, <code>"play"</code>, <code>"over"</code>) instead of lots of true/false flags. For bigger games, give each screen its own object and switch with <code>scene(title, "fade")</code>. See <b>Game states and scenes</b>.',
      '<b>Add juice last, and cheaply.</b> Once the game works, one line each makes it feel great: <code>burst(x, y, 12)</code> for sparks, <code>shake(3)</code> on a hit, <code>tween(menu, { y: 40 }, 20)</code> to slide things in. See <b>Animation and game feel</b>.',
      '<b>Write a helper the second time you need something.</b> Checked whether two boxes overlap twice? Make an <code>overlap(a, b)</code> function.',
      '<b>Comment the why, not the what.</b> <code>// coyote time: a few frames to jump after leaving a ledge</code> helps future-you; <code>// add 1 to x</code> doesn\'t.',
      '<b>Use watch() and hitbox() for bugs.</b> <code>watch("vy", vy)</code> shows a value live, and <code>hitbox(x, y, w, h)</code> draws a box you can turn on in DEBUG. Then PAUSE (F6) and STEP (F7) one frame at a time. See <b>Debugging</b>.',
      '<b>Random, but fair:</b> <code>rndi(6) + 1</code> is a dice roll, from 1 to 6. See <b>Randomness</b>.',
      '<b>Finish small games.</b> A tiny game that\'s done teaches more than a big one that isn\'t. See <b>Designing your first game</b>.',
    ]],
  ]),

  // -------------------------------------------------------------------
  lesson('t-art', 'Sprite and pixel art tips', 'Quick rules for clear 8×8 art: silhouettes, 3 colors, light from one side, outlines, tiles and 2-frame animation.', [
    ['h1', 'Sprite and pixel art tips'],
    ['p', 'The short version. <b>Pixel art for tiny sprites</b> (in ART AND SOUND) has pictures of every idea, and <b>The sprite editor</b> explains each button.'],

    ['h2', 'Shape first'],
    ['ul', [
      '<b>Start with the silhouette.</b> Fill the shape in one dark color. If you can tell what it is as a solid shape, the sprite will read well. If not, no amount of detail fixes it.',
      '<b>Exaggerate.</b> At 8×8, a head is a quarter of the body and eyes are one or two pixels. Big heads, big hands and big weapons read; realistic sizes don\'t.',
      '<b>Leave a little room.</b> Don\'t fill all 8×8 pixels: space around the edge makes sprites easier to tell apart when they stand next to each other.',
      '<b>Every pixel counts.</b> One pixel can be a whole eye or a whole mouth. Try moving single pixels and see how much the face changes.',
    ]],

    ['h2', 'Color'],
    ['ul', [
      '<b>You get 3 colors per sprite</b> (plus see-through). Use them as <b>dark</b> (outline and shadow), <b>middle</b> (the main color) and <b>light</b> (highlight).',
      '<b>Light comes from one side.</b> Pick one, usually the top-left, and keep it the same for every sprite: highlights on that side, shadow on the other.',
      '<b>Contrast beats detail.</b> The player and anything dangerous should stand out from the background. Give backgrounds darker or duller colors than characters.',
      '<b>Reuse palettes.</b> Draw an enemy once, then give it a different palette for a stronger version. It costs no extra sprites.',
      '<b>Check it small.</b> Look at the SHEET or run the game. Art that looks great zoomed in can turn to mush at real size.',
    ]],

    ['h2', 'Lines and outlines'],
    ['ul', [
      '<b>Outline characters, not backgrounds.</b> A dark outline makes moving things pop out from the scenery.',
      '<b>Avoid "jaggies".</b> Diagonal lines look smoothest in even steps (1-1-1 or 2-2-2). Uneven steps like 1-3-1 look bumpy.',
      '<b>No doubled lines.</b> Where a line turns a corner, remove any pixel that makes it two pixels thick.',
    ]],

    ['h2', 'Tiles and maps'],
    ['ul', [
      '<b>Make tiles that repeat well.</b> Check that the left edge matches the right edge and the top matches the bottom. Paint a few next to each other in MAP to test.',
      '<b>Quiet backgrounds.</b> Floors and walls with lots of detail make it hard to see the player. Keep busy patterns for edges and decorations.',
      '<b>Make two or three versions</b> of common tiles (grass, bricks) and mix them, so big areas don\'t look like wallpaper.',
      '<b>Set flags as you draw.</b> Turn on flag 0 for solid tiles right away so your collision code can find them.',
    ]],

    ['h2', 'Animation'],
    ['ul', [
      '<b>Two frames is enough</b> for walking: legs apart, legs together. Put the frames next to each other on the sheet so the code can do <code>spr(base + f, x, y)</code>.',
      '<b>Bob the whole sprite</b> one pixel up and down for breathing or flying. It costs no extra sprites.',
      '<b>Flip, don\'t redraw.</b> Draw a character facing right and use <code>spr(n, x, y, { flipX: true })</code> to face left.',
      '<b>Squash and stretch:</b> draw a jump frame a little taller and a landing frame a little wider. It feels much more alive.',
    ]],
  ]),

  // -------------------------------------------------------------------
  lesson('t-sfx', 'Sound effect tips', 'Quick rules for sounds that feel right: short, pitch up for good, down for bad, noise for hits, and do not repeat too much.', [
    ['h1', 'Sound effect tips'],
    ['p', 'The short version. <b>Making sound effects</b> (in ART AND SOUND) walks through the SFX tab and has a table of recipes.'],

    ['h2', 'Making them'],
    ['ul', [
      '<b>Start from a PRESET</b> (LASER, JUMP, COIN...) and change it, instead of starting from nothing.',
      '<b>Keep it short.</b> Most game sounds last under a quarter of a second. The player will hear them hundreds of times.',
      '<b>Up is good, down is bad.</b> A rising pitch feels like jumping, collecting or powering up. A falling one feels like getting hurt, falling or losing.',
      '<b>Shape the volume.</b> Loud at the start and fading fast sounds like a hit. A slow fade sounds big and far away, like an explosion.',
      '<b>Use NOISE for anything that isn\'t a note:</b> hits, explosions, footsteps, doors, splashes.',
      '<b>Pulse width changes the mood.</b> 50% is round and friendly, 12% thin and sharp. Try the same sound with each.',
      '<b>Two quick notes beat a slide</b> for rewards. Coins and menu "blips" sound clearer as a jump between two notes.',
    ]],

    ['h2', 'Using them in a game'],
    ['ul', [
      '<b>Every action gets a sound,</b> even tiny ones: menu cursor moves, landing, picking things up. Silence makes a game feel broken.',
      '<b>Important sounds should be different.</b> The player should know "I got hurt" without looking. Make that sound lower, longer or noisier than the others.',
      '<b>Don\'t spam.</b> If 20 coins are collected at once, play the sound once, or only every few frames. Use a frame timer (see <b>Programming tips</b>).',
      '<b>Mind the channels.</b> Sound effects borrow a channel from the music while they play. If the melody keeps cutting out, move the effect to another channel with <code>sfx(n, ch)</code>.',
      '<b>Test with the music on,</b> at normal volume. A sound that\'s great alone can disappear under a song.',
    ]],
  ]),

  // -------------------------------------------------------------------
  lesson('t-music', 'Music tips', 'Quick rules for catchy chip tunes: short loops, one scale, repeat with changes, end on home, and give each channel a job.', [
    ['h1', 'Music tips'],
    ['p', 'The short version. <b>Your first song</b> walks through the MUSIC tab and <b>Writing melodies</b> explains each idea with examples you can play. Both are in ART AND SOUND.'],

    ['h2', 'Writing a tune'],
    ['ul', [
      '<b>Stay in one scale.</b> Use only the white keys (C major) and almost every note will sound right. For a darker mood, use the white keys but end on A instead of C (A minor).',
      '<b>Pentatonic is a cheat code.</b> Only C, D, E, G and A: every combination sounds fine, even random ones.',
      '<b>Repeat, then change.</b> Play an idea, play it again, then change the ending. Songs are mostly repetition, and that\'s what makes them catchy.',
      '<b>Question and answer.</b> The first half ends on a note that feels unfinished (like D or G); the second half answers by ending on C, the "home" note.',
      '<b>Mostly steps, a few leaps.</b> Moving to the next note up or down sounds smooth. Save big jumps for exciting moments.',
      '<b>Rhythm makes it memorable.</b> A tune of all-equal notes is dull. Mix long notes with short ones, and leave rests so it can breathe.',
      '<b>Hum it.</b> If you can\'t hum it, it\'s probably too complicated.',
    ]],
    ['try', `// question (ends on G, unfinished) and answer (ends on C, home)
const question = "C4 E4 G4 E4 F4 - G4 -";
const answer   = "E4 D4 C4 D4 E4 D4 C4 -";
play(0, question + " " + answer, { bpm: 140, loop: true });`],

    ['h2', 'Giving each channel a job'],
    ['table', [
      ['Channel', 'Good job', 'Tip'],
      ['<b>PULSE 1</b>', 'Melody', 'Keep it in the middle (octave 4-5) so it\'s clear.'],
      ['<b>PULSE 2</b>', 'Harmony or echo', 'Copy the melody a few steps later and quieter for a cheap echo, or play chord notes.'],
      ['<b>WAVE</b>', 'Bass', 'Low notes (octave 2-3) on the first beat of each bar. Simple is fine: root notes only.'],
      ['<b>NOISE</b>', 'Drums', 'Low noise on beats 1 and 3 (kick), high short noise on 2 and 4 (snare), quick ticks between (hi-hat).'],
    ]],

    ['h2', 'Chip music tricks'],
    ['ul', [
      '<b>Arpeggios fake chords.</b> Only one note plays per channel, so play a chord\'s notes very fast one after another (C E G C E G...).',
      '<b>Short notes sound punchy.</b> Use the short effect, or a NOTE OFF right after, for staccato bass and plucks.',
      '<b>Use volume for feel.</b> Make beat 1 louder than the others, and fade the end of long notes.',
      '<b>Slides for style.</b> A short slide up into a note sounds like a guitar bend; save it for special notes.',
      '<b>Loop cleanly.</b> Make the last bar lead back into the first: end on G or B, and the return to C sounds natural.',
      '<b>Short loops are fine.</b> A good 4-bar loop beats a long song with no hook. Add a second section later for variety.',
      '<b>Match the mood.</b> Fast (150+ BPM) and major for action, slow and minor for caves and sad scenes, quiet and sparse for menus.',
      '<b>Leave room for sound effects.</b> Game sounds borrow channels, so keep the melody on PULSE 1 and let effects use PULSE 2 or NOISE.',
    ]],
  ]),
];
