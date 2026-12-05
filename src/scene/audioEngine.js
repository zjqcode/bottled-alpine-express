// Procedural Web Audio API engine:
// 1. Swiss Steel-Comb Music Box ("Alpenhalt Winter Waltz", 32-bar D-Major 3/4)
// 2. Miniature Alpine Steam Whistle (D5 + F#5 + A5)

let audioCtx = null;
let compressor = null;
let musicDryGain = null;
let musicWetGain = null;
let musicMasterGain = null;
let reverbNode = null;
let pluckNoiseBuffer = null;

let isPlaying = false;
let schedulerTimer = null;
let currentStep = 0;
let nextStepTime = 0;
let stateChangeListener = null;

export function setMusicStateListener(cb) {
  stateChangeListener = cb;
}

function notifyStateChange() {
  if (typeof stateChangeListener === 'function') {
    stateChangeListener(getMusicBoxState());
  }
}

const STEPS_PER_BAR = 6; // 3/4 time in eighth-note subdivisions
const BASE_STEP_SEC = 0.315; // ~95 BPM waltz feel
const LOOKAHEAD_SEC = 0.18;
const SCHEDULER_MS = 45;

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function createReverbImpulse(ctx, duration = 2.5, decay = 2.8) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      // Warm damped wooden-parlor reflection tail
      const white = (Math.random() * 2 - 1) * env;
      lp = lp * 0.62 + white * 0.38;
      data[i] = lp * (i < rate * 0.015 ? (i / (rate * 0.015)) : 1.0);
    }
  }
  return impulse;
}

function getPluckNoiseBuffer(ctx) {
  if (pluckNoiseBuffer && pluckNoiseBuffer.sampleRate === ctx.sampleRate) {
    return pluckNoiseBuffer;
  }
  const len = Math.floor(ctx.sampleRate * 0.012);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  pluckNoiseBuffer = buf;
  return buf;
}

function ensureAudioGraph() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!audioCtx) {
    audioCtx = new AudioCtx();
    audioCtx.addEventListener('statechange', notifyStateChange);

    compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.22;
    compressor.connect(audioCtx.destination);

    musicMasterGain = audioCtx.createGain();
    musicMasterGain.gain.value = 0.0001;
    musicMasterGain.connect(compressor);

    const toneFilter = audioCtx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.value = 6800;
    toneFilter.Q.value = 0.7;

    musicDryGain = audioCtx.createGain();
    musicDryGain.gain.value = 0.68;
    musicDryGain.connect(toneFilter);
    toneFilter.connect(musicMasterGain);

    reverbNode = audioCtx.createConvolver();
    reverbNode.buffer = createReverbImpulse(audioCtx, 2.5, 2.8);

    musicWetGain = audioCtx.createGain();
    musicWetGain.gain.value = 0.36;
    musicWetGain.connect(reverbNode);
    reverbNode.connect(musicMasterGain);
  }

  return audioCtx;
}

