#!/usr/bin/env node
/**
 * Procedural, section-aware BGM generator (no external API).
 * Renders a stereo 16-bit WAV at 44100 Hz, then encodes MP3 via ffmpeg.
 *
 * Layers: warm pad, pulsing sub-bass, kick, snare/clap, hats, arp plucks
 * with ping-pong echo, and page-boundary noise risers. Intensity follows
 * the episode's 7 pages (hook / setup / step-1..4 / outro).
 *
 * Usage:
 *   node scripts/generate-bgm.mjs <slug> <episode-id>
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SR = 44100;
const BPM = 92;
const BEAT = 60 / BPM;

const [slug = "anti-fraud", episodeId = "ep-01", ...rest] = process.argv.slice(2);
const episodeDir = path.join(ROOT_DIR, "accounts", slug, "episodes", episodeId);
const visualPath = path.join(episodeDir, "visual-script.json");
const outMp3 = path.join(episodeDir, "assets", "bgm.mp3");
const visual = JSON.parse(fs.readFileSync(visualPath, "utf8").replace(/^﻿/, ""));

const durationSec = Math.max(
  30,
  Number(rest.find((a) => /^[\d.]+$/.test(a))) || Number(visual.totalDurationSec) || 230,
);
const totalSamples = Math.ceil((durationSec + 0.05) * SR);
const L = new Float32Array(totalSamples);
const R = new Float32Array(totalSamples);

// deterministic RNG for noise textures
let seed = 20261219;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
};

// ---- harmony ----
// A minor: Am – F – C – G, each chord lasts 2 bars (8 beats)
const CHORDS = [
  { root: 55.0, tones: [110.0, 164.81, 220.0, 261.63, 329.63], arp: [220.0, 329.63, 261.63, 440.0, 329.63, 261.63, 220.0, 392.0] },
  { root: 43.65, tones: [87.31, 130.81, 174.61, 220.0, 261.63], arp: [261.63, 349.23, 220.0, 440.0, 349.23, 261.63, 220.0, 523.25] },
  { root: 65.41, tones: [130.81, 196.0, 261.63, 329.63, 392.0], arp: [261.63, 392.0, 329.63, 523.25, 392.0, 329.63, 261.63, 659.25] },
  { root: 49.0, tones: [98.0, 146.83, 196.0, 246.94, 293.66], arp: [293.66, 392.0, 246.94, 493.88, 392.0, 293.66, 246.94, 587.33] },
];

// ---- page intensity map ----
const pages = visual.pages ?? [];
const pageAt = (t) => pages.find((p) => t >= p.startSec && t < p.endSec) ?? pages[pages.length - 1];
const intensityOf = (page) => {
  if (!page) return 0.9;
  if (page.layer === "hook") return 0.82;
  if (page.layer === "setup") return 0.52;
  if (page.layer === "outro") return 0.6;
  const order = { "step-1": 0.86, "step-2": 0.98, "step-3": 0.9, "step-4": 1.08 };
  return order[page.id] ?? 0.92;
};

function addTone(t0, dur, freq, amp, opts) {
  const { attack = 0.01, decay = 0, release = 0.05, pan = 0, harm2 = 0, detune = 0, phase0 = 0 } = opts ?? {};
  const s = Math.max(0, Math.round(t0 * SR));
  const n = Math.min(totalSamples - s, Math.round(dur * SR));
  if (n <= 0) return;
  const gl = Math.cos((pan + 1) * Math.PI * 0.25);
  const gr = Math.sin((pan + 1) * Math.PI * 0.25);
  const w0 = (2 * Math.PI * freq) / SR;
  const w1 = (2 * Math.PI * freq * (1 + detune)) / SR;
  const aN = Math.max(1, Math.round(attack * SR));
  const rN = Math.max(1, Math.round(release * SR));
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    let env = 1;
    if (i < aN) env *= i / aN;
    if (i > n - rN) env *= (n - i) / rN;
    if (decay > 0) env *= Math.exp(-decay * t);
    const p0 = w0 * i + phase0;
    let v = Math.sin(p0) + harm2 * Math.sin(2 * p0) + 0.5 * Math.sin(w1 * i + phase0 * 1.3);
    v *= amp * env;
    L[s + i] += v * gl;
    R[s + i] += v * gr;
  }
}

function addNoise(t0, dur, amp, opts) {
  const { attack = 0.005, decay = 20, pan = 0, hp = 0.85, lp = 1 } = opts ?? {};
  const s = Math.max(0, Math.round(t0 * SR));
  const n = Math.min(totalSamples - s, Math.round(dur * SR));
  if (n <= 0) return;
  const gl = Math.cos((pan + 1) * Math.PI * 0.25);
  const gr = Math.sin((pan + 1) * Math.PI * 0.25);
  let low = 0;
  let prev = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    const w = rnd();
    low += lp * (w - low);
    const high = low - (hp * prev + (1 - hp) * low);
    prev = low;
    const env = Math.min(1, t / attack) * Math.exp(-decay * t);
    const v = high * amp * env;
    L[s + i] += v * gl;
    R[s + i] += v * gr;
  }
}

function addRiser(tEnd, dur, amp) {
  const s = Math.max(0, Math.round((tEnd - dur) * SR));
  const n = Math.min(totalSamples - s, Math.round(dur * SR));
  let low = 0;
  let low2 = 0;
  for (let i = 0; i < n; i += 1) {
    const k = i / n;
    const w = rnd();
    low += (0.05 + 0.3 * k) * (w - low);
    low2 += 0.5 * (low - low2);
    const band = low - low2;
    const env = Math.pow(k, 2.2) * (1 - Math.max(0, (k - 0.96) / 0.04));
    const v = band * amp * env;
    L[s + i] += v * 0.8;
    R[s + i] += v * 1.0;
  }
}

// ---- schedule ----
const totalBeats = Math.ceil((durationSec + 0.1) / BEAT);
const chordLenBeats = 8;
const chordStartBeats = [];
for (let b = 0; b < totalBeats; b += chordLenBeats) chordStartBeats.push(b);

// pads (long, overlapping release)
for (const b0 of chordStartBeats) {
  const t0 = b0 * BEAT;
  const ch = CHORDS[(b0 / chordLenBeats) % CHORDS.length];
  const len = chordLenBeats * BEAT;
  if (t0 >= durationSec) break;
  const page = pageAt(t0 + 0.01);
  const inten = intensityOf(page);
  ch.tones.forEach((f, i) => {
    addTone(t0, Math.min(len + 0.8, durationSec + 0.6 - t0), f, 0.032 * (0.8 + 0.25 * inten), {
      attack: 0.55,
      release: 1.0,
      pan: i % 2 === 0 ? -0.35 : 0.35,
      detune: i % 2 === 0 ? 0.0016 : -0.0016,
      harm2: 0.18,
      phase0: i * 0.7,
    });
  });
}

// per-beat grooving
for (let b = 0; b < totalBeats; b += 1) {
  const t = b * BEAT;
  if (t >= durationSec) break;
  const page = pageAt(t);
  const inten = intensityOf(page);
  const ch = CHORDS[Math.floor(b / chordLenBeats) % CHORDS.length];
  const beatInBar = b % 4;
  const inChordBeat = b % chordLenBeats;

  // kick
  const kickOn = inten >= 0.7 ? true : beatInBar === 0 || beatInBar === 2;
  if (kickOn) {
    const s = Math.round(t * SR);
    const n = Math.min(totalSamples - s, Math.round(0.16 * SR));
    let phase = 0;
    for (let i = 0; i < n; i += 1) {
      const tt = i / SR;
      const f = 46 + 95 * Math.exp(-tt * 38);
      phase += (2 * Math.PI * f) / SR;
      const env = Math.min(1, tt / 0.004) * Math.exp(-tt * 22);
      const v = Math.sin(phase) * env * 0.32 * (0.75 + 0.3 * inten);
      L[s + i] += v * 0.72;
      R[s + i] += v * 0.72;
    }
  }

  // snare / clap on 2 & 4
  if (inten >= 0.75 && (beatInBar === 1 || beatInBar === 3)) {
    addNoise(t, 0.14, 0.12 * (0.8 + 0.3 * inten), { decay: 26, hp: 0.55, pan: 0.05 });
    addTone(t, 0.09, 196, 0.05, { decay: 30, attack: 0.002, pan: 0 });
  }

  // hats: 8ths, brighter off-beat; 16th ghosts at high intensity
  const hatSteps = inten >= 0.85 ? 4 : 2;
  for (let h = 0; h < hatSteps; h += 1) {
    const th = t + (BEAT / hatSteps) * h;
    if (th >= durationSec) break;
    const accent = h === hatSteps / 2 ? 1.0 : h === 0 ? 0.55 : 0.38;
    if (inten < 0.6 && h % 2 === 1) continue;
    addNoise(th, 0.055, 0.055 * accent * (0.7 + 0.35 * inten), {
      decay: 70,
      hp: 0.93,
      pan: h % 2 === 0 ? -0.22 : 0.26,
    });
  }

  // bass pulse: 8th-note pattern
  const bassPattern = [1, 0, 0.72, 0, 0.92, 0, 0.66, 0.5];
  for (let k = 0; k < 8; k += 1) {
    const w = bassPattern[k];
    if (!w) continue;
    const tb = t + (BEAT / 2) * k;
    if (tb >= durationSec) break;
    const f = ch.root * (k === 6 ? 1.5 : 1);
    addTone(tb, 0.26, f, 0.115 * w * (0.65 + 0.4 * inten), {
      attack: 0.008,
      decay: 7.5,
      release: 0.03,
      harm2: 0.25,
    });
  }

  // arp pluck: 8th notes in body steps & hook, sparser in setup/outro
  const arpOn = page?.layer === "body" || (page?.layer === "hook" && inChordBeat >= 2) || (page?.layer === "outro" && beatInBar < 2);
  if (arpOn) {
    for (let k = 0; k < 2; k += 1) {
      const step = inChordBeat * 2 + k;
      const tb = t + (BEAT / 2) * k;
      if (tb >= durationSec) break;
      const f = ch.arp[step % ch.arp.length];
      const amp = (k === 0 ? 0.046 : 0.036) * (0.65 + 0.4 * inten);
      const pan = k === 0 ? -0.42 : 0.42;
      addTone(tb, 0.3, f, amp, { attack: 0.004, decay: 11, release: 0.04, harm2: 0.35, pan });
      // ping-pong echo
      addTone(tb + BEAT * 0.5, 0.26, f, amp * 0.34, { attack: 0.004, decay: 12, release: 0.04, harm2: 0.3, pan: -pan });
      addTone(tb + BEAT * 1.0, 0.22, f, amp * 0.16, { attack: 0.004, decay: 13, release: 0.04, harm2: 0.25, pan });
    }
  }
}

// page-boundary risers (skip the very first page start)
pages.slice(1).forEach((p) => {
  if (p.startSec > 2 && p.startSec < durationSec) addRiser(p.startSec, 1.5, 0.16);
});

// gentle master fade-in / fade-out and soft limiting
const fadeIn = Math.round(0.35 * SR);
const fadeOut = Math.round(1.6 * SR);
let peak = 0;
for (let i = 0; i < totalSamples; i += 1) {
  let g = 1;
  if (i < fadeIn) g *= i / fadeIn;
  if (i > totalSamples - fadeOut) g *= Math.max(0, (totalSamples - i) / fadeOut);
  L[i] *= g;
  R[i] *= g;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const drive = peak > 0 ? Math.min(1.6, 0.86 / peak) : 1;
for (let i = 0; i < totalSamples; i += 1) {
  L[i] = Math.tanh(L[i] * drive * 1.05) * 0.92;
  R[i] = Math.tanh(R[i] * drive * 1.05) * 0.92;
}

// ---- write WAV ----
const wavPath = outMp3.replace(/\.mp3$/i, ".wav");
const dataBytes = totalSamples * 4;
const buf = Buffer.alloc(44 + dataBytes);
buf.write("RIFF", 0);
buf.writeUInt32LE(36 + dataBytes, 4);
buf.write("WAVE", 8);
buf.write("fmt ", 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write("data", 36);
buf.writeUInt32LE(dataBytes, 40);
for (let i = 0; i < totalSamples; i += 1) {
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4);
}
fs.writeFileSync(wavPath, buf);

const enc = spawnSync("ffmpeg", ["-y", "-v", "error", "-i", wavPath, "-c:a", "libmp3lame", "-b:a", "192k", outMp3], { encoding: "utf8" });
if (enc.status !== 0) throw new Error(enc.stderr || "ffmpeg encode failed");
fs.unlinkSync(wavPath);

console.log(JSON.stringify({ status: "PASS", out: outMp3, durationSec, bpm: BPM, peakBeforeDrive: Number(peak.toFixed(3)), drive: Number(drive.toFixed(3)) }, null, 2));
