#!/usr/bin/env node
/**
 * Synthesize short UI / transition SFX (16-bit WAV) into public/sfx/.
 * Pure local synthesis — no external API. Used by the Episode SFX layer.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT_DIR, "public", "sfx");
fs.mkdirSync(OUT_DIR, { recursive: true });
const SR = 44100;

function writeWav(file, samples) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i += 1) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(file, buf);
}

function normalize(arr, peak = 0.82) {
  let m = 0;
  for (const v of arr) m = Math.max(m, Math.abs(v));
  if (m > 0) {
    const k = peak / m;
    for (let i = 0; i < arr.length; i += 1) arr[i] *= k;
  }
  return arr;
}

const len = (sec) => Math.round(sec * SR);
const rnd = (() => { let s = 1234567; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2147483648 - 1; }; })();

function addSweep(buf, start, dur, f0, f1, amp, opts = {}) {
  const { decay = 8, attack = 0.005, harm = 0 } = opts;
  const s = len(start);
  const n = len(dur);
  let phase = 0;
  for (let i = 0; i < n && s + i < buf.length; i += 1) {
    const t = i / SR;
    const k = i / n;
    const f = f0 + (f1 - f0) * k;
    phase += (2 * Math.PI * f) / SR;
    const env = Math.min(1, t / attack) * Math.exp(-decay * t);
    buf[s + i] += (Math.sin(phase) + harm * Math.sin(2 * phase)) * amp * env;
  }
}

function addNoise(buf, start, dur, amp, opts = {}) {
  const { decay = 10, attack = 0.005, lp = 0.35, hp = 0, bursts = null } = opts;
  const s = len(start);
  const n = len(dur);
  let low = 0;
  let prev = 0;
  for (let i = 0; i < n && s + i < buf.length; i += 1) {
    const t = i / SR;
    const w = rnd();
    low += lp * (w - low);
    const hpv = low - (hp > 0 ? (hp * prev + (1 - hp) * low) : 0);
    prev = low;
    let env = Math.min(1, t / attack) * Math.exp(-decay * t);
    if (bursts) {
      env = 0;
      for (const [bs, bd] of bursts) {
        if (t >= bs && t < bs + bd) env = Math.max(env, Math.sin((Math.PI * (t - bs)) / bd));
      }
    }
    buf[s + i] += hpv * amp * env;
  }
}

const SFX = {
  whoosh(buf) {
    addNoise(buf, 0, 0.3, 0.55, { lp: 0.16, hp: 0.6, attack: 0.09, decay: 7 });
  },
  pop(buf) {
    addSweep(buf, 0, 0.12, 920, 360, 0.7, { decay: 34 });
  },
  impact(buf) {
    addSweep(buf, 0, 0.5, 120, 44, 0.9, { decay: 9, harm: 0.2 });
    addNoise(buf, 0, 0.06, 0.35, { decay: 40 });
  },
  tick(buf) {
    addSweep(buf, 0, 0.06, 1900, 1500, 0.5, { decay: 80 });
  },
  paper(buf) {
    addNoise(buf, 0, 0.36, 0.5, { lp: 0.55, hp: 0.72, bursts: [[0.0, 0.06], [0.09, 0.07], [0.2, 0.1]] });
  },
  notify(buf) {
    addSweep(buf, 0, 0.16, 880, 880, 0.6, { decay: 12, harm: 0.3 });
    addSweep(buf, 0.15, 0.24, 1174.7, 1174.7, 0.55, { decay: 9, harm: 0.3 });
  },
  alarm(buf) {
    for (const s of [0, 0.24]) {
      addSweep(buf, s, 0.16, 720, 720, 0.55, { decay: 3, attack: 0.01, harm: 0.45 });
      addSweep(buf, s, 0.16, 900, 900, 0.35, { decay: 3, attack: 0.01 });
    }
  },
  cash(buf) {
    [[0, 1568], [0.07, 2093], [0.14, 2637]].forEach(([s, f]) => {
      addSweep(buf, s, 0.28, f, f, 0.5, { decay: 14, harm: 0.5 });
    });
  },
  stamp(buf) {
    addSweep(buf, 0, 0.28, 96, 60, 0.9, { decay: 16, harm: 0.2 });
    addNoise(buf, 0, 0.04, 0.4, { decay: 60 });
  },
  riser(buf) {
    addSweep(buf, 0, 0.8, 180, 1150, 0.5, { decay: 0, attack: 0.05, harm: 0.3 });
    addNoise(buf, 0, 0.8, 0.25, { lp: 0.3, hp: 0.7, decay: 0, attack: 0.5 });
  },
  heartbeat(buf) {
    for (const s of [0, 0.24]) {
      addSweep(buf, s, 0.2, 64, 48, 0.9, { decay: 14, attack: 0.01, harm: 0.15 });
    }
  },
  siren(buf) {
    const n = len(1.8);
    let phase = 0;
    for (let i = 0; i < n; i += 1) {
      const t = i / SR;
      const f = 620 + 260 * Math.sin((2 * Math.PI * t) / 0.9);
      phase += (2 * Math.PI * f) / SR;
      const env = Math.min(1, t / 0.15) * Math.max(0, Math.min(1, (1.8 - t) / 0.3));
      buf[i] += Math.sin(phase) * 0.55 * env;
    }
  },
  click(buf) {
    addSweep(buf, 0, 0.07, 2300, 1800, 0.6, { decay: 90 });
    addNoise(buf, 0, 0.02, 0.3, { decay: 90 });
  },
  ding(buf) {
    addSweep(buf, 0, 0.5, 1320, 1320, 0.5, { decay: 9, harm: 0.45 });
  },
  thud(buf) {
    addSweep(buf, 0, 0.5, 70, 46, 0.9, { decay: 8, harm: 0.2 });
  },
};

const DURATIONS = {
  whoosh: 0.32, pop: 0.14, impact: 0.52, tick: 0.07, paper: 0.38, notify: 0.42,
  alarm: 0.42, cash: 0.46, stamp: 0.3, riser: 0.82, heartbeat: 0.48, siren: 1.82,
  click: 0.08, ding: 0.52, thud: 0.52,
};

for (const [id, fn] of Object.entries(SFX)) {
  const buf = new Float32Array(len(DURATIONS[id] || 0.4));
  fn(buf);
  normalize(buf, id === "whoosh" || id === "paper" || id === "riser" ? 0.5 : 0.8);
  writeWav(path.join(OUT_DIR, `${id}.wav`), buf);
}
console.log(`sfx generated: ${Object.keys(SFX).length} -> public/sfx`);
