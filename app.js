'use strict';
/* Standing, writing, flying, notes for friends and clips. Nothing leaves the browser unless you share the link yourself. */
(() => {
  const $ = id => document.getElementById(id), cv = $('beach');
  let mode = 'view', strokes = [], cur = null, shell = null, replay = null, inside = false, muted = false, sayT = 0, idle = 0, note = null, recording = false;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem('tide-' + k); localStorage.setItem('tide-' + k, v); } catch (e) { return null; } };
  function say(t, ms = 4800) { const e = $('say'); e.textContent = t; clearTimeout(sayT); if (t && ms) sayT = setTimeout(() => { e.textContent = ''; }, ms); }

  /* ---------- a drawing small enough to live in a link ---------- */
  function encode(list) {
    const pts = list.flat(); if (!pts.length) return '';
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
    for (let gap = 4; ; gap *= 1.4) {
      const thin = list.map(s => s.filter((p, i) => i === 0 || i === s.length - 1 || Math.hypot(p.x - s[i - 1].x, p.y - s[i - 1].y) >= gap || i % Math.ceil(gap) === 0));
      if (thin.reduce((n, s) => n + s.length, 0) > 1400 && gap < 200) continue;
      const aspect = Math.min(65535, Math.max(1, Math.round(w / h * 1000))), width = Math.min(65535, Math.round(w)), b = [1, aspect >> 8, aspect & 255, width >> 8, width & 255];
      for (const s of thin.slice(0, 250)) { b.push(s.length >> 8, s.length & 255); for (const p of s) b.push(Math.round((p.x - x0) / w * 255), Math.round((p.y - y0) / h * 255)); }
      return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
  }
  function decode(str) {
    try {
      if (!/^[A-Za-z0-9_-]{8,9000}$/.test(str)) return null;
      const b = Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); if (b[0] !== 1) return null;
      const aspect = ((b[1] << 8) | b[2]) / 1000, width = (b[3] << 8) | b[4], list = [];
      for (let i = 5; i + 1 < b.length;) { const n = (b[i] << 8) | b[i + 1]; i += 2; if (!n || n > 1500 || i + n * 2 > b.length) return null; const s = []; for (let j = 0; j < n; j++, i += 2) s.push({ x: b[i] / 255, y: b[i + 1] / 255 }); list.push(s); }
      return aspect > 0 && list.length ? { aspect, width, list } : null;
    } catch (e) { return null; }
  }
  // fit a decoded drawing into the sand of this screen
  function place(n) {
    const { W, H } = Beach.size; let w = Math.min(W * .84, Math.max(120, n.width * 1.1)), h = w / n.aspect; const max = H * .46; if (h > max) { h = max; w = h * n.aspect; }
    return n.list.map(s => s.map(p => ({ x: (W - w) / 2 + p.x * w, y: H * .54 - h / 2 + p.y * h })));
  }

  /* ---------- writing it out again, as if by a finger ---------- */
  function play(list, done) {
    Beach.clear(); let s = 0, i = 0, acc = 0, prev = null;
    const total = list.reduce((n, t) => n + t.reduce((m, p, j) => m + (j ? Math.hypot(p.x - t[j - 1].x, p.y - t[j - 1].y) : 0), 0), 0), speed = Math.max(260, total / 7);
    replay = dt => {
      acc += dt * speed;
      while (s < list.length) {
        const t = list[s]; if (!prev) { prev = t[0]; Beach.carve(prev, prev); i = 1; }
        while (i < t.length) { const d = Math.hypot(t[i].x - prev.x, t[i].y - prev.y); if (d > acc) { const k = acc / d, m = { x: prev.x + (t[i].x - prev.x) * k, y: prev.y + (t[i].y - prev.y) * k }; Beach.carve(prev, m); prev = m; acc = 0; Sound.sand(); return; } Beach.carve(prev, t[i]); acc -= d; prev = t[i]; i++; }
        s++; prev = null;
      }
      replay = null; done();
    };
  }
  const buttons = off => { $('dock').classList.toggle('off', off); $('stand').style.visibility = off ? 'hidden' : ''; };
  function watch() {
    buttons(true); say('Someone wrote this for you…', 0);
    play(place(note), () => { say(''); setTimeout(() => { say('And the tide comes in.'); Beach.send(() => { say('Gone. Now write one back.', 7000); strokes = []; buttons(false); note = null; history.replaceState(null, '', location.pathname); }); }, 2600); });
  }

  /* ---------- touching the sand ---------- */
  const at = e => ({ x: e.clientX, y: e.clientY });
  cv.addEventListener('pointerdown', e => {
    if (!inside || replay || recording || cur || shell) return; cv.setPointerCapture(e.pointerId); idle = 0; const p = at(e);
    shell = Beach.shellAt(p.x, p.y); if (shell) return;
    if (p.y / Beach.size.H < Beach.front(p.x / Beach.size.W)) { say('That’s the sea. Write lower, on the sand.', 2500); return; }
    cur = [p]; strokes.push(cur); buttons(true); Beach.carve(p, p); Sound.sand(); say('');
  });
  cv.addEventListener('pointermove', e => {
    if (shell) return Beach.moveShell(shell, e.clientX, e.clientY);
    if (!cur) return; for (const c of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { const p = at(c), last = cur[cur.length - 1]; if (Math.hypot(p.x - last.x, p.y - last.y) < 2) continue; Beach.carve(last, p); cur.push(p); Sound.sand(); } idle = 0;
  });
  let back = 0;
  cv.addEventListener('pointerdown', () => clearTimeout(back));
  const up = () => { if (cur) { clearTimeout(back); back = setTimeout(() => { if (!replay && !recording && !Beach.waving) buttons(false); }, 700); } cur = null; shell = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  function wash() { if (Beach.waving || replay) return; clearTimeout(back); cur = null; buttons(true); say(strokes.length ? 'There it goes.' : ''); Beach.send(() => { strokes = []; buttons(false); say('Smooth again.'); }); }
  $('wave').onclick = wash;
  $('share').onclick = async () => {
    const code = encode(strokes); if (!code) return say('Write something in the sand first.');
    const url = location.origin + location.pathname + '#m=' + code + '&t=' + Pano.scene.time;
    if (navigator.share) { try { await navigator.share({ title: 'I wrote you something in the sand', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); say('Link copied. Send it to them.'); } catch (e) { prompt('Copy this link', url); }
  };
  // a clip for your story: the writing appears, then the sea takes it
  $('clip').onclick = () => {
    const code = encode(strokes); if (!code) return say('Write something in the sand first.');
    const rec = document.createElement('canvas'); if (!window.MediaRecorder || !rec.captureStream) return say('This browser can’t record. Use your phone’s screen recorder.');
    rec.width = cv.width & ~1; rec.height = cv.height & ~1; const r = rec.getContext('2d'), shells = $('shells');
    const stream = rec.captureStream(30), audio = Sound.stream(); if (audio) audio.getAudioTracks().forEach(tr => stream.addTrack(tr));
    const type = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)); if (!type) return say('This browser can’t record. Use your phone’s screen recorder.');
    const mr = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 7e6 }), chunks = []; mr.ondataavailable = e => chunks.push(e.data);
    const mine = strokes.map(s => s.slice());
    mr.onstop = () => { const ext = type.includes('mp4') ? 'mp4' : 'webm', file = new File(chunks, 'tide.' + ext, { type: type.split(';')[0] }); offer(file); };
    recording = { frame() { r.drawImage(cv, 0, 0); r.drawImage(shells, 0, 0); } };
    buttons(true); say('Recording…', 0); mr.start();
    play(mine, () => setTimeout(() => Beach.send(() => setTimeout(() => { mr.stop(); recording = false; strokes = []; buttons(false); say(''); }, 900)), 1500));
  };
  function offer(file) {
    const b = $('clip'), old = b.onclick; b.textContent = 'Get your clip'; say('Clip ready.');
    b.onclick = async () => {
      b.onclick = old; b.textContent = 'Save clip';
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
  }

  /* ---------- standing, writing in the sand, flying ---------- */
  const BEACH = { morning: 'dawn', afternoon: 'noon', evening: 'sunset', night: 'moon' };
  function setMode(m) {
    mode = m; const write = m === 'write', fly = m === 'fly';
    $('beach').hidden = $('shells').hidden = !write; $('pano').hidden = $('land').hidden = write; $('sky').hidden = !fly;
    $('dock').hidden = !write; $('home').hidden = write; $('score').hidden = !fly; $('stand').hidden = m === 'view'; $('stand').textContent = fly ? 'Land the kite' : 'Stand up';
    $('goWrite').hidden = fly; $('goFly').hidden = fly; $('sceneBtn').hidden = false; panel(false); Pano.fly(fly); say('');
  }
  const busy = () => recording || replay || Beach.waving;
  const write = () => { setMode('write'); say('Write with your finger. A name, a wish, a sorry.', 6000); };
  function fly() { setMode('fly'); Kite.restart(); $('sky').focus(); say('Hold to pull, let go to turn. Cut the other kite. If your line glows red, ease off.', 7000); }
  $('goWrite').onclick = write; $('goFly').onclick = fly; $('tag').onclick = fly;
  $('stand').onclick = () => { if (!busy()) setMode('view'); };

  function apply() {
    const s = Pano.scene; Beach.theme(BEACH[s.time]); store('scene', JSON.stringify(s));
    document.querySelectorAll('#panel [data-key]').forEach(g => { g.hidden = g.classList.contains('late') && s.time !== 'night'; g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(s[g.dataset.key]) === b.dataset.v)); });
  }
  function panel(open) { $('panel').hidden = !open; $('sceneBtn').setAttribute('aria-expanded', open); if (open) say(''); }
  $('sceneBtn').onclick = () => panel($('panel').hidden);
  $('panel').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.parentElement.dataset.key; Pano.scene[k] = k === 'time' ? b.dataset.v : b.dataset.v === 'true'; apply(); };
  function setMute(v) { muted = v; Sound.mute(v); $('mute').textContent = v ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', v); store('mute', v ? '1' : '0'); }
  $('mute').onclick = () => setMute(!muted);

  // swipe to look around; a tap picks the kid or the sand
  const land = $('land'); let drag = null;
  land.addEventListener('pointerdown', e => { if (!inside) return; land.setPointerCapture(e.pointerId); Pano.still(); drag = { x: e.clientX, y: e.clientY, last: e.clientX, moved: 0 }; panel(false); });
  land.addEventListener('pointermove', e => { if (!drag) return; drag.moved += Math.abs(e.clientX - drag.last); Pano.drag(e.clientX - drag.last); drag.last = e.clientX; });
  land.addEventListener('pointerup', e => { if (drag && drag.moved < 10) { Pano.still(); if (Pano.isKid(e.clientX, e.clientY)) fly(); else if (Pano.isSand(e.clientX, e.clientY)) write(); } drag = null; });
  land.addEventListener('pointercancel', () => { drag = null; });
  addEventListener('keydown', e => { if (mode !== 'view' || !inside) return; if (e.key === 'ArrowLeft') Pano.turn(-.35); if (e.key === 'ArrowRight') Pano.turn(.35); if (e.key === 'Escape') panel(false); });

  Kite.onSay(t => say(t, t.startsWith('Yours') ? 0 : 2600));
  $('enter').onclick = () => { Sound.start(); setMute(muted); inside = true; $('welcome').hidden = true; $('ui').hidden = false; if (note) { setMode('write'); watch(); } else { say('Swipe to look around.', 5000); land.focus(); } };

  let last = performance.now(), t = 0;
  function frame(now) {
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; t += dt;
    let surge = 0, power = 0;
    if (mode === 'write') { if (replay) replay(dt); surge = Beach.draw(dt) || 0; if (recording) recording.frame(); }
    else {
      Pano.draw(dt, mode === 'fly'); surge = Math.max(0, Math.sin(t * .72)) * .12;
      if (mode === 'fly') { power = Kite.draw(dt); $('score').textContent = 'Kites cut: ' + Kite.cuts; }
    }
    const tag = mode === 'view' && inside && $('panel').hidden && Pano.kidTag(); $('tag').hidden = !tag; if (tag) { $('tag').style.left = tag.x + 'px'; $('tag').style.top = tag.y + 'px'; }
    Sound.sea(t, surge, power); requestAnimationFrame(frame);
  }
  const q = new URLSearchParams(location.hash.slice(1)); note = q.has('m') ? decode(q.get('m')) : null;
  try { const s = JSON.parse(store('scene')); if (s && ['morning', 'afternoon', 'evening', 'night'].includes(s.time)) Object.assign(Pano.scene, { time: s.time, cloudy: !!s.cloudy, full: s.full !== false, stars: s.stars !== false }); } catch (e) {}
  if (['morning', 'afternoon', 'evening', 'night'].includes(q.get('t'))) Pano.scene.time = q.get('t');
  apply(); muted = store('mute') === '1';
  if (note) { $('lede').innerHTML = 'Someone wrote you something.<br>Read it before the tide does.'; $('enter').textContent = 'Watch'; }
  addEventListener('hashchange', () => location.reload());
  requestAnimationFrame(frame);
})();
