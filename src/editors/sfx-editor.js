// =====================================================================
//  sfx-editor.js: draw sound effects as pitch and volume curves
// ---------------------------------------------------------------------
//  A sound effect is a short list of STEPS (up to 32). Each step has a
//  pitch and a volume, and the chip plays them one after another,
//  `speed` frames per step. Drawing a falling pitch line gives a laser;
//  a rising one gives a jump; noise with a fading volume is an explosion.
//
//  In a game:  sfx(3)  plays effect 3.
//
//  Keyboard (when the SFX tab is open):
//    Space = play · [ ] = previous/next effect · Ctrl+Z = undo · Ctrl+Shift+Z = redo
//    Ctrl+C / Ctrl+V = copy/paste a whole effect
// =====================================================================

import { SFX_COUNT, SFX_STEPS, SFX_PITCHES, SFX_INSTRUMENTS, SFX_BASE_NOTE, newSfx } from '../console/specs.js';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteName = (p) => { const m = SFX_BASE_NOTE + p; return NOTE_NAMES[m % 12] + (Math.floor(m / 12) - 1); };
const COL_W = 16;          // pixels per step on both canvases
const PITCH_H = 4;         // pixels per semitone
const VOL_H = 6;           // pixels per volume level

// Ready-made starting points. Each returns { inst, speed, len, pitch(i), vol(i) }.
export const SFX_PRESETS = {
  LASER:   { inst: 1, speed: 2, len: 12, pitch: (i) => 50 - i * 3, vol: (i) => 15 - i },
  JUMP:    { inst: 2, speed: 2, len: 10, pitch: (i) => 18 + i * 2, vol: (i) => 12 - i },
  COIN:    { inst: 1, speed: 3, len: 8, pitch: (i) => (i < 2 ? 35 : 40), vol: (i) => 12 - i },
  HIT:     { inst: 5, speed: 2, len: 6, pitch: () => 40, vol: (i) => 15 - i * 2 },
  BOOM:    { inst: 5, speed: 3, len: 24, pitch: (i) => 34 - i, vol: (i) => Math.round(15 - i * 0.6) },
  POWERUP: { inst: 2, speed: 2, len: 24, pitch: (i) => 22 + [0, 4, 7, 12][i % 4] + Math.floor(i / 4) * 2, vol: () => 11 },
  BLIP:    { inst: 2, speed: 2, len: 3, pitch: () => 36, vol: (i) => 10 - i * 2 },
  HURT:    { inst: 0, speed: 2, len: 10, pitch: (i) => 30 - i * 2 + (i % 2) * 5, vol: (i) => 14 - i },
};

/** Build an effect from a preset name (also used by the tutorial carts). */
export function presetSfx(name) {
  const p = SFX_PRESETS[name];
  const f = newSfx();
  f.inst = p.inst; f.speed = p.speed; f.len = p.len;
  for (let i = 0; i < SFX_STEPS; i++) {
    const on = i < p.len;
    f.pitch[i] = Math.max(0, Math.min(SFX_PITCHES - 1, Math.round(on ? p.pitch(i) : p.pitch(p.len - 1))));
    f.vol[i] = on ? Math.max(0, Math.min(15, Math.round(p.vol(i)))) : 0;
  }
  return f;
}

export class SfxEditor {
  constructor(store, root, sound) {
    this.store = store;
    this.root = root;
    this.sound = sound;
    this.index = 0;
    this.clip = null;
    this.playStart = 0;
    this.playing = null;
    this.build();
    store.on((kind, info) => {
      if (kind === 'load') { this.index = 0; this.choosePreset(null); }
      if (kind === 'restore' && info.kind === 'sfx') { this.index = info.focus.sfx ?? this.index; this.choosePreset(null); this.render(); }
    });
  }

  get fx() { return this.store.cart.sfx[this.index]; }

  // ---------- UI ----------

