// One sound switch for the recorded opening and the site's interactive notes.
const score = (() => {
  const controls = document.querySelectorAll('button.audio');
  const Audio = window.AudioContext || window.webkitAudioContext;
  const effectsVolume = .7;
  let context, master, strings, wind, enabled = true;
  try {
    enabled = localStorage.getItem('lsj-sound') !== 'false';
  } catch { /* Sound still works when storage is disabled. */ }
  const track = document.createElement('audio');
  let introStart = null, blocked = false, loading = false, needsGesture = false;

  function stopIntro(cause) {
    // Only a full play leaves the last harp chord ringing over the homepage.
    if (cause === 'complete' && !track.paused) return;
    introStart = null;
    needsGesture = false;
    track.pause();
  }

  function unavailable(error) {
    blocked = true;
    console.warn('Opening music unavailable, using live notes.', error);
  }

  async function prepareIntro() {
    stopIntro();
    blocked = false;
    if (loading || (track.src && !track.error)) return;
    track.preload = 'auto';
    const src = 'assets/floating-steps.mp3';
    if (location.protocol === 'file:') {
      track.src = src;
      return;
    }
    // Keep this short clip seekable even on hosts without HTTP range support.
    loading = true;
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error(`Opening music HTTP ${response.status}`);
      const file = await response.blob();
      if (track.src) URL.revokeObjectURL(track.src);
      track.src = URL.createObjectURL(file);
    } catch (error) {
      unavailable(error);
    } finally {
      loading = false;
    }
    syncIntro();
  }

  // Muting pauses just the sound. Always rejoin the same frame on unmute.
  function syncIntro() {
    if (!enabled || document.hidden || introStart === null) return track.pause();
    const start = introStart;
    const offset = (performance.now() - start) / 1000;
    if (offset >= track.duration) return stopIntro();
    if (blocked || track.error || loading) return;
    if (Math.abs(track.currentTime - offset) > .02) track.currentTime = offset;
    needsGesture = false;
    track.play().catch(error => {
      if (error.name === 'AbortError' || start !== introStart) return;
      // An automatic wake can precede permission to play audio. Keep the
      // animation running and join its current beat on the next gesture.
      if (error.name === 'NotAllowedError') {
        needsGesture = true;
        return;
      }
      unavailable(error);
    });
  }

  function resumeIntro(event) {
    if (!needsGesture || !enabled) return;
    // Skip and mute inputs already have their own playback decisions.
    if (event.type === 'keydown' && ['Escape', 'Enter', ' '].includes(event.key)) return;
    if (event.type === 'click' && event.target.closest?.('.audio, .skip-intro')) return;
    syncIntro();
  }
  document.addEventListener('click', resumeIntro);
  document.addEventListener('keydown', resumeIntro);

  function startIntro(start) {
    introStart = start;
    syncIntro();
  }

  // A device can report 'playing' before its output clock starts. Only
  // correct real stalls, leaving ordinary decoder latency and jitter alone.
  track.addEventListener('timeupdate', () => {
    if (introStart === null || track.paused || track.seeking) return;
    const offset = (performance.now() - introStart) / 1000;
    if (Math.abs(track.currentTime - offset) < .15) return;
    if (offset >= track.duration) return stopIntro();
    if (track.seekable.length && track.seekable.end(0) >= offset) track.currentTime = offset;
  });
  track.addEventListener('ended', stopIntro);
  document.addEventListener('visibilitychange', syncIntro);
  window.addEventListener('pagehide', stopIntro);

  function init() {
    context = new Audio();
    master = context.createGain();
    master.gain.value = effectsVolume;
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

  // The recording plays on its own. Opening an output device for live
  // effects can block the first frame, so wait until a note is needed.
  function prepareEffects() {
    if (!enabled || document.hidden || !Audio) return false;
    try {
      if (!context) init();
      if (context.state === 'suspended') {
        context.resume().catch(error => console.warn('Sound effects suspended.', error));
      }
      return true;
    } catch (error) {
      context = master = null;
      console.warn('Sound effects unavailable.', error);
      return false;
    }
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
    if (!prepareEffects()) return;
    const night = document.documentElement.hasAttribute('data-night');
    if (breeze) rustle(breeze, breeze < .3 ? 2350 : 1280);
    keys.forEach((key, i) => note(key, i * spacing, .125 / (1 + .26 * i), night || key < 64 ? 2.25 : 1.64, night));
    if (keys.length >= 3) note(keys[0] - 12, 0, .065, 2.8, night);
  }

  // The intervals tighten as we approach the reflection, then open out
  // over the coast. Let the wind crest as the shore opens behind the cat.
  function gust() {
    if (!prepareEffects()) return;
    const night = document.documentElement.hasAttribute('data-night');
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = wind;
    source.loop = true;
    const pan = context.createStereoPanner();
    pan.pan.setValueAtTime(-.62, now);
    pan.pan.linearRampToValueAtTime(.67, now + .83);
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = .68;
    band.frequency.setValueAtTime(330, now);
    band.frequency.exponentialRampToValueAtTime(night ? 1380 : 1930, now + .38);
    band.frequency.exponentialRampToValueAtTime(280, now + 1.08);
    const air = context.createGain();
    air.gain.setValueAtTime(0, now);
    air.gain.linearRampToValueAtTime(.061, now + .36);
    air.gain.exponentialRampToValueAtTime(.0001, now + 1.16);
    source.connect(band).connect(air).connect(pan).connect(master);
    source.start(now);
    source.stop(now + 1.17);
    for (const [key, delay] of [[69, 0], [74, .103], [76, .19], [81, .255], [86, .31], [88, .355], [93, .46]]) {
      note(key, delay, .062 - .076 * delay, 1.34 + delay, night);
    }
  }

  function toggle() {
    enabled = !enabled;
    try {
      localStorage.setItem('lsj-sound', String(enabled));
    } catch { /* Keep the current choice for this visit. */ }
    if (master) master.gain.setTargetAtTime(enabled ? effectsVolume : 0, context.currentTime, .015);
    for (const control of controls) control.setAttribute('aria-pressed', String(enabled));
    syncIntro();
    if (enabled && introStart === null && !document.documentElement.hasAttribute('data-opening')) {
      play([74, 81]);
    }
  }

  for (const control of controls) {
    control.setAttribute('aria-pressed', String(enabled));
    control.hidden = false;
    control.addEventListener('click', toggle);
  }
  return {
    play, gust, prepareIntro, startIntro, stopIntro,
    get hasIntro() { return introStart !== null && !track.error && !blocked; }
  };
})();
