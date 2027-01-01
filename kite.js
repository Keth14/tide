'use strict';
/* Patang over the sea. Drag and it follows; let go and it hangs in the wind. Saw across another line to cut it. */
const Kite = (() => {
  const cv = document.getElementById('sky'), x = cv.getContext('2d');
  let W = 0, H = 0, t = 0, goal = null, grip = null, keyX = 0, keyY = 0, me, rivals, loose = [], cuts = 0, best = 0, onSay = () => {}, sparks = [], flut = 0;
  const R = (a, b) => a + Math.random() * (b - a);
  const COLORS = [['#e8243c', '#ffd23f'], ['#1f9e89', '#f4f1e8'], ['#7b3fe4', '#ff8a3d'], ['#1463d9', '#ff4f8b'], ['#111418', '#35d07f'], ['#ff7a00', '#15326b']];
  const size = () => Math.max(26, Math.min(W, H) * .095);
  function spawnMe() { me = { x: W * .5, y: H * .42, a: 0, spin: 0, vx: 0, vy: 0, hp: 1, colors: COLORS[0], trail: [], dead: false }; }
  function spawnRival(i) { const left = i % 2 === 0; return { x: left ? -60 : W + 60, y: H * R(.16, .4), tx: W * R(.15, .85), ty: H * R(.16, .45), base: left ? W * R(-.2, .25) : W * R(.75, 1.2), a: 0, hp: 1, next: R(2, 4), colors: COLORS[1 + ((cuts + i) % (COLORS.length - 1))], trail: [], born: 0 }; }
  function reset() { spawnMe(); rivals = [spawnRival(1)]; loose = []; }
  function fit() { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h || (w === W && h === H)) return; W = w; H = h; const d = Math.min(devicePixelRatio || 1, 2); cv.width = w * d; cv.height = h * d; x.setTransform(d, 0, 0, d, 0, 0); reset(); }

  /* the line sags from the hand to the kite's bridle */
  const hand = () => ({ x: W * .5, y: H + 30 });
  function line(from, k, n = 14) { const end = { x: k.x - Math.sin(k.a) * size() * .1, y: k.y + Math.cos(k.a) * size() * .1 }, sag = (goal && k === me ? 22 : 70), c = { x: (from.x + end.x) / 2 + 34, y: (from.y + end.y) / 2 + sag }, pts = []; for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u; pts.push({ x: v * v * from.x + 2 * v * u * c.x + u * u * end.x, y: v * v * from.y + 2 * v * u * c.y + u * u * end.y }); } return pts; }
  function cross(p, q) { for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) { const a = p[i - 1], b = p[i], c = q[j - 1], d = q[j], den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x); if (Math.abs(den) < 1e-6) continue; const u = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den, w = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den; if (u >= 0 && u <= 1 && w >= 0 && w <= 1) { const pt = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; if (pt.y < H * .86) return pt; } } return null; }

  function update(dt) {
    t += dt; const S = size();
    if (!me.dead) {
      // the kite chases the spot you're dragging to, with the weight of a real one
      let wx = Math.sin(t * .7) * 16, wy = Math.sin(t * 1.1) * 9;
      if (keyX || keyY) { wx = keyX * H * .34; wy = keyY * H * .34; }
      else if (goal) { wx = (goal.x - me.x) * 4.5; wy = (goal.y - me.y) * 4.5; const sp = Math.hypot(wx, wy), top = H * .75; if (sp > top) { wx *= top / sp; wy *= top / sp; } }
      const k = Math.min(1, dt * 7); me.vx += (wx - me.vx) * k; me.vy += (wy - me.vy) * k; me.x += me.vx * dt; me.y += me.vy * dt;
      const lean = Math.max(-1, Math.min(1, me.vx / (H * .4))) * .85 + Math.sin(t * 2.2) * .05; me.a += (lean - me.a) * Math.min(1, dt * 9);
      if (me.x < S) { me.x = S; me.vx = 0; } if (me.x > W - S) { me.x = W - S; me.vx = 0; }
      if (me.y < H * .13) { me.y = H * .13; me.vy = 0; } if (me.y > H * .68) { me.y = H * .68; me.vy = 0; }
      flut -= dt; if (flut < 0 && Math.hypot(me.vx, me.vy) > H * .18) { Sound.flutter(); flut = .1; }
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
        fighting = true; const moving = Math.min(1, Math.hypot(me.vx, me.vy) / (H * .28));
        r.hp -= dt * (.14 + .8 * moving); me.hp -= dt * (.2 - .14 * moving) * (1 + Math.min(1, cuts * .12));
        if (Math.random() < dt * 22) { Sound.scrape(); sparks.push({ x: hit.x, y: hit.y, vx: R(-70, 70), vy: R(-80, 30), l: .35 }); }
        if (r.hp <= 0) { rivals.splice(i, 1); loose.push(Object.assign(r, { fall: 0 })); cuts++; best = Math.max(best, cuts); me.hp = Math.min(1, me.hp + .5); Sound.snap(); Sound.win(); onSay('Kai po che!'); setTimeout(() => { if (rivals.length < 1) rivals.push(spawnRival(cuts)); }, 1800); }
        else if (me.hp <= 0) { me.dead = true; me.fall = 0; loose.push(me); Sound.snap(); onSay('Yours got cut. Tap to send up another.'); break; }
      }
      if (!fighting) me.hp = Math.min(1, me.hp + dt * .12);
    }
    for (let i = loose.length - 1; i >= 0; i--) { const k = loose[i]; k.fall += dt; k.x += (Math.sin(k.fall * 2.4) * 60 + 45) * dt; k.y += (18 + k.fall * 16) * dt; k.a += Math.sin(k.fall * 3) * dt * 2.5; if (k.fall > 7) loose.splice(i, 1); }
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; if (p.l < 0) sparks.splice(i, 1); }
    return !me.dead && Math.hypot(me.vx, me.vy) > H * .2 ? 1 : .25;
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
  function draw(dt) {
    fit(); if (!W) return 0; const power = update(dt), S = size(); x.clearRect(0, 0, W, H);
    const string = (pts, col) => { x.strokeStyle = col; x.lineWidth = 1.2; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p.x, p.y)); x.stroke(); };
    for (const r of rivals) string(line({ x: r.base, y: H + 30 }, r), '#ffffff77');
    if (!me.dead) string(line(hand(), me), me.hp < .4 ? (Math.sin(t * 30) > 0 ? '#ff5a4d' : '#ffb0a0') : goal ? '#ffe9a8' : '#fff9');
    for (const r of rivals) patang(r, S * .82);
    for (const k of loose) patang(k, k === me ? S : S * .82);
    if (!me.dead) patang(me, S);
    for (const p of sparks) { x.fillStyle = '#fff3b0'; x.globalAlpha = p.l * 2.8; x.fillRect(p.x, p.y, 2.5, 2.5); } x.globalAlpha = 1;
    // line strength while fighting
    for (const r of rivals) if (r.cross && !me.dead) { const bar = (px, py, v, col) => { x.fillStyle = '#0009'; x.fillRect(px - 24, py, 48, 6); x.fillStyle = col; x.fillRect(px - 23, py + 1, 46 * Math.max(0, v), 4); }; bar(me.x, me.y - S * 1.35, me.hp, '#7dff9a'); bar(r.x, r.y - S * 1.2, r.hp, '#ff6b6b'); }
    return power;
  }

  const revive = () => { spawnMe(); cuts = 0; rivals = [spawnRival(Math.random() * 2 | 0)]; onSay(''); };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); if (me && me.dead) return revive(); grip = { x: e.clientX, y: e.clientY, kx: me.x, ky: me.y }; goal = { x: me.x, y: me.y }; });
  // drag from anywhere, so your finger never has to cover the kite
  cv.addEventListener('pointermove', e => { if (grip) goal = { x: grip.kx + (e.clientX - grip.x) * 1.35, y: grip.ky + (e.clientY - grip.y) * 1.35 }; });
  const drop = () => { grip = goal = null; };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  const keys = (e, on) => { if (cv.hidden) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; if (on && me.dead) revive(); if (d[0]) keyX = on ? d[0] : 0; else keyY = on ? d[1] : 0; e.preventDefault(); };
  addEventListener('keydown', e => keys(e, true)); addEventListener('keyup', e => keys(e, false));
  return { draw, restart() { grip = goal = null; keyX = keyY = 0; if (W) { reset(); cuts = 0; } }, onSay(f) { onSay = f; }, get cuts() { return cuts; }, get state() { return { me, rivals }; } };
})();
