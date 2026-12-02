// =====================================================================
//  boot-screen.js: the power-on animation shown when no game is running
// ---------------------------------------------------------------------
//  It's drawn with the same Gfx chip games use, so it's also a small
//  example of animating with a frame counter.
// =====================================================================

import { SCREEN_W, SCREEN_H, MASTER_PALETTE } from './specs.js';

const LOGO = 'RETROMIUM';
const LOGO_COLORS = [8, 11, 12, 16, 20, 24, 25, 9, 13];

export class BootScreen {
  constructor(gfx) {
    this.gfx = gfx;
    this.active = false;
    this._loop = this._loop.bind(this);
  }

  start() {
    this.active = true;
    this.t = 0;
    this.last = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this._loop);
  }

  stop() {
    this.active = false;
    cancelAnimationFrame(this.raf);
  }

  _loop(now) {
    if (!this.active) return;
    this.t += (now - this.last) / (1000 / 60);
    this.last = now;
    this.draw(Math.floor(this.t));
    this.raf = requestAnimationFrame(this._loop);
  }

  draw(t) {
    const g = this.gfx;
    g.camera(0, 0);
    g.cls(0);

    // the logo slides down from the top, then settles
    const scale = 2;
    const w = g.textw(LOGO, scale);
    const x0 = Math.floor((SCREEN_W - w) / 2);
    const y = Math.min(50, -12 + t * 1.6);
    [...LOGO].forEach((ch, i) => {
      const bob = y >= 50 && t < 140 ? Math.round(Math.sin((t - i * 4) / 5) * 1.5 * Math.max(0, 1 - (t - 40) / 100)) : 0;
      g.print(ch, x0 + i * 8, y + bob, LOGO_COLORS[i], scale);
    });

    if (t > 45) {
      const sub = 'FANTASY COLOR CONSOLE';
      g.print(sub, Math.floor((SCREEN_W - g.textw(sub)) / 2), 66, 3);
    }
    if (t > 75 && Math.floor(t / 30) % 2 === 0) {
      const msg = 'PRESS RUN';
      g.print(msg, Math.floor((SCREEN_W - g.textw(msg)) / 2), 96, 5);
    }
    if (t > 75) {
      const hint = 'OR CTRL+ENTER';
      g.print(hint, Math.floor((SCREEN_W - g.textw(hint)) / 2), 104, 2);
    }

    // the 32 master colors as a strip along the bottom
    const sw = SCREEN_W / MASTER_PALETTE.length;
    const shown = Math.min(MASTER_PALETTE.length, Math.max(0, Math.floor((t - 30) / 1.5)));
    for (let i = 0; i < shown; i++) g.rectfill(i * sw, SCREEN_H - 6, sw, 6, i);

    g.present();
  }
}
