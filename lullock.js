// lullock.js — Lullock, the bedtime puzzle that dims you to sleep.
//
// One session, three quiet movements:
//   1. Gather drifting stars into a constellation (Crescent).
//   2. Gather them again (Lullaby) — the room grows darker.
//   3. Gather them a last time (Dreamer) — the sound grows softer.
//   4. Four slow breaths, then good night.
//
// There is no score, no timer, and no way to fail. A tap that
// misses a star only makes a soft ripple in the sky. The puzzle
// is deliberately easy: the constellation guide is always visible
// as faint dots, and any star you tap glides to the nearest empty
// place in it. The point is the winding down, not the winning.
//
// Everything is drawn on one canvas and every sound is made with
// the Web Audio API, so the page needs no images, no audio files,
// and no network at all. It runs from a plain file open or from
// `node main.mjs --serve`.

"use strict";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const whisperEl = document.getElementById("whisper");
const breathEl = document.getElementById("breath");
const breathCircle = document.getElementById("breath-circle");
const breathWords = document.getElementById("breath-words");
const breathCount = document.getElementById("breath-count");
const goodnightEl = document.getElementById("goodnight");
const beginBtn = document.getElementById("begin");
const soundBtn = document.getElementById("sound");
const againBtn = document.getElementById("again");

// The three constellations, drawn as fractions of the canvas so
// they fit any window. Each list is the shape of one quiet figure
// in the sky: a crescent moon, a lullaby's gentle wave, and a
// little dipper for dreamers. The numbers are hand-placed, not
// copied from any star chart — they only need to feel like a
// curve a sleepy hand could trace.
const PHASES = [
  {
    name: "Crescent",
    slots: [
      [0.42, 0.30], [0.48, 0.24], [0.55, 0.23],
      [0.60, 0.28], [0.58, 0.36],
    ],
    done: "the crescent is complete — the room grows a little darker",
  },
  {
    name: "Lullaby",
    slots: [
      [0.36, 0.42], [0.43, 0.36], [0.50, 0.40],
      [0.57, 0.47], [0.63, 0.42], [0.68, 0.35],
    ],
    done: "the lullaby is sung — the sound grows a little softer",
  },
  {
    name: "Dreamer",
    slots: [
      [0.38, 0.55], [0.44, 0.50], [0.50, 0.52],
      [0.55, 0.58], [0.60, 0.55], [0.65, 0.49], [0.70, 0.53],
    ],
    done: "the dreamer is lit — the night is ready for breath",
  },
];

// How dark the veil becomes after each constellation, and how
// quiet the room becomes. The steps are small on purpose: the
// eye should never catch the darkening happening, only notice
// afterwards that the room is darker than before.
const VEIL_STEPS = [0.22, 0.45, 0.62, 0.78];
const VOLUME_STEPS = [0.14, 0.10, 0.07, 0.045, 0.02];

// Gentle pentatonic notes for the chime that sounds when a star
// settles into place. They rise one step per star, so a finished
// constellation has quietly climbed a little scale.
const CHIME_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

// Session state. Nothing here is a score: `phase` is simply
// which constellation the sky is showing, and `filled` counts
// how many of its places are lit so far.
const state = {
  started: false,
  phase: 0,
  filled: 0,
  soundOn: true,
  breathing: false,
  breathNumber: 0,
  width: 0,
  height: 0,
  dpr: 1,
  reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
};

// ---- the drifting sky -------------------------------------------------
//
// The sky is full of small stars that drift downwards very slowly,
// like dust in lamplight, swaying a touch side to side and
// twinkling almost imperceptibly. They are the pool the player
// gathers from: tapping one sends it gliding into the constellation.

const stars = [];
const ripples = [];
const gliding = []; // stars travelling toward an empty slot

