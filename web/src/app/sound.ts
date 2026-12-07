/**
 * UI sounds, synthesized with Web Audio (no audio files, no network, nothing to license).
 * - click: a soft short "tick" on every button/link press (on by default, can be turned off in Settings)
 * - ambient: a light, cheerful generated loop as background music (off by default; browsers only allow audio
 *   after the visitor interacts, so it starts on the next tap)
 * Preferences are per device (like the color theme).
 */
import { useCallback, useEffect, useState } from 'react';
import { FREE_PACK, type ClickPreset, type MusicPreset } from '@core';

const KEY = { click: 'aummondex.sound.click', ambient: 'aummondex.sound.ambient' } as const;
type Kind = keyof typeof KEY;
const DEFAULTS: Record<Kind, boolean> = { click: true, ambient: false };
const load = (k: Kind) => { try { const v = localStorage.getItem(KEY[k]); return v === null ? DEFAULTS[k] : v === '1'; } catch { return DEFAULTS[k]; } };
const save = (k: Kind, on: boolean) => { try { localStorage.setItem(KEY[k], on ? '1' : '0'); } catch { /* ignore */ } };

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (ctx) return ctx;
  const C = typeof window !== 'undefined' ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined;
  if (!C) return null;
  try { ctx = new C(); } catch { return null; }
  return ctx;
}

const prefs = { click: load('click'), ambient: load('ambient') };
// Current presets: the free ones, or the VIP choice (set by VipEffects once the VIP pack is loaded).
let clickPreset: ClickPreset = FREE_PACK.clicks[0]!;
let music: MusicPreset = FREE_PACK.music[0]!;
export function setClickPreset(p: ClickPreset) { clickPreset = p; }
/** Switch the music; restarts the loop if it is playing. */
export function setMusicPreset(p: MusicPreset) {
  if (p.id === music.id) return;
  music = p;
  if (ambient) { stopAmbient(); window.setTimeout(startAmbient, 1100); }
}
/** Short rising fanfare (VIP scoreboard: someone takes the lead). Plays even if clicks are off. */
export function playFanfare() {
  const a = audio(); if (!a) return;
  if (a.state === 'suspended') void a.resume();
  const out = a.createGain(); out.gain.value = 0.6; out.connect(a.destination);
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(a, out, f, a.currentTime + i * 0.09, 0.25, 'triangle', 0.08));
}
/** Short preview of a click sound (settings picker). */
export function previewClick(p: ClickPreset) { const prev = clickPreset, on = prefs.click; clickPreset = p; prefs.click = true; playClick(); clickPreset = prev; prefs.click = on; }

/** Soft "tick" — short, quiet, slightly varied so repeated taps don't sound robotic. */
export function playClick() {
  if (!prefs.click) return;
  const a = audio(); if (!a) return;
  if (a.state === 'suspended') void a.resume();
  const p = clickPreset;
  const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
  o.type = p.wave;
  o.frequency.setValueAtTime(p.from * (1 + Math.random() * 0.12), t);
  o.frequency.exponentialRampToValueAtTime(p.to, t + p.dur * 0.7);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(p.gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + p.dur + 0.01);
}

// ── Ambient music: a generated loop from the current preset (chords → plucky arpeggio + soft pad + bass).
// Free preset: light, cheerful C G Am F at ≈100 BPM; VIP presets change chords, tempo, timbre and filter.
let ambient: { out: GainNode; timer: number; step: number } | null = null;

function note(a: AudioContext, out: GainNode, f: number, at: number, len: number, type: OscillatorType, peak: number) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(peak, at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(out);
  o.start(at); o.stop(at + len + 0.05);
}

function playChord(a: AudioContext, out: GainNode, freqs: number[], at: number) {
  const m = music, eighth = m.bar / 8;
  m.arp.forEach((i, k) => note(a, out, freqs[i % freqs.length]! * (k >= 4 ? 4 : 2), at + k * eighth, eighth * 1.8, m.wave, 0.05)); // pluck, 2nd half an octave up
  for (const f of freqs) note(a, out, f, at, m.bar * 0.95, m.pad, 0.025); // soft pad
  note(a, out, freqs[0]! / 2, at, eighth * 3, 'sine', 0.08); // bass on 1
  note(a, out, freqs[0]! / 2, at + eighth * 4, eighth * 3, 'sine', 0.06); // and 3
}

function startAmbient() {
  const a = audio(); if (!a || ambient) return;
  if (a.state === 'suspended') void a.resume();
  const out = a.createGain(), lp = a.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = music.cutoff;
  out.gain.setValueAtTime(0, a.currentTime);
  out.gain.linearRampToValueAtTime(music.volume, a.currentTime + 2);
  out.connect(lp).connect(a.destination);
  const state = { out, timer: 0, step: 0 };
  let next = a.currentTime + 0.05; // audio-clock schedule keeps the rhythm steady despite timer jitter
  const tick = () => {
    if (next < a.currentTime) next = a.currentTime + 0.05; // tab was suspended
    const m = music;
    playChord(a, out, m.chords[state.step % m.chords.length]!, next);
    state.step++; next += m.bar;
    state.timer = window.setTimeout(tick, Math.max(0, (next - a.currentTime - 0.4) * 1000));
  };
  ambient = state;
  tick();
}

function stopAmbient() {
  const a = ctx; if (!ambient || !a) { ambient = null; return; }
  const { out, timer } = ambient;
  window.clearTimeout(timer);
  out.gain.cancelScheduledValues(a.currentTime);
  out.gain.setValueAtTime(out.gain.value, a.currentTime);
  out.gain.linearRampToValueAtTime(0, a.currentTime + 1);
  window.setTimeout(() => out.disconnect(), 1200);
  ambient = null;
}

const PRESSABLE = 'button, a[href], [role="button"], [role="tab"], [role="radio"], [role="switch"], summary, input[type="checkbox"], label:has(input[type="checkbox"])';

/** One global listener: every press on an enabled button/link plays the tick; ambient starts on the first gesture if enabled. */
export function startSound() {
  if (typeof document === 'undefined') return;
  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest(PRESSABLE) : null;
    if (el && !(el as HTMLButtonElement).disabled && el.getAttribute('aria-disabled') !== 'true') playClick();
    if (prefs.ambient && !ambient) startAmbient();
  }, { capture: true });
  // Pause the music when the app is in the background (and resume when it's back).
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') void ctx.suspend(); else if (prefs.click || prefs.ambient) void ctx.resume();
  });
}

/** Settings toggles. */
export function useSound() {
  const [click, setClickState] = useState(prefs.click);
  const [amb, setAmbState] = useState(prefs.ambient);
  useEffect(() => { prefs.click = click; }, [click]);
  const setClick = useCallback((on: boolean) => { prefs.click = on; save('click', on); setClickState(on); }, []);
  const setAmbient = useCallback((on: boolean) => {
    prefs.ambient = on; save('ambient', on); setAmbState(on);
    if (on) startAmbient(); else stopAmbient(); // called from a tap, so the browser allows audio
  }, []);
  return { click, setClick, ambient: amb, setAmbient };
}
