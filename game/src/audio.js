"use strict";
/* Double Lantern — every sound is synthesized with WebAudio; no audio files.
   A tiny master gain keeps the whole game one mute-switch away from silence,
   and the context is only created after the first user gesture so browsers
   never complain about autoplay. */
window.LanternAudio = (() => {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  /* One enveloped oscillator note. `slideTo` bends the pitch (for buzzes
     and whooshes); `type` picks the waveform colour. */
  function tone(freq, { at = 0, dur = 0.16, type = "sine", vol = 0.5, slideTo = null } = {}) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /* Short filtered noise burst — sparkle dust and the miss thud. */
  function noise({ at = 0, dur = 0.12, vol = 0.25, freq = 3200 } = {}) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + at;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(master);
    src.start(t0);
  }

  const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  return {
    unlock() { ensure(); },
    setMuted(value) {
      muted = !!value;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() { return muted; },

    /* A find rings two pentatonic notes; longer streaks climb the scale. */
    found(streak = 0) {
      const step = Math.min(streak, PENTA.length - 2);
      tone(PENTA[step], { dur: 0.18, type: "triangle", vol: 0.55 });
      tone(PENTA[step + 1], { at: 0.07, dur: 0.26, type: "triangle", vol: 0.5 });
      noise({ dur: 0.16, vol: 0.10, freq: 5200 });
    },
    miss() {
      tone(196, { dur: 0.22, type: "sawtooth", vol: 0.20, slideTo: 130 });
      noise({ dur: 0.10, vol: 0.16, freq: 420 });
    },
    hint() {
      tone(1318.51, { dur: 0.14, type: "sine", vol: 0.35 });
      tone(1567.98, { at: 0.10, dur: 0.20, type: "sine", vol: 0.32 });
      tone(2093.0, { at: 0.20, dur: 0.30, type: "sine", vol: 0.26 });
    },
    tick() { tone(1567.98, { dur: 0.05, type: "square", vol: 0.10 }); },
    click() { tone(880, { dur: 0.06, type: "triangle", vol: 0.22 }); },
    sceneClear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        tone(f, { at: i * 0.11, dur: 0.34, type: "triangle", vol: 0.5 }));
      noise({ at: 0.1, dur: 0.5, vol: 0.07, freq: 6000 });
    },
    campaignClear() {
      [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1318.51].forEach((f, i) =>
        tone(f, { at: i * 0.13, dur: 0.45, type: "triangle", vol: 0.5 }));
      tone(1567.98, { at: 0.95, dur: 0.8, type: "sine", vol: 0.4 });
      noise({ at: 0.2, dur: 0.9, vol: 0.08, freq: 6500 });
    },
    timeUp() {
      tone(392, { dur: 0.3, type: "triangle", vol: 0.45, slideTo: 370 });
      tone(311.13, { at: 0.28, dur: 0.55, type: "triangle", vol: 0.45, slideTo: 261.63 });
    },
  };
})();
