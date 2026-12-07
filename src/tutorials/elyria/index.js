// =====================================================================
//  elyria/index.js: builds the Elyria cart and holds its LEARN lesson
// ---------------------------------------------------------------------
//  Elyria is the start of a top-down sword adventure: a heroine with a
//  sword, a goblin to test her on, and a meadow of grass to walk in.
//  It's an art starter more than a finished game: the art is the point,
//  and the code is kept short so it's easy to grow.
//
//    art.js    every picture, and the palette plan
//    code.js   the cart's code (walking, the sword, the goblins)
//    index.js  this file: splits the layered art onto the sprite sheet,
//              lays out the meadow and adds the sounds
// =====================================================================

import { makeCart, spriteBlock, flags, sfxList } from '../util.js';
import { MAP_W } from '../../console/specs.js';
import {
  PALETTES, TILES, TOP_TILES, THINGS, T,
  HERO_ART, HERO, HERO_LETTERS, HERO_LAYER_PALS,
  GOBLIN_ART, GOBLIN_LETTERS, GOBLIN_LAYER_PALS,
} from './art.js';
import { CODE } from './code.js';

const WORLD_W = 48, WORLD_H = 36;   // the meadow, in tiles (the same numbers as in code.js)

/**
 * Split one many-colored picture into layers, one per palette, and put them
 * side by side on the sheet: layer 0 at n, layer 1 at n + 2, and so on.
 * letters says which layer and slot each letter is; '.' is see-through.
 */
function paintLayers(cart, n, rows, letters, pals, name) {
  if (rows.length !== 16 || rows.some((r) => r.length !== 16)) {
    throw new Error(`${name}: must be 16x16 (rows are ${rows.map((r) => r.length)})`);
  }
  pals.forEach((pal, layer) => {
    const layerRows = rows.map((row) => [...row].map((ch) => {
      if (ch === '.') return '0';
      if (!letters[ch]) throw new Error(`${name}: unknown letter "${ch}"`);
      const [l, slot] = letters[ch];
      return l === layer ? String(slot) : '0';
    }).join(''));
    spriteBlock(cart, n + layer * 2, pal, layerRows);
  });
}

// A repeatable "random" number from 0 to 1 for a tile position, so the
// meadow comes out the same every time the cart is built.
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// The meadow: grass everywhere, a path across it and a path going north,
// bushes round the edge to keep you in, and some flowers, tall grass,
// bushes and rocks scattered about.
function buildMeadow(cart) {
  const ground = (x, y, n) => { cart.map[y * MAP_W + x] = n; };
  const top = (x, y, n) => { cart.mapTop[y * MAP_W + x] = n; };
  const PATH_Y = 18, PATH_X = 22;        // the paths: rows 18-20, columns 22-24
  const onPath = (x, y) => (y >= PATH_Y && y <= PATH_Y + 2) || (x >= PATH_X && x <= PATH_X + 2 && y >= 3 && y < PATH_Y);

  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const r = hash(x, y);
      if (onPath(x, y)) {
        ground(x, y, r < 0.15 ? T.PATH_STONES : T.PATH);
        // grass hanging over the path's edges
        if (y === PATH_Y && !(x >= PATH_X && x <= PATH_X + 2)) top(x, y, T.EDGE_N);
        if (y === PATH_Y + 2) top(x, y, T.EDGE_S);
        if (y < PATH_Y && x === PATH_X) top(x, y, T.EDGE_W);
        if (y < PATH_Y && x === PATH_X + 2) top(x, y, T.EDGE_E);
        continue;
      }
      // most grass is plain; a few tiles get blades, a patch of sun or shade
      ground(x, y, r < 0.55 ? 1 : r < 0.75 ? 2 : r < 0.85 ? 3 : r < 0.93 ? 4 : T.CLOVER);
      // patches of tall grass where a slow wave says so
      if (Math.sin(x * 0.45) + Math.cos(y * 0.5 + x * 0.1) > 1.3) ground(x, y, T.TALL);
      // flowers, in little groups
      const f = hash(x + 99, y + 7);
      if (f < 0.035) top(x, y, T.POPPY);
      else if (f < 0.065) top(x, y, T.DAISY);
    }
  }

  // A 2x2 thing on the TOP layer, with "grass you can't walk through" under
  // it, so move() stops at it. The picture and the wall are separate.
  const place = (x, y, n) => {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      top(x + i, y + j, n + i + j * 16);
      ground(x + i, y + j, T.GRASS_WALL);
    }
  };
  // a ring of bushes round the edge
  for (let x = 0; x < WORLD_W; x += 2) { place(x, 0, T.BUSH); place(x, WORLD_H - 2, T.BUSH); }
  for (let y = 2; y < WORLD_H - 2; y += 2) { place(0, y, T.BUSH); place(WORLD_W - 2, y, T.BUSH); }
  // and some in the meadow, kept off the paths
  const scatter = [
    [6, 6, T.BUSH], [8, 6, T.BUSH], [14, 11, T.ROCK], [30, 7, T.BUSH], [36, 12, T.ROCK],
    [40, 5, T.BUSH], [5, 26, T.ROCK], [12, 29, T.BUSH], [14, 29, T.BUSH], [30, 26, T.BUSH],
    [38, 28, T.ROCK], [18, 4, T.ROCK], [42, 24, T.BUSH],
  ];
  for (const [x, y, n] of scatter) place(x, y, n);
}