function triggerMusicBoxNote(ctx, midi, startTime, velocity = 0.8) {
  const freq = midiToFreq(midi);
  // Lower tines sustain warmer (~2.9s at D4), higher tines sparkle briskly (~1.4s at F#6)
  const normPitch = Math.max(0, Math.min(1, (midi - 50) / 40));
  const decaySec = 2.95 - normPitch * 1.45;
  const peak = Math.max(0.02, Math.min(1.0, velocity)) * 0.21;

  // Stereo comb spread (low notes slightly left, high notes slightly right)
  const pan = ((midi - 70) / 22) * 0.24;
  const noteOut = ctx.createGain();
  noteOut.gain.setValueAtTime(1.0, startTime);

  if (ctx.createStereoPanner) {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.28, Math.min(0.28, pan)), startTime);
    noteOut.connect(panner);
    panner.connect(musicDryGain);
    panner.connect(musicWetGain);
  } else {
    noteOut.connect(musicDryGain);
    noteOut.connect(musicWetGain);
  }

  // 1. Pure steel-tine fundamental
  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, startTime);
  const g1 = ctx.createGain();
  g1.gain.setValueAtTime(0.0001, startTime);
  g1.gain.linearRampToValueAtTime(peak, startTime + 0.003);
  g1.gain.exponentialRampToValueAtTime(0.0001, startTime + decaySec);
  osc1.connect(g1);
  g1.connect(noteOut);
  osc1.start(startTime);
  osc1.stop(startTime + decaySec + 0.04);

  // 2. Warm 2nd harmonic shimmer
  if (freq * 2 < 17000) {
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, startTime);
    g2.gain.linearRampToValueAtTime(peak * 0.17, startTime + 0.002);
    g2.gain.exponentialRampToValueAtTime(0.0001, startTime + decaySec * 0.42);
    osc2.connect(g2);
    g2.connect(noteOut);
    osc2.start(startTime);
    osc2.stop(startTime + decaySec * 0.45 + 0.02);
  }

  // 3. Euler-Bernoulli cantilever steel-tine metallic ping (6.25x mode)
  const pingFreq = freq * 6.25;
  if (pingFreq < 16000) {
    const oscPing = ctx.createOscillator();
    oscPing.type = 'sine';
    oscPing.frequency.setValueAtTime(pingFreq, startTime);
    const gPing = ctx.createGain();
    gPing.gain.setValueAtTime(0.0001, startTime);
    gPing.gain.linearRampToValueAtTime(peak * 0.045, startTime + 0.0015);
    gPing.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.068);
    oscPing.connect(gPing);
    gPing.connect(noteOut);
    oscPing.start(startTime);
    oscPing.stop(startTime + 0.08);
  }

  // 4. Subtle mechanical pin-pluck transient
  const pluck = ctx.createBufferSource();
  pluck.buffer = getPluckNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(4200, startTime);
  bp.Q.value = 1.8;
  const gPluck = ctx.createGain();
  gPluck.gain.setValueAtTime(peak * 0.06, startTime);
  gPluck.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.011);
  pluck.connect(bp);
  bp.connect(gPluck);
  gPluck.connect(noteOut);
  pluck.start(startTime);
}

