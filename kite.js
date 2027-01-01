'use strict';
/* Patang over the sea. Pull and it darts where its nose points; let go and it drifts and turns. Cross a line and fight. */
const Kite = (() => {
  const cv = document.getElementById('sky'), x = cv.getContext('2d');
  let W = 0, H = 0, t = 0, held = 0, pulling = false, steer = 0, me, rivals, loose = [], cuts = 0, best = 0, theme = 'sunset', onSay = () => {}, sparks = [], flut = 0;
  const SKY = { sunset: ['#243b78', '#b05f86', '#ff9e5e', '#ffd9a0', '#1d5568', '#0e2f42', '#2a1a22', '#c98a5c'], dawn: ['#6c93d6', '#b9b6e0', '#ffc2b0', '#ffe8cc', '#3f8a96', '#1e4f66', '#3b3038', '#dcb48a'], moon: ['#050a1f', '#0f1c44', '#263a6b', '#48598a', '#12304a', '#060f20', '#05070f', '#3d4258'] };
  const R = (a, b) => a + Math.random() * (b - a);
  const COLORS = [['#e8243c', '#ffd23f'], ['#1f9e89', '#f4f1e8'], ['#7b3fe4', '#ff8a3d'], ['#1463d9', '#ff4f8b'], ['#111418', '#35d07f'], ['#ff7a00', '#15326b']];
  const size = () => Math.max(26, Math.min(W, H) * .095);
  function spawnMe() { me = { x: W * .5, y: H * .42, a: 0, spin: 0, vx: 0, vy: 0, hp: 1, colors: COLORS[0], trail: [], dead: false }; }
  function spawnRival(i) { const left = i % 2 === 0; return { x: left ? -60 : W + 60, y: H * R(.16, .4), tx: W * R(.15, .85), ty: H * R(.16, .45), base: left ? W * R(-.2, .25) : W * R(.75, 1.2), a: 0, hp: 1, next: R(2, 4), colors: COLORS[1 + ((cuts + i) % (COLORS.length - 1))], trail: [], born: 0 }; }
  function reset() { spawnMe(); rivals = [spawnRival(1)]; loose = []; }
  function fit() { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h || (w === W && h === H)) return; W = w; H = h; const d = Math.min(devicePixelRatio || 1, 2); cv.width = w * d; cv.height = h * d; x.setTransform(d, 0, 0, d, 0, 0); reset(); }

  /* the line sags from the hand to the kite's bridle */
  const hand = () => ({ x: W * .5, y: H + 30 });
  function line(from, k, n = 14) { const end = { x: k.x - Math.sin(k.a) * size() * .1, y: k.y + Math.cos(k.a) * size() * .1 }, sag = (pulling && k === me ? 12 : 70), c = { x: (from.x + end.x) / 2 + 34, y: (from.y + end.y) / 2 + sag }, pts = []; for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u; pts.push({ x: v * v * from.x + 2 * v * u * c.x + u * u * end.x, y: v * v * from.y + 2 * v * u * c.y + u * u * end.y }); } return pts; }
  function cross(p, q) { for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) { const a = p[i - 1], b = p[i], c = q[j - 1], d = q[j], den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x); if (Math.abs(den) < 1e-6) continue; const u = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den, w = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den; if (u >= 0 && u <= 1 && w >= 0 && w <= 1) { const pt = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; if (pt.y < H * .86) return pt; } } return null; }

  function update(dt) {
    t += dt; held = pulling ? held + dt : Math.max(0, held - dt * 5); const strained = held > 2.2; const S = size(), gust = Math.sin(t * .6) * .6 + Math.sin(t * 1.7) * .4;
    if (!me.dead) {
      if (pulling) { me.spin *= Math.exp(-dt * 9); me.a += me.spin * dt + steer * dt * .9; const v = H * .42; me.vx += (Math.sin(me.a) * v - me.vx) * Math.min(1, dt * 5); me.vy += (-Math.cos(me.a) * v - me.vy) * Math.min(1, dt * 5); flut -= dt; if (flut < 0) { Sound.flutter(); flut = .09; } }
      else { me.spin += ((gust * 1.6 + 2.1 * Math.sin(t * .35 + 1)) - me.spin) * Math.min(1, dt * 1.5); me.a += me.spin * dt + steer * dt * 2.4; me.vx += (gust * W * .07 - me.vx) * Math.min(1, dt * 2); me.vy += (H * .055 - me.vy) * Math.min(1, dt * 2); }
      me.x += me.vx * dt; me.y += me.vy * dt;
      if (me.x < S) { me.x = S; me.vx = Math.abs(me.vx) * .3; } if (me.x > W - S) { me.x = W - S; me.vx = -Math.abs(me.vx) * .3; }
      if (me.y < H * .13) { me.y = H * .13; me.vy = 0; } if (me.y > H * .68) { me.y = H * .68; me.vy = -H * .05; }
    }
    if (cuts >= 2 && rivals.length < 2 && !loose.length) rivals.push(spawnRival(0));
    for (const r of rivals) {
      r.born += dt; r.next -= dt; if (r.next < 0) { r.next = R(1.4, 3.4); r.tx = Math.random() < Math.min(.6, .25 + cuts * .06) && !me.dead ? me.x + R(-60, 60) : W * R(.1, .9); r.ty = H * R(.15, .5); }
      const speed = .5 + Math.min(.8, cuts * .09), ox = r.x, oy = r.y; r.x += (r.tx - r.x) * Math.min(1, dt * speed); r.y += (r.ty - r.y) * Math.min(1, dt * speed) + Math.sin(t * 2 + r.base) * dt * 14;
      const want = Math.atan2(r.x - ox, -(r.y - oy) + .4) * .5; r.a += (want + Math.sin(t * 1.4 + r.base) * .25 - r.a) * Math.min(1, dt * 3);
    }
    // pecha: crossed lines wear each other down
    let fighting = false;
    if (!me.dead) { const mine = line(hand(), me);
      for (let i = rivals.length - 1; i >= 0; i--) { const r = rivals[i]; const hit = r.born > 2 && cross(mine, line({ x: r.base, y: H + 30 }, r)); r.cross = hit;
        if (!hit) { r.hp = Math.min(1, r.hp + dt * .1); continue; }
        fighting = true; const moving = Math.hypot(me.vx, me.vy) / (H * .42);
        r.hp -= dt * (pulling && !strained ? .5 + .5 * moving : .16); me.hp -= dt * (strained ? .36 : pulling ? .08 : .15) * (1 + Math.min(1, cuts * .12)) * (1.2 - .35 * moving);
        if (Math.random() < dt * 22) { Sound.scrape(); sparks.push({ x: hit.x, y: hit.y, vx: R(-70, 70), vy: R(-80, 30), l: .35 }); }
        if (r.hp <= 0) { rivals.splice(i, 1); loose.push(Object.assign(r, { fall: 0 })); cuts++; best = Math.max(best, cuts); me.hp = Math.min(1, me.hp + .5); Sound.snap(); Sound.win(); onSay('Kai po che!'); setTimeout(() => { if (rivals.length < 1) rivals.push(spawnRival(cuts)); }, 1800); }
        else if (me.hp <= 0) { me.dead = true; me.fall = 0; loose.push(me); Sound.snap(); onSay('Yours got cut. Tap to send up another.'); break; }
      }
      if (!fighting) me.hp = Math.min(1, me.hp + dt * .12);
    }
    for (let i = loose.length - 1; i >= 0; i--) { const k = loose[i]; k.fall += dt; k.x += (Math.sin(k.fall * 2.4) * 60 + 45) * dt; k.y += (18 + k.fall * 16) * dt; k.a += Math.sin(k.fall * 3) * dt * 2.5; if (k.fall > 7) loose.splice(i, 1); }
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; if (p.l < 0) sparks.splice(i, 1); }
    return pulling && !me.dead ? 1 : .25;
  }

  function patang(k, S) {
    // tail
    k.trail.unshift({ x: k.x - Math.sin(k.a) * S * .95, y: k.y + Math.cos(k.a) * S * .95 });
    for (let i = 1; i < k.trail.length; i++) { const p = k.trail[i]; p.y += 1.5; p.x += .9 + Math.sin(t * 9 + i * .7) * .9; } if (k.trail.length > 22) k.trail.pop();
    x.lineCap = 'round';
    for (let i = 1; i < k.trail.length; i++) { x.strokeStyle = i % 4 < 2 ? k.colors[0] : k.colors[1]; x.globalAlpha = 1 - i / 26; x.lineWidth = S * .12 * (1 - i / 30); x.beginPath(); x.moveTo(k.trail[i - 1].x, k.trail[i - 1].y); x.lineTo(k.trail[i].x, k.trail[i].y); x.stroke(); } x.globalAlpha = 1;
    x.save(); x.translate(k.x, k.y); x.rotate(k.a);
    const flex = 1 + Math.sin(t * 13 + k.x) * .012; x.scale(flex, 1 / flex);
    const diamond = () => { x.beginPath(); x.moveTo(0, -S); x.quadraticCurveTo(S * .5, -S * .52, S * .98, -S * .04); x.quadraticCurveTo(S * .45, S * .42, 0, S); x.quadraticCurveTo(-S * .45, S * .42, -S * .98, -S * .04); x.quadraticCurveTo(-S * .5, -S * .52, 0, -S); x.closePath(); };
    x.shadowColor = '#0005'; x.shadowBlur = 12; x.shadowOffsetY = 6; diamond(); x.fillStyle = k.colors[0]; x.fill(); x.shadowColor = 'transparent';
    x.save(); diamond(); x.clip(); x.fillStyle = k.colors[1]; x.beginPath(); x.moveTo(-S, -S * .04); x.quadraticCurveTo(0, S * .3, S, -S * .04); x.lineTo(S, S); x.lineTo(-S, S); x.fill(); x.beginPath(); x.arc(0, -S * .36, S * .19, 0, 7); x.fill();
    const g = x.createLinearGradient(-S, -S, S, S); g.addColorStop(0, '#ffffff55'); g.addColorStop(.5, '#ffffff00'); g.addColorStop(1, '#00000044'); x.fillStyle = g; x.fillRect(-S, -S, S * 2, S * 2); x.restore();
    x.strokeStyle = '#4a2a10aa'; x.lineWidth = Math.max(1, S * .035); x.beginPath(); x.moveTo(0, -S); x.lineTo(0, S); x.stroke(); x.beginPath(); x.moveTo(-S * .98, -S * .04); x.bezierCurveTo(-S * .6, -S * .68, S * .6, -S * .68, S * .98, -S * .04); x.stroke();
    x.fillStyle = k.colors[1]; x.beginPath(); x.moveTo(0, S * .72); x.lineTo(S * .3, S * 1.16); x.lineTo(-S * .3, S * 1.16); x.closePath(); x.fill();
    x.restore();
  }
  function scene() {
    const c = SKY[theme], hz = H * .74;
    let g = x.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, c[0]); g.addColorStop(.52, c[1]); g.addColorStop(.86, c[2]); g.addColorStop(1, c[3]); x.fillStyle = g; x.fillRect(0, 0, W, hz);
    if (theme === 'moon') { x.fillStyle = '#fff'; for (let i = 0; i < 110; i++) { x.globalAlpha = .25 + .6 * ((i * 37 % 100) / 100) * (.7 + .3 * Math.sin(t * 2 + i)); x.fillRect((i * 97.3) % W, (i * 53.7) % (hz * .8), 1.4, 1.4); } x.globalAlpha = 1; }
    const sx = W * .74, sy = theme === 'moon' ? H * .2 : hz - H * .045, sr = Math.min(W, H) * (theme === 'moon' ? .055 : .085);
    g = x.createRadialGradient(sx, sy, sr * .5, sx, sy, sr * 5); g.addColorStop(0, theme === 'moon' ? '#dfe8ff55' : '#fff0c088'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, W, hz);
    x.fillStyle = theme === 'moon' ? '#eef2ff' : '#fff1cc'; x.beginPath(); x.arc(sx, sy, sr, 0, 7); x.fill();
    for (let i = 0; i < 5; i++) { const cx = ((i * 331 + t * (5 + i)) % (W + 300)) - 150, cy = H * (.16 + i * .105), w = 70 + i * 22; for (let j = 0; j < 6; j++) { const px = cx + (j - 2.5) * w * .32, py = cy + Math.sin(j * 2.1 + i) * 6, r = w * (.34 - Math.abs(j - 2.5) * .05); const cg = x.createRadialGradient(px, py, 0, px, py, r); cg.addColorStop(0, theme === 'moon' ? '#8ea0d01c' : '#ffd9c92e'); cg.addColorStop(1, '#ffffff00'); x.save(); x.translate(px, py); x.scale(1, .42); x.translate(-px, -py); x.fillStyle = cg; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.restore(); } }
    g = x.createLinearGradient(0, hz, 0, H); g.addColorStop(0, c[4]); g.addColorStop(1, c[5]); x.fillStyle = g; x.fillRect(0, hz, W, H - hz);
    for (let i = 0; i < 90; i++) { const d = (i % 30) / 30, y = hz + 3 + d * d * H * .16, spread = 10 + d * W * .22, px = sx + Math.sin(i * 12.9) * spread + Math.sin(t * 1.4 + i) * 4; x.globalAlpha = .18 + .35 * Math.max(0, Math.sin(t * 2.4 + i * 1.7)); x.fillStyle = theme === 'moon' ? '#cfdcff' : '#ffe6b0'; x.fillRect(px, y, 5 + d * 18, 1.5); } x.globalAlpha = 1;
    // sand, foam and palms
    const shore = i => H * .9 + Math.sin(i * .021 + t * .8) * 5 + Math.sin(i * .053 - t) * 2.5;
    x.fillStyle = c[7]; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W + 8; i += 8) x.lineTo(i, shore(i)); x.lineTo(W, H); x.fill();
    x.strokeStyle = '#ffffffcc'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= W + 8; i += 8) x[i ? 'lineTo' : 'moveTo'](i, shore(i) - 1); x.stroke();
    for (const [px, h, lean] of [[W * .06, H * .25, 1], [W * .96, H * .18, -1]]) { const tx = px + lean * h * .25, ty = H - h; x.strokeStyle = c[6]; x.lineCap = 'round'; x.lineWidth = Math.max(6, h * .055); x.beginPath(); x.moveTo(px, H + 10); x.quadraticCurveTo(px, H - h * .6, tx, ty); x.stroke(); x.fillStyle = c[6]; for (let i = 0; i < 7; i++) { const a = -3.3 + i * .6 + Math.sin(t * .9 + i) * .05, L = h * .42, ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * .62 + L * .3, mx = tx + Math.cos(a) * L * .55, my = ty + Math.sin(a) * L * .62 - L * .08; x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(mx, my - 9, ex, ey); x.quadraticCurveTo(mx, my + 12, tx, ty); x.fill(); } }
  }
  function draw(dt) {
    fit(); if (!W) return 0; const power = update(dt), S = size(); scene();
    const string = (pts, col) => { x.strokeStyle = col; x.lineWidth = 1.2; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p.x, p.y)); x.stroke(); };
    for (const r of rivals) string(line({ x: r.base, y: H + 30 }, r), '#ffffff77');
    if (!me.dead) string(line(hand(), me), !pulling ? '#fff9' : held > 2.2 ? (Math.sin(t * 30) > 0 ? '#ff5a4d' : '#ffb0a0') : '#ffe9a8');
    for (const r of rivals) patang(r, S * .82);
    for (const k of loose) patang(k, k === me ? S : S * .82);
    if (!me.dead) patang(me, S);
    for (const p of sparks) { x.fillStyle = '#fff3b0'; x.globalAlpha = p.l * 2.8; x.fillRect(p.x, p.y, 2.5, 2.5); } x.globalAlpha = 1;
    // line strength while fighting
    for (const r of rivals) if (r.cross && !me.dead) { const bar = (px, py, v, col) => { x.fillStyle = '#0009'; x.fillRect(px - 24, py, 48, 6); x.fillStyle = col; x.fillRect(px - 23, py + 1, 46 * Math.max(0, v), 4); }; bar(me.x, me.y - S * 1.35, me.hp, '#7dff9a'); bar(r.x, r.y - S * 1.2, r.hp, '#ff6b6b'); }
    return power;
  }

  let px0 = null;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); if (me && me.dead) { spawnMe(); cuts = 0; rivals = [spawnRival(Math.random() * 2 | 0)]; onSay(''); return; } pulling = true; px0 = e.clientX; });
  cv.addEventListener('pointermove', e => { if (px0 !== null) steer = Math.max(-1, Math.min(1, (e.clientX - px0) / 60)) * 1.6; });
  const let_ = () => { pulling = false; px0 = null; steer = 0; };
  cv.addEventListener('pointerup', let_); cv.addEventListener('pointercancel', let_);
  const keys = (e, on) => { if (cv.hidden) return; if (e.code === 'Space' || e.key === 'ArrowUp') { if (on && me.dead) { spawnMe(); cuts = 0; rivals = [spawnRival(1)]; onSay(''); } pulling = on; e.preventDefault(); } if (e.key === 'ArrowLeft') steer = on ? -1.4 : 0; if (e.key === 'ArrowRight') steer = on ? 1.4 : 0; };
  addEventListener('keydown', e => keys(e, true)); addEventListener('keyup', e => keys(e, false));
  return { draw, theme(n) { theme = n; }, onSay(f) { onSay = f; }, get cuts() { return cuts; }, get state() { return { me, rivals }; } };
})();