export function build() {
  const cart = makeCart('elyria', CODE, PALETTES);
  for (const table of [TILES, TOP_TILES, THINGS]) {
    for (const [n, [pal, rows]] of Object.entries(table)) spriteBlock(cart, +n, pal, rows);
  }
  for (const [name, rows] of Object.entries(HERO_ART)) paintLayers(cart, HERO[name], rows, HERO_LETTERS, HERO_LAYER_PALS, name);
  for (const [name, rows] of Object.entries(GOBLIN_ART)) paintLayers(cart, T.GOBLIN[name], rows, GOBLIN_LETTERS, GOBLIN_LAYER_PALS, `goblin ${name}`);
  flags(cart, { [T.GRASS_WALL]: 1 });   // flag 0: solid
  buildMeadow(cart);

  sfxList(cart, [
    { inst: 5, speed: 1, pitch: [44, 40, 36, 32, 28, 24], vol: [9, 11, 10, 7, 4, 2] },   // 0 swing: a quick noise sweep
    'HIT',                                                                              // 1 a goblin is hit
    'BOOM',                                                                             // 2 a goblin is beaten
    'HURT',                                                                             // 3 she's hurt
  ]);
  return cart;
}

export const lesson = {
  id: 'elyria',
  title: 'Elyria',
  genre: 'Top-down adventure (starter)',
  level: 'Intermediate',
  summary: 'The art for a top-down sword adventure: a heroine made of three stacked sprites, a goblin, and grass that hides its grid.',
  build,
  doc: [
    ['h1', 'Elyria: art for a sword adventure'],
    ['p', 'Elyria is the start of a top-down adventure: a copper-haired heroine with a sword, a goblin to practise on, and a meadow to walk in. Press RUN, walk with the arrows and swing with <b>Z</b>. It\'s a starter: the art is finished, and the code is short so you can grow it into your own game.'],

    ['h2', 'Nine colors on one character'],
    ['p', 'Every 8×8 sprite can only use the 3 colors of one palette (slot 0 is see-through). A heroine with copper hair, skin, a blue tunic, a gold belt and brown boots needs far more than 3. The answer is <b>layers</b>: draw her three times, in the same spot, with three palettes.'],
    ['table', [['Layer', 'Palette', 'Colors'],
      ['hair', '2', 'wine outline, hair shadow, copper'],
      ['skin', '3', 'blush, skin shadow, skin'],
      ['cloth', '4', 'navy, blue, gold']]],
    ['p', 'Each layer is see-through wherever the other layers have color, so together they make one picture with 9 colors. Look at the SPRITES tab from sprite 80 on: each pose is three 16×16 pictures side by side. In the code, <code>layered()</code> draws them on top of each other:'],
    ['code', `function layered(n, count, x, y, flipX) {
  for (let i = 0; i < count; i++) spr(n + i * 2, x, y, { w: 2, h: 2, flipX });
}`],
    ['p', 'The goblin works the same way with two layers: green skin, then its leather, red eyes and bone necklace. Real handhelds did this too: many heroes were two or three sprites stacked up.'],
    ['p', 'Drawing three layers by hand is fiddly, so Elyria\'s pictures are written as letters, one letter per color (<code>H</code> copper hair, <code>S</code> skin, <code>C</code> blue...). When the cart is built, each letter goes to its layer. Open <code>src/tutorials/elyria/art.js</code> to see her drawn that way.'],

    ['h2', 'A palette plan'],
    ['p', 'Before drawing a pixel, decide what every slot of every palette is for, and write it down. Elyria\'s plan uses all 8 palettes: grass, earth, the heroine\'s three layers, steel for the sword, and the goblin\'s two layers. The flowers and hearts borrow the goblin\'s red and bone colors.'],
    ['p', 'Some colors appear in more than one place on purpose: her boots use the hair shadow, and her eyes and leggings use the navy. Sharing colors ties a character together. The outline is a deep wine red, not black: black looks like a hole in the picture.'],
    ['p', 'Light always comes from the <b>top left</b>: the bush and the rock are bright up there and dark down on the right, and so is her hair. When everything is lit the same way, it looks like one world.'],

    ['h2', 'Grass that hides its grid'],
    ['p', 'A meadow is one 8×8 tile repeated hundreds of times, and the eye is very good at spotting repeats. Elyria uses four tricks:'],
    ['ul', [
      '<b>Several tiles</b>: plain grass, blades, a sunny patch, a shadow patch and clover, picked at random for each spot.',
      '<b>No feature on an edge</b>: nothing in a grass tile lines up with the same spot on the opposite side, so tiles don\'t make stripes when they join.',
      '<b>Mostly plain</b>: over half the tiles are the quiet one, so the busy ones look scattered, not tiled.',
      '<b>Edges</b>: where grass meets the path, tiles on the TOP layer let a ragged fringe of grass hang over the dirt.',
    ]],

    ['h2', 'Walls you can\'t see'],
    ['p', '<code>move()</code> stops at GROUND tiles with flag 0 on. But a bush is on the TOP layer, so its see-through corners show the grass under it. The trick: under every bush and rock there\'s sprite 5, which looks exactly like plain grass but has flag 0 on. The picture and the wall are separate things.'],

    ['h2', 'Top-down tricks in the code'],
    ['ul', [
      '<b>Feet, not the picture</b>: her collision box is 8×6 pixels around her feet. Her head can pass in front of a bush that\'s behind her, the way it would in real life.',
      '<b>Draw from back to front</b>: things lower on the screen are closer to you. <code>draw()</code> sorts her and the goblins by the y of their feet and draws them in that order.',
      '<b>A shadow</b> under each character, made by darkening every other pixel, sits them on the ground.',
      '<b>Diagonals</b> are slowed by 0.71, or she\'d walk faster diagonally than straight.',
      '<b>A swing in three parts</b>: a short wind-up with the sword raised, the strike with a bright arc, then the follow-through. The blade only hurts on one frame.',
    ]],

    ['h2', 'Make it yours'],
    ['ul', [
      'In SPRITES, change palette 2\'s hair color to violet or silver. Every pose changes at once.',
      'Give the goblin palette 3 instead of 6 by passing <code>{ pal: 3 }</code> in <code>layered()</code>: a pale cave goblin, with no new art.',
      'Change <code>GOBLIN_SPEED</code> and <code>GOBLIN_SIGHT</code> to make the goblins braver or lazier.',
      'Sprite 29 is a spark that hasn\'t been used yet. Draw it where the sword hits.',
      'Paint more of the meadow in the MAP tab: the TOP layer has the flowers, bushes and the grass along the path.',
    ]],
  ],
};