  build() {
    this.root.innerHTML = `
      <aside class="fx-bank">
        <div class="panel-title">EFFECTS</div>
        <div class="sfx-list" data-out="list"></div>
        <span class="hint">● Has sound</span>
      </aside>
      <div class="sfx-main">
        <div class="music-bar">
          <span class="music-label">SFX</span>
          <button class="pixel-btn small" data-act="prev" title="Previous effect ([)">&lt;</button>
          <span class="music-value" data-out="num"></span>
          <button class="pixel-btn small" data-act="next" title="Next effect (])">&gt;</button>
          <button class="pixel-btn small run" data-act="play" title="Play (Space)">▶ PLAY</button>
          <code data-out="code"></code>
          <span class="music-spacer"></span>
          <button class="pixel-btn small" data-act="copy" title="Copy effect (Ctrl+C)">COPY</button>
          <button class="pixel-btn small" data-act="paste" title="Paste effect (Ctrl+V)">PASTE</button>
          <button class="pixel-btn small" data-act="undo" title="Undo (Ctrl+Z)">UNDO</button>
          <button class="pixel-btn small" data-act="redo" title="Redo (Ctrl+Shift+Z)">REDO</button>
          <button class="pixel-btn small danger" data-act="clear" title="Clear this effect">CLEAR</button>
        </div>
        <div class="music-bar fx-timing">
          <label>Frames per step
          <input type="number" class="music-input" data-in="speed" min="1" max="60" title="Higher values play more slowly"></label>
          <label>Steps
          <input type="number" class="music-input" data-in="len" min="1" max="${SFX_STEPS}" title="How many steps play"></label>
          <strong data-out="duration"></strong>
          <span class="hint" data-out="state"></span>
        </div>
        <div class="music-bar">
          <span class="music-label">SOUND</span>
          <div class="seg" data-out="inst">${SFX_INSTRUMENTS.map((n, i) => `<button class="pixel-btn small" data-inst="${i}">${n}</button>`).join('')}</div>
        </div>
        <div class="fx-pitch">
          <div class="panel-title small">PITCH <span class="dim" data-out="hover"></span></div>
          <div class="fx-ruler">${Array.from({ length: SFX_STEPS / 4 }, (_, i) => `<span>${i * 4 + 1}</span>`).join('')}</div>
          <canvas class="sfx-canvas framed pixelated" data-out="pitch" width="${SFX_STEPS * COL_W}" height="${SFX_PITCHES * PITCH_H}"></canvas>
        </div>
        <div class="fx-volume">
          <div class="panel-title small">VOLUME <span class="dim" data-out="level"></span></div>
          <canvas class="sfx-canvas framed pixelated" data-out="vol" width="${SFX_STEPS * COL_W}" height="${16 * VOL_H}"></canvas>
        </div>
        <p class="hint">Drag to draw. Right-drag volume to mute steps. Shaded steps are outside the effect.</p>
        <div class="fx-presets">
          <div class="panel-title small">PRESETS</div>
          <span class="hint">Listen first, then apply to this slot.</span>
          <div class="music-bar">
            ${Object.keys(SFX_PRESETS).map((k) => `<button class="pixel-btn small" data-preset="${k}" aria-pressed="false" title="Listen to ${k}">▶ ${k}</button>`).join('')}
            <button class="pixel-btn small run" data-act="apply" disabled>Apply</button>
          </div>
        </div>
      </div>`;
    this.out = {};
    for (const el of this.root.querySelectorAll('[data-out]')) this.out[el.dataset.out] = el;

    this.out.list.innerHTML = Array.from({ length: SFX_COUNT }, (_, i) => `<button class="sfx-slot" data-slot="${i}">${String(i).padStart(2, '0')}</button>`).join('');

    this.root.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.slot) { this.select(+t.dataset.slot); return; }
      if (t.dataset.inst) { this.edit(() => { this.fx.inst = +t.dataset.inst; }); this.play(); return; }
      if (t.dataset.preset) {
        cancelAnimationFrame(this.playing);
        this.playSecs = 0;
        this.renderPitch();
        this.sound.init();
        this.sound.playSfx(presetSfx(t.dataset.preset));
        this.choosePreset(t.dataset.preset);
        return;
      }
      const act = t.dataset.act;
      if (act) this.action(act);
    });
    for (const k of ['speed', 'len']) {
      this.root.querySelector(`[data-in=${k}]`).addEventListener('change', (e) => {
        const max = k === 'len' ? SFX_STEPS : 60;
        this.edit(() => { this.fx[k] = Math.max(1, Math.min(max, Math.round(+e.target.value) || 1)); });
      });
    }
    this.drawable(this.out.pitch, SFX_PITCHES, PITCH_H, 'pitch');
    this.drawable(this.out.vol, 16, VOL_H, 'vol');
  }

  // Auditioning a preset must never overwrite the cart.
  choosePreset(name) {
    this.preset = name;
    const apply = this.root.querySelector('[data-act=apply]');
    apply.disabled = !name;
    apply.textContent = name ? `Apply to ${String(this.index).padStart(2, '0')}` : 'Apply';
    for (const button of this.root.querySelectorAll('[data-preset]')) {
      button.setAttribute('aria-pressed', button.classList.toggle('active', button.dataset.preset === name));
    }
  }

  // Make a canvas paintable: drag sets the value of each step under the pointer.
  drawable(canvas, levels, cell, key) {
    let last = null, erase = false, firstSound = false;
    const at = (e) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * canvas.width;
      const y = ((e.clientY - r.top) / r.height) * canvas.height;
      return {
        step: Math.max(0, Math.min(SFX_STEPS - 1, Math.floor(x / COL_W))),
        value: Math.max(0, Math.min(levels - 1, levels - 1 - Math.floor(y / cell))),
      };
    };
    const paint = (p) => {
      const v = erase ? 0 : p.value;
      // fill in every step between the last point and this one, so fast drags leave no gaps
      const from = last ?? { step: p.step, value: v };
      const n = Math.abs(p.step - from.step);
      for (let i = 0; i <= n; i++) {
        const s = from.step + Math.sign(p.step - from.step) * i;
        // Give the first pitch stroke in a silent slot a playable volume.
        if (firstSound && s < this.fx.len) this.fx.vol[s] = 10;
        this.fx[key][s] = Math.round(n ? from.value + (v - from.value) * (i / n) : v);
      }
      last = { step: p.step, value: v };
      this.render();
    };
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.snapshot();
      firstSound = key === 'pitch' && !this.fx.vol.some((v, i) => v && i < this.fx.len);
      erase = e.button === 2 && key === 'vol';
      last = null;
      paint(at(e));
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = at(e);
      const output = key === 'pitch' ? this.out.hover : this.out.level;
      output.textContent = `Step ${p.step + 1} · ${key === 'pitch' ? noteName(p.value) : p.value + '/15'}`;
      if (last) paint(p);
    });
    canvas.addEventListener('pointerleave', () => { this.out.hover.textContent = this.out.level.textContent = ''; });
    canvas.addEventListener('pointercancel', () => {
      if (last) this.store.changed('sfx');
      last = null;
    });
    canvas.addEventListener('pointerup', () => {
      if (!last) return;
      last = null;
      this.store.changed('sfx');
      this.play();
    });
  }

  // ---------- editing ----------

  // An edit is about to start: what came before becomes its own step in the HISTORY.
  snapshot() { this.store.history?.checkpoint(); }

  edit(fn) {
    this.snapshot();
    fn();
    this.store.changed('sfx');
    this.render();
  }

  select(i) {
    this.index = (i + SFX_COUNT) % SFX_COUNT;
    this.choosePreset(null);
    cancelAnimationFrame(this.playing);
    this.playSecs = 0;
    const list = this.out.list, slot = list.children[this.index];
    const offset = slot.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (offset < 0 || offset + slot.offsetHeight > list.clientHeight) list.scrollTop += offset;
    this.render();
  }

  action(act) {
    switch (act) {
      case 'prev': this.select(this.index - 1); break;
      case 'next': this.select(this.index + 1); break;
      case 'play': this.play(); break;
      case 'copy': this.clip = JSON.stringify(this.fx); this.render(); break;
      case 'apply':
        if (this.preset) {
          this.edit(() => { this.store.cart.sfx[this.index] = presetSfx(this.preset); });
          this.choosePreset(null);
          this.play();
        }
        break;
      case 'paste': if (this.clip) this.edit(() => { this.store.cart.sfx[this.index] = JSON.parse(this.clip); }); break;
      case 'clear': this.edit(() => { this.store.cart.sfx[this.index] = newSfx(); }); break;
      case 'undo': this.store.history?.undo('sfx'); break;
      case 'redo': this.store.history?.redo('sfx'); break;
      default:
    }
  }

  play() {
    this.sound.init();
    const secs = this.sound.playSfx(this.fx);
    this.playStart = performance.now();
    this.playSecs = secs;
    cancelAnimationFrame(this.playing);
    const tick = () => {
      this.renderPitch();
      if (performance.now() - this.playStart < this.playSecs * 1000 + 50) this.playing = requestAnimationFrame(tick);
    };
    this.playing = requestAnimationFrame(tick);
  }

  onKey(e) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); this.action(e.shiftKey ? 'redo' : 'undo'); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); this.action('redo'); }
    else if (mod && e.key.toLowerCase() === 'c') { this.action('copy'); }
    else if (mod && e.key.toLowerCase() === 'v') { this.action('paste'); }
    else if (e.key === ' ') { e.preventDefault(); this.play(); }
    else if (e.key === '[') this.action('prev');
    else if (e.key === ']') this.action('next');
  }

  // ---------- drawing ----------

  render() {
    const fx = this.fx;
    const silent = !fx.vol.some((v, i) => v && i < fx.len);
    this.out.state.textContent = silent ? 'Silent · draw pitch or try a preset' : 'Space to play';
    this.out.duration.textContent = `${(fx.len * fx.speed / 60).toFixed(2)} s`;
    this.root.querySelector('[data-act=paste]').disabled = !this.clip;
    this.out.num.textContent = String(this.index).padStart(2, '0');
    this.out.code.textContent = `sfx(${this.index})`;
    this.root.querySelector('[data-in=speed]').value = fx.speed;
    this.root.querySelector('[data-in=len]').value = fx.len;
    for (const b of this.out.inst.children) b.setAttribute('aria-pressed', b.classList.toggle('active', +b.dataset.inst === fx.inst));
    this.store.cart.sfx.forEach((f, i) => {
      const el = this.out.list.children[i];
      el.setAttribute('aria-pressed', el.classList.toggle('active', i === this.index));
      el.classList.toggle('used', f.vol.some((v, s) => v > 0 && s < f.len));
    });
    this.renderPitch();
    this.renderVol();
  }

  colors() {
    const css = getComputedStyle(document.documentElement);
    return {
      bg: css.getPropertyValue('--code-bg').trim() || '#0f0d17',
      accent: css.getPropertyValue('--accent').trim() || '#f7c23a',
      accent2: css.getPropertyValue('--accent-2').trim() || '#39ad9f',
    };
  }

  grid(ctx, w, h, len, c) {
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);
    for (let s = 0; s < SFX_STEPS; s++) {
      ctx.fillStyle = s % 4 ? 'rgba(128,128,160,0.13)' : 'rgba(128,128,160,0.38)';
      ctx.fillRect(s * COL_W, 0, 1, h);
    }
    ctx.fillStyle = 'rgba(128,128,160,0.19)';
    ctx.fillRect(len * COL_W, 0, w - len * COL_W, h);
  }

  renderPitch() {
    const fx = this.fx, cv = this.out.pitch, ctx = cv.getContext('2d'), c = this.colors();
    this.grid(ctx, cv.width, cv.height, fx.len, c);
    // a faint line at every C, so you can find octaves
    ctx.fillStyle = 'rgba(128,128,160,0.25)';
    for (let p = 0; p < SFX_PITCHES; p += 12) ctx.fillRect(0, cv.height - (p + 1) * PITCH_H + PITCH_H - 1, cv.width, 1);
    for (let s = 0; s < SFX_STEPS; s++) {
      const y = cv.height - (fx.pitch[s] + 1) * PITCH_H;
      ctx.globalAlpha = s < fx.len ? (fx.vol[s] > 0 ? 1 : 0.35) : 0.25;
      ctx.fillStyle = c.accent;
      ctx.fillRect(s * COL_W + 1, y, COL_W - 2, PITCH_H);
      ctx.fillRect(s * COL_W + COL_W / 2 - 1, y, 2, cv.height - y);
    }
    ctx.globalAlpha = 1;
    // playhead
    const el = (performance.now() - this.playStart) / 1000;
    if (this.playSecs && el < this.playSecs) {
      ctx.fillStyle = c.accent2;
      ctx.fillRect(Math.floor((el / this.playSecs) * fx.len * COL_W), 0, 2, cv.height);
    }
  }

  renderVol() {
    const fx = this.fx, cv = this.out.vol, ctx = cv.getContext('2d'), c = this.colors();
    this.grid(ctx, cv.width, cv.height, fx.len, c);
    ctx.fillStyle = c.accent2;
    for (let s = 0; s < SFX_STEPS; s++) {
      ctx.globalAlpha = s < fx.len ? 1 : 0.3;
      const h = fx.vol[s] * VOL_H;
      ctx.fillRect(s * COL_W + 2, cv.height - h, COL_W - 4, h);
    }
    ctx.globalAlpha = 1;
  }
}