// ===========================================================================
// Original 32-Bar Composition: "Alpenhalt Winter Waltz" (D Major · 3/4 Time)
// Each bar has 6 eighth-note slots: [0, 1, 2, 3, 4, 5]
// ===========================================================================
// Helper to build a bar cleanly from accompaniment pattern + melody slots
function buildScore() {
  // Chord voicings [bass, inner1, inner2, inner3]
  const CHORDS = {
    Dmaj7: [50, 57, 62, 66], // D3, A3, D4, F#4
    Dmaj9: [50, 57, 64, 66], // D3, A3, E4, F#4
    Bm7: [59, 62, 66, 69],   // B3, D4, F#4, A4
    Gmaj7: [55, 62, 66, 71], // G3, D4, F#4, B4
    Gm6: [55, 62, 64, 70],   // G3, D4, E4, Bb4
    A7sus4: [57, 62, 67, 69],// A3, D4, G4, A4
    A7: [57, 61, 67, 69],    // A3, C#4, G4, A4
    Fsm7: [54, 61, 64, 69],  // F#3, C#4, E4, A4
    Em7: [52, 59, 62, 67],   // E3, B3, D4, G4
    D_Fs: [54, 62, 66, 69],  // F#3, D4, F#4, A4
    A_G: [55, 61, 64, 69],   // G3, C#4, E4, A4
    B7: [59, 63, 66, 69],    // B3, D#4, F#4, A4
    D7: [50, 57, 60, 66],    // D3, A3, C4, F#4
  };

  // Each bar entry: { chord, mel: { slot: [midi, vel] }, arpStyle }
  const bars = [
    // --- Section A: Snowfall at Alpenhalt (Bars 1-8) ---
    { chord: 'Dmaj7', mel: { 0: [78, 0.90], 2: [81, 0.85], 4: [86, 0.94] } }, // F#5 A5 D6
    { chord: 'Bm7',   mel: { 0: [85, 0.90], 2: [83, 0.84], 4: [81, 0.86] } }, // C#6 B5 A5
    { chord: 'Gmaj7', mel: { 0: [79, 0.88], 2: [78, 0.82], 3: [79, 0.76], 4: [83, 0.92] } }, // G5 F#5 G5 B5
    { chord: 'A7',    mel: { 0: [81, 0.88], 4: [76, 0.78], 5: [78, 0.75] } }, // A5 ... E5 F#5
    { chord: 'Dmaj7', mel: { 0: [79, 0.88], 2: [78, 0.84], 4: [74, 0.88] } }, // G5 F#5 D5
    { chord: 'Fsm7',  mel: { 0: [73, 0.86], 2: [76, 0.84], 4: [81, 0.90] } }, // C#5 E5 A5
    { chord: 'Em7',   mel: { 0: [79, 0.88], 2: [78, 0.82], 4: [76, 0.84] } }, // G5 F#5 E5
    { chord: 'A7',    mel: { 0: [76, 0.86], 3: [78, 0.76], 4: [81, 0.84] } }, // E5 .. F#5 A5

    // --- Section A': Lanterns on the Viaduct (Bars 9-16) ---
    { chord: 'Dmaj7', mel: { 0: [78, 0.92], 2: [81, 0.86], 4: [86, 0.96] } }, // F#5 A5 D6
    { chord: 'Bm7',   mel: { 0: [88, 0.94], 2: [86, 0.88], 4: [83, 0.86] } }, // E6 D6 B5
    { chord: 'Gmaj7', mel: { 0: [83, 0.90], 2: [86, 0.88], 4: [90, 0.95] } }, // B5 D6 F#6
    { chord: 'Gm6',   mel: { 0: [88, 0.92], 2: [86, 0.86], 4: [82, 0.88] } }, // E6 D6 Bb5 (nostalgic minor iv)
    { chord: 'D_Fs',  mel: { 0: [81, 0.90], 2: [78, 0.84], 4: [86, 0.92] } }, // A5 F#5 D6
    { chord: 'Em7',   mel: { 0: [83, 0.88], 2: [81, 0.84], 4: [79, 0.85] } }, // B5 A5 G5
    { chord: 'A7sus4',mel: { 0: [78, 0.86], 2: [76, 0.82], 4: [73, 0.80] } }, // F#5 E5 C#5
    { chord: 'Dmaj7', mel: { 0: [74, 0.92], 4: [78, 0.74], 5: [81, 0.76] } }, // D5 .. F#5 A5

    // --- Section B: Gondola Above the Clouds (Bars 17-24) ---
    { chord: 'Gmaj7', mel: { 0: [83, 0.92], 2: [86, 0.88], 4: [83, 0.86] } }, // B5 D6 B5
    { chord: 'A_G',   mel: { 0: [81, 0.90], 2: [85, 0.86], 4: [81, 0.84] } }, // A5 C#6 A5
    { chord: 'Fsm7',  mel: { 0: [81, 0.90], 2: [85, 0.88], 4: [88, 0.92] } }, // A5 C#6 E6
    { chord: 'Bm7',   mel: { 0: [86, 0.92], 2: [83, 0.86], 4: [78, 0.82] } }, // D6 B5 F#5
    { chord: 'Em7',   mel: { 0: [79, 0.88], 2: [83, 0.86], 4: [86, 0.90] } }, // G5 B5 D6
    { chord: 'A7',    mel: { 0: [85, 0.90], 2: [81, 0.84], 4: [79, 0.82] } }, // C#6 A5 G5
    { chord: 'Dmaj7', mel: { 0: [78, 0.90], 2: [81, 0.84], 4: [86, 0.92] } }, // F#5 A5 D6
    { chord: 'D7',    mel: { 0: [84, 0.88], 2: [81, 0.84], 4: [78, 0.82] } }, // C6 A5 F#5

    // --- Section B' -> Cadence into Return (Bars 25-28) ---
    { chord: 'Gmaj7', mel: { 0: [83, 0.92], 2: [86, 0.88], 4: [90, 0.95] } }, // B5 D6 F#6
    { chord: 'Gm6',   mel: { 0: [88, 0.92], 2: [86, 0.86], 4: [82, 0.88] } }, // E6 D6 Bb5
    { chord: 'Fsm7',  mel: { 0: [81, 0.90], 2: [85, 0.86], 4: [81, 0.84] } }, // A5 C#6 A5
    { chord: 'B7',    mel: { 0: [83, 0.90], 2: [81, 0.84], 4: [78, 0.84] } }, // B5 A5 F#5

    // --- Final Return & Music-Box Ritardando Ending (Bars 29-32) ---
    { chord: 'Em7',   mel: { 0: [79, 0.88], 2: [83, 0.86], 4: [81, 0.84] } }, // G5 B5 A5
    { chord: 'A7',    mel: { 0: [76, 0.86], 2: [79, 0.84], 4: [73, 0.82] } }, // E5 G5 C#5
    { chord: 'Dmaj9', mel: { 0: [74, 0.92], 2: [78, 0.84], 4: [81, 0.86] }, rit: 1.08 }, // D5 F#5 A5
    { chord: 'Dmaj7', mel: { 0: [86, 0.95], 2: [81, 0.72], 4: [78, 0.68] }, rit: 1.18, harpEnd: true }, // D6 A5 F#5
  ];

  const steps = [];
  for (let b = 0; b < bars.length; b++) {
    const bar = bars[b];
    const v = CHORDS[bar.chord];
    for (let s = 0; s < STEPS_PER_BAR; s++) {
      const notes = [];
      // Flowing 3/4 music-box waltz accompaniment
      if (bar.harpEnd && s >= 2) {
        if (s === 2) notes.push([v[2], 0.42]);
        if (s === 4) notes.push([v[3], 0.40]);
      } else {
        if (s === 0) notes.push([v[0], 0.56]); // Bass root on beat 1
        if (s === 1) notes.push([v[1], 0.36]); // Rolling 8th pickup
        if (s === 2) notes.push([v[2], 0.44]); // Beat 2 mid chime
        if (s === 3) notes.push([v[3], 0.38]);
        if (s === 4) notes.push([v[2] + 12, 0.42]); // Beat 3 delicate upper bell
        if (s === 5) notes.push([v[1] + 12, 0.30]);
      }

      if (bar.mel[s]) {
        notes.push(bar.mel[s]);
      }

      steps.push({
        notes,
        durMul: bar.rit || 1.0,
      });
    }
  }
  return steps;
}

