// A small pentatonic music box. Start the audio graph only from a sound button.
const score = (() => {
  const controls = document.querySelectorAll('button.audio');
  const Audio = window.AudioContext || window.webkitAudioContext;
  let context, master, strings, wind, enabled = false;

  function init() {
    context = new Audio();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    // A soft, damped stereo tail links the notes through the silent part of each leap.
    strings = context.createGain();
    strings.connect(master);
    const decay = context.createConvolver();
    const hall = context.createBuffer(2, context.sampleRate * 1.5, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = hall.getChannelData(channel);
      let sample = 0;
      for (let i = 0; i < data.length; i++) {
        sample = .79 * sample + .21 * (Math.random() * 2 - 1);
        data[i] = sample * (1 - i / data.length) ** 3;
      }
    }
    decay.buffer = hall;
    const room = context.createGain();
    room.gain.value = .24;
    strings.connect(decay).connect(room).connect(master);
    wind = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = wind.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  function note(key, delay, volume, length, night) {
    const at = context.currentTime + delay;
    const frequency = 440 * 2 ** ((key - 69) / 12);
    const overtones = night ? [[2.01, .17, .67], [3.99, .11, .5]] : [[2.002, .29, .58], [3.01, .14, .25]];
    for (const [ratio, level, decay] of [[1, 1, 1], ...overtones]) {
      const tone = context.createOscillator();
      const gain = context.createGain();
      tone.frequency.value = frequency * ratio;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(volume * level, at + .009);
      gain.gain.exponentialRampToValueAtTime(.0001, at + length * decay);
      tone.connect(gain).connect(strings);
      tone.start(at);
      tone.stop(at + length * decay + .01);
    }
  }

  function rustle(length, high = 1900) {
    const at = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = wind;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(high * .32, at);
    filter.frequency.exponentialRampToValueAtTime(high, at + length * .42);
    filter.frequency.exponentialRampToValueAtTime(high * .18, at + length);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(.047, at + length * .38);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + length);
    source.connect(filter).connect(envelope).connect(master);
    source.start(at);
    source.stop(at + length);
  }

  function play(keys, spacing = .085, breeze = 0) {
    if (!enabled || document.hidden) return;
    const night = document.documentElement.hasAttribute('data-night');
    if (breeze) rustle(breeze, breeze < .3 ? 2350 : 1280);
    keys.forEach((key, i) => note(key, i * spacing, .125 / (1 + .26 * i), night || key < 64 ? 2.25 : 1.64, night));
    if (keys.length >= 3) note(keys[0] - 12, 0, .065, 2.8, night);
  }

  async function toggle() {
    if (!context) init();
    await context.resume();
    enabled = !enabled;
    master.gain.setTargetAtTime(enabled ? .7 : 0, context.currentTime, .015);
    for (const control of controls) control.setAttribute('aria-pressed', String(enabled));
    if (enabled) play([74, 81]);
  }

  if (Audio) {
    for (const control of controls) {
      control.hidden = false;
      control.addEventListener('click', () => toggle().catch(() => {
        // A browser policy may deny audio even after a gesture.
        for (const item of controls) item.disabled = true;
      }));
    }
  }
  return {play};
})();
