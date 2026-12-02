// =====================================================================
//  juice.js: little effects that make a game feel alive
// ---------------------------------------------------------------------
//  Game makers call this "juice": sparks when you grab a coin, a menu
//  that slides in instead of popping, the screen shaking when you get
//  hit. Each one is a single line in your cart:
//
//    burst(x, y, 12)                  a puff of 10 yellow sparks
//    tween(box, { y: 40 }, 30, "out") slide box.y to 40 over 30 frames
//    shake(3)                         rattle the screen a little
//
//  The runtime moves everything once per frame, right after your
//  update(), so you never have to loop over particles yourself.
// =====================================================================

const MAX_PARTICLES = 500;

// Easing: how a tween speeds up and slows down. t goes 0 → 1, the result mostly does too.
export const EASES = {
  linear: (t) => t,
  in: (t) => t * t * t,                                   // starts slow, ends fast
  out: (t) => 1 - (1 - t) ** 3,                           // starts fast, ends slow (the nicest default)
  inout: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, // overshoots a little, then settles
  bounce: (t) => {                                        // lands like a dropped ball
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
  elastic: (t) => (t === 0 || t === 1 ? t : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1), // wobbles like a spring
};

export class Juice {
  constructor(gfx) {
    this.gfx = gfx;
    this.reset();
  }

  reset() {
    this.parts = [];
    this.tweens = [];
    this.shakeAmount = 0;
    this.shakeFrames = 0;
    this.drewParticles = false;
  }

  /** ease(t, "out"): the eased value of t (0-1). Handy for your own animations. */
  ease(t, kind = 'out') {
    const f = EASES[kind];
    if (!f) throw new Error(`ease: unknown ease "${kind}". Try one of: ${Object.keys(EASES).join(', ')}`);
    return f(Math.min(1, Math.max(0, t)));
  }

  /**
   * burst(x, y, color, count, opts): throw out a puff of particles.
   * color can be one color, or a list: particles fade from the first color to the last as they age.
   * opts: { speed, life (frames), gravity, size, angle (radians), spread (radians) }
   */
  burst(x, y, color = 12, count = 10, opts = {}) {
    const colors = Array.isArray(color) ? color : [color];
    const { speed = 1.5, life = 30, gravity = 0, size = 1 } = opts;
    const aimed = opts.angle !== undefined;
    const spread = opts.spread ?? (aimed ? Math.PI / 3 : Math.PI * 2);
    for (let i = 0; i < count; i++) {
      if (this.parts.length >= MAX_PARTICLES) this.parts.shift();   // too many: drop the oldest
      const a = (aimed ? opts.angle : 0) + (Math.random() - 0.5) * spread;
      const v = speed * (0.4 + Math.random() * 0.6);
      const l = Math.max(1, Math.round(life * (0.6 + Math.random() * 0.4)));
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: l, colors, gravity, size });
    }
  }

  /** particles(): draw the particles now. If you never call it, they're drawn after your draw(). */
  particles() {
    this.drewParticles = true;
    const g = this.gfx;
    for (const p of this.parts) {
      const c = p.colors[Math.min(p.colors.length - 1, Math.floor(p.age / p.life * p.colors.length))];
      if (p.size <= 1) g.pset(p.x, p.y, c);
      else g.rectfill(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size, c);
    }
  }

  /**
   * tween(obj, { x: 100 }, frames, ease): slide obj's numbers to new values over some frames.
   * The 4th argument is an ease name, or { ease, delay, then } where then() runs when it's done.
   * Returns a handle: handle.done is true once it finished; handle.stop() cancels it.
   */
  tween(obj, to, frames = 30, opts = 'out') {
    if (!obj || typeof obj !== 'object') throw new Error('tween: the first thing must be an object, like tween(player, { x: 80 })');
    const o = typeof opts === 'string' ? { ease: opts } : (opts ?? {});
    const ease = o.ease ?? 'out';
    if (!EASES[ease]) throw new Error(`tween: unknown ease "${ease}". Try one of: ${Object.keys(EASES).join(', ')}`);
    // A new tween on the same numbers takes over from an older one.
    for (const tw of this.tweens) if (tw.obj === obj) for (const k in to) delete tw.to[k];
    const handle = { done: false, stop() { this.done = true; } };
    this.tweens.push({ obj, to: { ...to }, from: null, frames: Math.max(1, frames), age: 0, delay: o.delay ?? 0, ease, then: o.then, handle });
    return handle;
  }

  /** shake(amount, frames): rattle the screen by up to amount pixels, calming down over frames. */
  shake(amount = 3, frames = 10) {
    this.shakeAmount = Math.max(this.shakeAmount * (this.shakeFrames > 0 ? 1 : 0), amount);
    this.shakeFrames = Math.max(this.shakeFrames, frames);
    this.shakeTotal = this.shakeFrames;
  }

  /** Called by the runtime once per frame, after update(). Returns the then() callbacks to run. */
  step() {
    for (const p of this.parts) {
      p.vy += p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.age++;
    }
    this.parts = this.parts.filter((p) => p.age < p.life);

    const finished = [];
    for (const tw of this.tweens) {
      if (tw.handle.done) continue;
      if (tw.delay > 0) { tw.delay--; continue; }
      if (!tw.from) {   // remember where we start from on the first frame
        tw.from = {};
        for (const k in tw.to) tw.from[k] = Number(tw.obj[k]) || 0;
      }
      tw.age++;
      const k = EASES[tw.ease](Math.min(1, tw.age / tw.frames));
      for (const key in tw.to) tw.obj[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * k;
      if (tw.age >= tw.frames) {
        tw.handle.done = true;
        if (typeof tw.then === 'function') finished.push(tw.then);
      }
    }
    this.tweens = this.tweens.filter((tw) => !tw.handle.done);

    if (this.shakeFrames > 0) this.shakeFrames--;
    return finished;
  }

  /** The screen offset for this frame's shake. */
  shakeOffset() {
    if (this.shakeFrames <= 0) return [0, 0];
    const strength = this.shakeAmount * (this.shakeFrames / (this.shakeTotal || 1));
    return [Math.round((Math.random() * 2 - 1) * strength), Math.round((Math.random() * 2 - 1) * strength)];
  }
}