const SCORE = buildScore();

function schedulerTick() {
  if (!isPlaying || !audioCtx) return;

  // Guard against browser background throttling bursts
  if (nextStepTime < audioCtx.currentTime - 0.12) {
    nextStepTime = audioCtx.currentTime + 0.04;
  }

  while (nextStepTime < audioCtx.currentTime + LOOKAHEAD_SEC) {
    const step = SCORE[currentStep];
    // Subtle mechanical cylinder micro-timing feel (+-4ms)
    const jitter = (Math.random() - 0.5) * 0.008;
    const t = Math.max(audioCtx.currentTime + 0.01, nextStepTime + jitter);

    for (const [midi, vel] of step.notes) {
      triggerMusicBoxNote(audioCtx, midi, t, vel);
    }

    nextStepTime += BASE_STEP_SEC * step.durMul;
    currentStep = (currentStep + 1) % SCORE.length;
  }
}

export function startMusicBox() {
  try {
    const ctx = ensureAudioGraph();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      ctx.resume().then(notifyStateChange).catch(() => {});
    }

    if (isPlaying) {
      notifyStateChange();
      return true;
    }
    isPlaying = true;

    const now = ctx.currentTime;
    musicMasterGain.gain.cancelScheduledValues(now);
    musicMasterGain.gain.setValueAtTime(Math.max(0.0001, musicMasterGain.gain.value), now);
    musicMasterGain.gain.exponentialRampToValueAtTime(0.54, now + 0.85);

    nextStepTime = now + 0.06;
    if (schedulerTimer) clearInterval(schedulerTimer);
    schedulerTimer = setInterval(schedulerTick, SCHEDULER_MS);
    schedulerTick();
    notifyStateChange();
    return true;
  } catch {
    return false;
  }
}

export function stopMusicBox() {
  try {
    isPlaying = false;
    if (schedulerTimer) {
      clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
    if (audioCtx && musicMasterGain) {
      const now = audioCtx.currentTime;
      musicMasterGain.gain.cancelScheduledValues(now);
      musicMasterGain.gain.setValueAtTime(Math.max(0.0001, musicMasterGain.gain.value), now);
      musicMasterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    }
    notifyStateChange();
  } catch {
    // Ignore errors
  }
}

export function toggleMusicBox() {
  if (isPlaying) {
    stopMusicBox();
    return false;
  }
  return startMusicBox();
}

export function isMusicBoxPlaying() {
  return isPlaying && audioCtx && audioCtx.state === 'running';
}

export function getMusicBoxState() {
  if (!isPlaying) return 'paused';
  if (!audioCtx || audioCtx.state !== 'running') return 'waiting';
  return 'playing';
}

export function playTrainWhistle() {
  try {
    const ctx = ensureAudioGraph();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.18, now + 0.06);
    master.gain.setValueAtTime(0.16, now + 0.55);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    master.connect(compressor);

    // Nostalgic narrow-gauge European chime triad (D5 + F#5 + A5)
    const freqs = [587.33, 739.99, 880.0];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * 0.985, now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(f * 0.992, now + 1.1);

      const g = ctx.createGain();
      g.gain.value = 0.28;
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 1.2);
    }

    // Soft filtered steam hiss transient
    const bufLen = Math.floor(ctx.sampleRate * 0.9);
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    filter.Q.value = 1.6;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.08, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(master);
    noise.start(now);
  } catch {
    // Ignore audio errors when browser blocks playback
  }
}
