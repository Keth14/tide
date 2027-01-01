'use strict';
/* Surf, sand, wind and string, all made in the browser. */
const Sound = (() => {
  let ac = null, out = null, noise = null, surf, surfF, wind, windF, muted = false, sink = null, nextSand = 0;
  function loop(type, freq, vol) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(out); s.start(0, Math.random() * 3); return [g, f]; }
  function start() {
    if (ac) return ac.resume();
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A({ latencyHint: 'interactive' }); out = ac.createGain(); out.gain.value = muted ? 0 : 1; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = noise.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = last * 2.8 + w * .12; }
    [surf, surfF] = loop('lowpass', 500, .25); [wind, windF] = loop('bandpass', 500, 0); windF.Q.value = .8;
  }
  function burst(len, freq, vol, type = 'bandpass') { if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.frequency.value = freq; g.gain.value = 0; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 3, len + .02); }
  function tone(f, at, len, vol) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.value = 0; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); }
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
  return {
    start,
    // called every frame
    sea(t, surge, kite) { if (!ac) return; const now = ac.currentTime, calm = .2 + .12 * Math.sin(t * .75); surf.gain.setTargetAtTime(kite ? calm * .5 : calm + surge * 1.1, now, .25); surfF.frequency.setTargetAtTime(420 + surge * 2600, now, .35); wind.gain.setTargetAtTime(kite ? .22 + .08 * Math.sin(t * 1.3) : 0, now, .4); windF.frequency.setTargetAtTime(kite ? 420 + kite * 500 : 500, now, .15); },
    sand() { if (!ac || ac.currentTime < nextSand) return; nextSand = ac.currentTime + .045; burst(.07, 2200 + Math.random() * 2200, .22); },
    flutter() { burst(.05, 900 + Math.random() * 600, .12); },
    scrape() { burst(.09, 5200, .3, 'highpass'); },
    snap() { burst(.12, 3000, 1); tone(880, .02, .25, .2); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .15 + i * .1, .5, .16)); },
    // an extra output, so a saved clip has sound
    stream() { if (!ac || !ac.createMediaStreamDestination) return null; if (!sink) { sink = ac.createMediaStreamDestination(); out.connect(sink); } return sink.stream; },
    mute(v) { muted = v; if (out) out.gain.value = v ? 0 : 1; }
  };
})();