function makeStar(anywhere) {
  return {
    // Position in pixels. New stars arrive at the top; on a fresh
    // night they are scattered everywhere so the sky is full.
    x: Math.random() * state.width,
    y: anywhere ? Math.random() * state.height : -8,
    r: 0.8 + Math.random() * 1.7,
    drift: (state.reducedMotion ? 0.02 : 0.06) + Math.random() * 0.10,
    sway: Math.random() * Math.PI * 2,
    swaySpeed: 0.00012 + Math.random() * 0.00025,
    twinkle: Math.random() * Math.PI * 2,
    twinkleSpeed: 0.0004 + Math.random() * 0.0011,
    warm: Math.random() < 0.18, // a few stars are warm gold, most are cool white
  };
}

function resizeSky() {
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  // Keep the sky full at any window size.
  const wanted = Math.floor((state.width * state.height) / 14000);
  while (stars.length < wanted) stars.push(makeStar(true));
  while (stars.length > wanted) stars.pop();
}

function slotPosition(slot) {
  // Slots are stored as fractions so the figure keeps its shape
  // on any screen, centred in the middle band of the sky.
  return { x: slot[0] * state.width, y: slot[1] * state.height };
}

function drawGuide() {
  if (state.breathing) return; // the guide rests once breathing begins
  const phase = PHASES[state.phase];
  ctx.save();
  ctx.strokeStyle = "rgba(223, 228, 245, 0.16)";
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 7]);
  ctx.beginPath();
  phase.slots.forEach((slot, i) => {
    const p = slotPosition(slot);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  phase.slots.forEach((slot, i) => {
    const p = slotPosition(slot);
    const lit = i < state.filled;
    ctx.beginPath();
    ctx.arc(p.x, p.y, lit ? 5 : 3, 0, Math.PI * 2);
    ctx.fillStyle = lit
      ? "rgba(242, 212, 146, 0.95)"
      : "rgba(223, 228, 245, 0.35)";
    ctx.fill();
  });
  ctx.restore();
}

// ---- drawing one frame ----------------------------------------------
//
// Each frame: the drifting stars move a hair, the twinkle breathes,
// gliding stars ease toward their slot, and ripples widen and fade.
// Nothing ever snaps; every motion eases, because a bedtime
// puzzle should never startle.

function drawStars(now) {
  for (const s of stars) {
    s.y += s.drift;
    s.sway += s.swaySpeed * 16;
    s.twinkle += s.twinkleSpeed * 16;
    const alpha = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(s.twinkle));
    ctx.beginPath();
    ctx.arc(s.x + Math.sin(s.sway) * 6, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = s.warm
      ? `rgba(242, 212, 146, ${alpha})`
      : `rgba(223, 228, 245, ${alpha})`;
    ctx.fill();
    if (s.y > state.height + 8) {
      Object.assign(s, makeStar(false));
    }
  }
}

function drawGliding(now) {
  for (let i = gliding.length - 1; i >= 0; i--) {
    const g = gliding[i];
    const t = Math.min(1, (now - g.start) / 1200);
    // Ease in-out: the star leaves gently and arrives gently.
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const x = g.fromX + (g.toX - g.fromX) * e;
    const y = g.fromY + (g.toY - g.fromY) * e;
    ctx.beginPath();
    ctx.arc(x, y, 2.6 + 1.6 * Math.sin(t * Math.PI), 0, Math.PI * 2);
    ctx.fillStyle = "rgba(242, 212, 146, 0.95)";
    ctx.shadowColor = "rgba(242, 212, 146, 0.9)";
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    if (t >= 1) {
      gliding.splice(i, 1);
      settleStar(g.slotIndex);
    }
  }
}

function drawRipples() {
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.radius += 0.45;
    r.alpha -= 0.006;
    if (r.alpha <= 0) {
      ripples.splice(i, 1);
      continue;
    }
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(223, 228, 245, ${r.alpha})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

// ---- gathering --------------------------------------------------------
//
// Tap a star and it glides to the nearest empty place in the
// constellation. Tap empty sky and only a ripple answers —
// nothing is ever wrong, the sky simply listens.

function nearestStar(x, y) {
  let best = null;
  let bestDist = 46; // generous tap target: sleepy fingers welcome
  for (const s of stars) {
    const dx = s.x + Math.sin(s.sway) * 6 - x;
    const dy = s.y - y;
    const d = Math.hypot(dx, dy);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

function onSkyTap(event) {
  if (!state.started || state.breathing) return;
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const phase = PHASES[state.phase];
  const star = nearestStar(x, y);
  if (!star) {
    ripples.push({ x, y, radius: 4, alpha: 0.35 });
    return;
  }
  // Remove the star from the drifting pool and send it gliding.
  stars.splice(stars.indexOf(star), 1);
  stars.push(makeStar(false));
  const slotIndex = state.filled;
  const target = slotPosition(phase.slots[slotIndex]);
  gliding.push({
    fromX: star.x,
    fromY: star.y,
    toX: target.x,
    toY: target.y,
    start: performance.now(),
    slotIndex,
  });
  // A soft chime, one note higher than the last star placed.
  playChime(CHIME_NOTES[slotIndex % CHIME_NOTES.length]);
}

// ---- settling, dimming, and the end of the night ----------------------
//
// When a gliding star arrives, its place lights up. When the last
// place of a constellation lights, the room darkens one slow step
// and the sound hushes one step — the two fades are the whole
// arc of the session, and both are gradual by design.

function settleStar() {
  state.filled += 1;
  const phase = PHASES[state.phase];
  if (state.filled < phase.slots.length) {
    const left = phase.slots.length - state.filled;
    whisper(`one more star finds its place — ${left} still drifting`);
    return;
  }
  // The constellation is complete.
  whisper(phase.done);
  playArpeggio();
  const step = state.phase + 1; // 1, 2, then 3
  setVeil(VEIL_STEPS[step - 1]);
  setVolume(VOLUME_STEPS[step]);
  setTimeout(() => {
    if (state.phase < PHASES.length - 1) {
      state.phase += 1;
      state.filled = 0;
      whisper(`the ${PHASES[state.phase].name} waits, patient as sleep`);
    } else {
      beginBreathing();
    }
  }, 2600);
}

function whisper(text) {
  whisperEl.style.opacity = 0;
  setTimeout(() => {
    whisperEl.textContent = text;
    whisperEl.style.opacity = 1;
  }, 900);
}

function setVeil(opacity) {
  // The CSS transition on #dim is nine seconds long, so this one
  // assignment is the entire dimming effect: slow, smooth, and
  // impossible to notice while it happens.
  document.documentElement.style.setProperty("--veil", String(opacity));
}

// ---- the breathing cue ------------------------------------------------
//
// Four breaths close the night: four seconds in, six seconds out.
// The circle grows and shrinks with the words, and the room is at
// its darkest and quietest while it happens. After the fourth
// exhale, the words give way to good night.

function beginBreathing() {
  state.breathing = true;
  state.breathNumber = 0;
  whisperEl.style.opacity = 0;
  breathEl.hidden = false;
  againBtn.hidden = false;
  setVeil(VEIL_STEPS[3]);
  setVolume(VOLUME_STEPS[4]);
  nextBreath();
}

function nextBreath() {
  if (state.breathNumber >= 4) {
    breathEl.hidden = true;
    goodnightEl.hidden = false;
    return;
  }
  state.breathNumber += 1;
  breathCount.textContent = `breath ${["one", "two", "three", "four"][state.breathNumber - 1]} of four`;
  // Inhale: the circle grows over four seconds.
  breathWords.textContent = "breathe in…";
  breathCircle.classList.remove("exhale");
  breathCircle.classList.add("inhale");
  setTimeout(() => {
    // Exhale: the circle shrinks over six seconds.
    breathWords.textContent = "breathe out…";
    breathCircle.classList.remove("inhale");
    breathCircle.classList.add("exhale");
    setTimeout(nextBreath, 6000);
  }, 4000);
}

// ---- the sound of the room --------------------------------------------
//
// All sound is synthesised with the Web Audio API: a soft two-note
// pad that hums underneath everything, a breath of filtered noise
// like night air, and the little chimes. No audio files, no
// network, and the volume only ever moves downwards in slow ramps
// so the hush is as gradual as the darkening.

let audio = null; // created on the first Begin tap (browsers require a gesture)

function startAudio() {
  if (audio) return;
  const context = new (window.AudioContext || window.webkitAudioContext)();
  const master = context.createGain();
  master.gain.value = VOLUME_STEPS[0];
  master.connect(context.destination);

  // The pad: two low sine voices a fifth apart, breathing slowly
  // through a low-pass filter so the tone never sits still.
  const padGain = context.createGain();
  padGain.gain.value = 0.5;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  filter.connect(padGain);
  padGain.connect(master);
  for (const freq of [196.0, 294.66]) {
    const osc = context.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    osc.connect(filter);
    osc.start();
  }
  const lfo = context.createOscillator();
  lfo.frequency.value = 0.07; // one slow swell every ~14 seconds
  const lfoGain = context.createGain();
  lfoGain.gain.value = 140;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start();

  // Night air: looped white noise, heavily muffled, barely there.
  const noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = context.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  const noiseFilter = context.createBiquadFilter();
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 320;
  const noiseGain = context.createGain();
  noiseGain.gain.value = 0.05;
  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(master);
  noise.start();

  audio = { context, master };
}

function setVolume(level) {
  if (!audio) return;
  // Eight seconds of ramp: the hush arrives the way the dark does.
  audio.master.gain.linearRampToValueAtTime(level, audio.context.currentTime + 8);
}

function playChime(freq) {
  if (!audio || !state.soundOn) return;
  const { context, master } = audio;
  const osc = context.createOscillator();
  osc.type = "sine";
  osc.frequency.value = freq;
  const gain = context.createGain();
  const now = context.currentTime;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + 3);
}

function playArpeggio() {
  // A finished constellation rings its notes one after another,
  // slowly, like a music box winding down.
  CHIME_NOTES.slice(0, 4).forEach((freq, i) => {
    setTimeout(() => playChime(freq), i * 420);
  });
}

// ---- buttons and the main loop ----------------------------------------

beginBtn.addEventListener("click", () => {
  state.started = true;
  startAudio();
  if (audio && audio.context.state === "suspended") audio.context.resume();
  beginBtn.hidden = true;
  soundBtn.hidden = false;
  againBtn.hidden = false;
  whisper("the Crescent waits, patient as sleep");
});

soundBtn.addEventListener("click", () => {
  state.soundOn = !state.soundOn;
  soundBtn.textContent = state.soundOn ? "Sound: on" : "Sound: off";
  soundBtn.setAttribute("aria-pressed", String(state.soundOn));
  if (audio) {
    // Hushing is instant here because the player asked for it;
    // the slow fades are only for the night's own arc.
    audio.master.gain.linearRampToValueAtTime(
      state.soundOn ? VOLUME_STEPS[Math.min(state.phase + (state.filled >= PHASES[state.phase].slots.length ? 1 : 0), 4)] : 0.0001,
      audio.context.currentTime + 0.6,
    );
  }
});

againBtn.addEventListener("click", () => {
  // Start over: a fresh night, just as gentle as the first one.
  // The veil lifts, the sound returns to its first soft level,
  // and the Crescent waits again.
  state.phase = 0;
  state.filled = 0;
  state.breathing = false;
  state.breathNumber = 0;
  gliding.length = 0;
  breathEl.hidden = true;
  goodnightEl.hidden = true;
  breathCircle.classList.remove("inhale", "exhale");
  setVeil(0);
  setVolume(VOLUME_STEPS[0]);
  whisper("the Crescent waits, patient as sleep");
});

canvas.addEventListener("pointerdown", onSkyTap);
window.addEventListener("resize", resizeSky);

// The loop runs from the moment the page loads, so the sky is
// already drifting behind the Begin button — the night is awake
// before the player is.
function frame(now) {
  ctx.clearRect(0, 0, state.width, state.height);
  drawStars(now);
  drawGuide();
  drawGliding(now);
  drawRipples();
  requestAnimationFrame(frame);
}

resizeSky();
requestAnimationFrame(frame);
