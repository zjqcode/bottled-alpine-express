// Procedural Web Audio API miniature alpine steam whistle (zero external audio files)
let audioCtx = null;

export function playTrainWhistle() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const master = audioCtx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.18, now + 0.06);
    master.gain.setValueAtTime(0.16, now + 0.55);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    master.connect(audioCtx.destination);

    // Nostalgic narrow-gauge European chime triad (D5 + F#5 + A5)
    const freqs = [587.33, 739.99, 880.0];
    for (const f of freqs) {
      const osc = audioCtx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * 0.985, now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(f * 0.992, now + 1.1);

      const g = audioCtx.createGain();
      g.gain.value = 0.28;
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 1.2);
    }

    // Soft filtered steam hiss transient
    const bufLen = Math.floor(audioCtx.sampleRate * 0.9);
    const noiseBuf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    filter.Q.value = 1.6;
    const nGain = audioCtx.createGain();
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
