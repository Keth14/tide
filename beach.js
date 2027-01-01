'use strict';
/* The beach seen from above: sand you can carve, and a sea that takes it back. */
const Beach = (() => {
  const cv = document.getElementById('beach'), over = document.getElementById('shells'), ox = over.getContext('2d');
  const gl = cv.getContext('webgl', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  const THEMES = {
    sunset: { sun: [1.10, .87, .66], amb: [.46, .43, .50], dir: [-.55, .45, .45], sand: [.80, .66, .50], shallow: [.24, .64, .60], deep: [.06, .30, .39], sky: [1, .66, .50] },
    noon: { sun: [1.12, 1.04, .92], amb: [.50, .52, .60], dir: [-.4, .35, .62], sand: [.88, .76, .57], shallow: [.20, .74, .70], deep: [.02, .34, .48], sky: [.75, .88, 1] },
    dawn: { sun: [1.15, .92, .78], amb: [.46, .47, .58], dir: [.55, .4, .5], sand: [.84, .70, .53], shallow: [.28, .68, .66], deep: [.04, .25, .39], sky: [1, .74, .68] },
    moon: { sun: [.48, .60, .90], amb: [.13, .17, .32], dir: [.45, .5, .45], sand: [.68, .64, .60], shallow: [.06, .24, .36], deep: [.01, .05, .13], sky: [.62, .72, 1] }
  };
  let theme = 'sunset', W = 0, H = 0, GW = 2, GH = 2, cell = 1, height, wet, px, dirty = true, time = 0, level = .15, wave = null, shells = [], fade = null;

  const VS = 'attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }';
  const FS = `precision highp float;
  varying vec2 v; uniform sampler2D tex; uniform vec2 grid, res; uniform float t, level, surge;
  uniform vec3 sun, amb, dir, sandC, shallowC, deepC, skyC;
  float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s; }
  float frontAt(float u){ return level + .022*sin(u*7.3+t*.9) + .012*sin(u*17.1-t*1.7) + .006*sin(u*41.+t*2.3); }
  /* distance to the nearest bubble wall: the lace in sea foam */
  float lace(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8., d2=8.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 o=vec2(hash(i+g),hash(i+g+31.7)); o=.5+.4*sin(t*.8+6.28*o); float d=length(g+o-f); if(d<d1){d2=d1;d1=d;} else if(d<d2) d2=d; } return d2-d1; }
  float dunes(vec2 q){ return fbm(q*.011)*5. + fbm(q*.05)*1.3 + sin(q.y*.075 + fbm(q*.012)*9.)*.35; }
  float hAt(vec2 uv){ return (texture2D(tex,uv).r*255.-128.)/100.; }
  void main(){
    vec2 q = v*res;                       /* css-pixel space */
    float fr = frontAt(v.x) + (fbm(q*.06+vec2(0.,t*.6))-.5)*.022;
    float depth = fr - v.y;               /* >0 under water */
    vec2 warp = vec2(fbm(q*.025+t*.5)-.5, fbm(q*.025-t*.4+9.)-.5);
    vec2 uv = v + (depth>0. ? warp*.018*clamp(depth*9.,0.,1.) : vec2(0.));
    vec2 p = uv*res;
    vec4 s = texture2D(tex,uv);
    vec2 e = 1.5/grid;
    float hx = hAt(uv+vec2(e.x,0.))-hAt(uv-vec2(e.x,0.));
    float hy = hAt(uv+vec2(0.,e.y))-hAt(uv-vec2(0.,e.y));
    float dx = dunes(p+vec2(1.5,0.))-dunes(p-vec2(1.5,0.));
    float dy = dunes(p+vec2(0.,1.5))-dunes(p-vec2(0.,1.5));
    float g1 = hash(floor(p*1.4)), g2 = hash(floor(p*.7)+7.);
    vec3 n = normalize(vec3(-hx*2.6 - dx*.32 + (g1-.5)*.34, -hy*2.6 - dy*.32 + (g2-.5)*.34, 1.));
    vec3 L = normalize(dir);
    float diff = max(dot(n,L),0.);
    float h = hAt(uv);
    float wetv = max(s.g, step(0.,depth));
    vec3 base = sandC*(.90 + .2*fbm(p*.02) + (g1-.5)*.22);
    if(g2>.985) base *= .55; if(g1>.992) base += .25;       /* shell grit and mica */
    base = mix(base, base*vec3(.58,.54,.52), wetv*.85);
    float ao = 1. + min(h,0.)*.42 + max(h,0.)*.12;
    vec3 col = base*(amb + sun*diff*.95)*ao;
    vec3 half_ = normalize(L+vec3(0.,0.,1.));
    float sheen = pow(max(dot(normalize(vec3(warp*.25 - vec2(dx,dy)*.06,1.)),half_),0.),40.);
    col += skyC*wetv*(.07 + sheen*.35)*(1.-step(0.,depth));
    col += sun*step(.9965,g1)*(.5+.5*sin(t*3.+g2*40.))*.5*(1.-wetv);  /* glitter */
    /* thin shadow where the water's lip stands on the sand */
    col *= 1. - .22*smoothstep(-.022,0.,depth)*(1.-step(0.,depth));
    if(depth>0.){
      float k = clamp(depth*4.2,0.,1.);
      vec2 w1 = q*.022, w2 = q*.06;
      float a = fbm(w1+vec2(t*.22,t*.34)), bx = fbm(w1+vec2(.09,0.)+vec2(t*.22,t*.34)), by = fbm(w1+vec2(0.,.09)+vec2(t*.22,t*.34));
      float c = fbm(w2-vec2(t*.5,-t*.3)), cx = fbm(w2+vec2(.15,0.)-vec2(t*.5,-t*.3)), cy = fbm(w2+vec2(0.,.15)-vec2(t*.5,-t*.3));
      float swell = sin((v.y-fr)*46. + fbm(q*.012)*5. - t*1.6);
      vec3 wn = normalize(vec3((a-bx)*7.+(c-cx)*2.6, (a-by)*7.+(c-cy)*2.6 + swell*.22*k, 1.));
      vec3 water = mix(shallowC, deepC, smoothstep(.05,.9,k));
      float see = mix(.93,.2,smoothstep(0.,.9,k));
      vec3 under = col*vec3(.72,.95,.98);
      under += sun*pow(1.-abs(noise(q*.07+warp*3.+t*.5)-noise(q*.09-warp*2.-t*.4)),14.)*.12*(1.-k);  /* caustics */
      vec3 wc = mix(water*(amb*1.1+sun*.55*max(dot(wn,L),0.)), under, see);
      float fres = pow(1.-wn.z,1.3);
      wc = mix(wc, skyC*.9, clamp(fres*1.3,0.,.4)*(.2+k*.6));
      wc += sun*pow(max(dot(wn,half_),0.),170.)*.6;
      col = mix(col, wc, smoothstep(0.,.006,depth));
      /* foam: a thick ragged lip, then thinning lace behind it */
      float lw = lace(q*.075+warp*1.6), lw2 = lace(q*.17-warp+3.);
      float web = (1.-smoothstep(.02,.22,lw)) + (1.-smoothstep(.02,.18,lw2))*.6;
      float lip = smoothstep(.030,.004,depth)*(.65+.5*fbm(q*.12+t));
      float trail = smoothstep(.2+surge*.14,.02,depth)*smoothstep(.38,.68,fbm(q*.017+vec2(0.,t*.22)));
      float crest = smoothstep(.75,1.,swell)*smoothstep(.06,.16,depth)*smoothstep(.34,.17,depth)*smoothstep(.45,.7,fbm(q*.02-t*.3));
      float foam = clamp(lip + web*(trail*(.75+surge*.5) + crest*.7) + trail*.18*surge, 0., 1.);
      col = mix(col, (amb*.9+sun*.62)*(.93+.12*noise(q*.35+t)), foam*.94);
    }
    col *= 1. - .22*pow(length((v-.5)*vec2(1.,.85)),2.4);
    gl_FragColor = vec4(col,1.);
  }`;
  let prog, U = {}, texObj;
  function setup() {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['tex', 'grid', 'res', 't', 'level', 'surge', 'sun', 'amb', 'dir', 'sandC', 'shallowC', 'deepC', 'skyC']) U[n] = gl.getUniformLocation(prog, n);
    texObj = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texObj);
    for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
  }

  function fit() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h || (w === W && h === H)) return;
    const old = height ? { height, GW, GH } : null; W = w; H = h;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    for (const c of [cv, over]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    cell = Math.max(1, Math.min(w, h) / 384, Math.max(w, h) / 900); GW = Math.round(w / cell); GH = Math.round(h / cell);
    height = new Float32Array(GW * GH); wet = new Float32Array(GW * GH); px = new Uint8Array(GW * GH * 4);
    if (old) for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) height[y * GW + x] = old.height[(y * old.GH / GH | 0) * old.GW + (x * old.GW / GW | 0)];
    dirty = true; ox.setTransform(over.width / W, 0, 0, over.height / H, 0, 0);
  }

  /* ---------- carving ---------- */
  function stamp(cx, cy) {
    const R = 6.5, O = R * 1.9;
    for (let y = Math.max(0, cy - O | 0); y <= Math.min(GH - 1, cy + O + 1 | 0); y++) for (let x = Math.max(0, cx - O | 0); x <= Math.min(GW - 1, cx + O + 1 | 0); x++) {
      const d = Math.hypot(x - cx, y - cy) / R, i = y * GW + x;
      if (d < 1) { const deep = -1.05 * (1 - d * d * d) - (((x * 7 + y * 13) % 11) / 90); if (deep < height[i]) height[i] = deep; }
      else if (d < 1.9 && height[i] > -.06) { const rim = .42 * Math.sin((d - 1) / .9 * Math.PI) * (.75 + ((x * 31 + y * 17) % 13) / 26); if (rim > height[i]) height[i] = rim; }
    }
  }
  // points are in css pixels
  function carve(a, b) {
    const ax = a.x / cell, ay = a.y / cell, bx = b.x / cell, by = b.y / cell, n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 2));
    for (let i = 0; i <= n; i++) stamp(ax + (bx - ax) * i / n, ay + (by - ay) * i / n);
    dirty = true;
  }
  function clear() { height.fill(0); dirty = true; }

  /* ---------- the sea ---------- */
  const ease = u => u * u * (3 - 2 * u);
  // one wave, reaching about three quarters down the writing; the rest fades on its own
  function send(done) {
    if (wave || fade) return; let top = -1, bottom = -1;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (height[y * GW + x] < -.3) { if (top < 0) top = y; bottom = y; break; }
    const reach = top < 0 ? .7 : Math.min(.88, Math.max(.55, (top + (bottom - top) * .75) / GH));
    wave = { t: 0, from: level, done, reach };
  }
  function front(u) { return level + .022 * Math.sin(u * 7.3 + time * .9) + .012 * Math.sin(u * 17.1 - time * 1.7) + .006 * Math.sin(u * 41 + time * 2.3); }
  function step(dt) {
    time += dt; let surge = 0;
    const calm = .15 + .028 * Math.sin(time * .75);
    if (wave) {
      wave.t += dt; const UP = 2.5, HOLD = .3, DOWN = 2.8, r = wave.reach, u = wave.t;
      if (u < UP) { const k = u / UP; level = wave.from + (r - wave.from) * (1 - Math.pow(1 - k, 2.2)); surge = 1; }
      else if (u < UP + HOLD) { level = r; surge = .9; }
      else if (u < UP + HOLD + DOWN) { const k = ease((u - UP - HOLD) / DOWN); level = r + (calm - r) * k; surge = .9 - .8 * k; }
      else { fade = { left: 6.5, done: wave.done }; wave = null; }
    } else level += (calm - level) * Math.min(1, dt * 2);
    // water wets the sand and slumps whatever was carved in it
    let changed = false; const keep = Math.exp(-dt * .9), dry = dt * .07;
    for (let x = 0; x < GW; x++) {
      const edge = Math.min(GH, Math.max(0, front(x / GW) * GH | 0));
      for (let y = 0; y < edge; y++) { const i = y * GW + x; wet[i] = 1; if (height[i] !== 0) { height[i] *= keep; if (height[i] < .02 && height[i] > -.02) height[i] = 0; } }
      for (let y = edge; y < GH; y++) { const i = y * GW + x; if (wet[i] > 0) { wet[i] = Math.max(0, wet[i] - dry); changed = true; } }
    }
    // let the half-washed writing sit a moment, then melt slowly into the sand
    if (fade) {
      fade.left -= dt; changed = true;
      if (fade.left <= 0) { height.fill(0); const d = fade.done; fade = null; if (d) d(); }
      else if (fade.left < 5) { const k = 1 - Math.min(1, dt / fade.left); for (let i = 0, n = GW * GH; i < n; i++) if (height[i] !== 0) height[i] *= k; }
    }
    return { surge, changed: changed || wave !== null };
  }
  let uploadAcc = 0;
  function draw(dt) {
    fit(); if (!W) return;
    const s = step(dt); uploadAcc += dt;
    if (dirty || (s.changed && uploadAcc > .03)) {
      for (let i = 0, n = GW * GH; i < n; i++) { px[i * 4] = 128 + height[i] * 100; px[i * 4 + 1] = wet[i] * 255; px[i * 4 + 3] = 255; }
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); dirty = false; uploadAcc = 0;
    }
    const T = THEMES[theme];
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.grid, GW, GH); gl.uniform2f(U.res, W, H); gl.uniform1f(U.t, time); gl.uniform1f(U.level, level); gl.uniform1f(U.surge, s.surge);
    gl.uniform3fv(U.sun, T.sun); gl.uniform3fv(U.amb, T.amb); gl.uniform3fv(U.dir, T.dir); gl.uniform3fv(U.sandC, T.sand); gl.uniform3fv(U.shallowC, T.shallow); gl.uniform3fv(U.deepC, T.deep); gl.uniform3fv(U.skyC, T.sky);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawShells();
    return s.surge;
  }

  /* ---------- shells you can move about ---------- */
  function sprite(kind, r, hue) {
    const c = document.createElement('canvas'), S = r * 3 * 2; c.width = c.height = S; const x = c.getContext('2d'); x.translate(S / 2, S / 2); x.scale(2, 2);
    x.shadowColor = 'rgba(40,18,8,.5)'; x.shadowBlur = r * .5; x.shadowOffsetX = r * .45; x.shadowOffsetY = r * .35;
    if (kind === 'star') {
      const path = () => { x.beginPath(); for (let i = 0; i <= 5; i++) { const a = i / 5 * 6.2832 - 1.57, b = a - .6283; if (!i) x.moveTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25); else x.quadraticCurveTo(Math.cos(b) * r * .28, Math.sin(b) * r * .28, Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25); } x.closePath(); };
      const g = x.createRadialGradient(0, 0, 1, 0, 0, r * 1.25); g.addColorStop(0, '#f6a05a'); g.addColorStop(1, '#b8502a'); x.fillStyle = g; x.lineJoin = 'round'; x.lineWidth = r * .16; x.strokeStyle = '#c4602f'; path(); x.stroke(); x.fill(); x.shadowColor = 'transparent';
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832 - 1.57; for (let k = 1; k < 9; k++) { x.fillStyle = 'rgba(255,226,180,.85)'; x.beginPath(); x.arc(Math.cos(a) * r * k * .13, Math.sin(a) * r * k * .13, r * .075 * (1 - k / 14), 0, 7); x.fill(); } }
    } else {
      const path = () => { x.beginPath(); x.moveTo(-r * .3, r * .75); x.lineTo(-r * .98, r * .05); for (let i = 0; i < 9; i++) { const a = Math.PI + (i + .5) / 9 * Math.PI, b = Math.PI + (i + 1) / 9 * Math.PI; x.quadraticCurveTo(Math.cos(a) * r * 1.16, Math.sin(a) * r * 1.08, Math.cos(b) * r, Math.sin(b) * r * .95 + (i === 8 ? r * .05 : 0)); } x.lineTo(r * .3, r * .75); x.closePath(); };
      const g = x.createRadialGradient(0, r * .6, 1, 0, 0, r * 1.5); g.addColorStop(0, `hsl(${hue},55%,62%)`); g.addColorStop(.6, `hsl(${hue},60%,82%)`); g.addColorStop(1, `hsl(${hue},40%,93%)`); x.fillStyle = g; path(); x.fill(); x.shadowColor = 'transparent'; x.save(); path(); x.clip();
      for (let i = 0; i < 9; i++) { const a = Math.PI + (i + .5) / 9 * Math.PI; x.strokeStyle = `hsla(${hue},45%,45%,.5)`; x.lineWidth = r * .07; x.beginPath(); x.moveTo(0, r * .68); x.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.moveTo(r * .06, r * .68); x.lineTo(Math.cos(a + .08) * r * 1.2, Math.sin(a + .08) * r * 1.2); x.stroke(); }
      for (let k = 1; k < 4; k++) { x.strokeStyle = 'rgba(150,80,50,.18)'; x.lineWidth = r * .05; x.beginPath(); x.arc(0, r * .68, r * k * .42, Math.PI, 0); x.stroke(); }
      x.restore(); x.fillStyle = `hsl(${hue},45%,68%)`; x.beginPath(); x.ellipse(0, r * .76, r * .38, r * .13, 0, 0, 7); x.fill();
    }
    return c;
  }
  shells = [['fan', .09, .84, 19, 18, -.4], ['star', .88, .74, 22, 0, .3], ['fan', .84, .93, 13, 340, .9], ['fan', .13, .58, 11, 34, 2.4]].map(([k, u, v, r, hue, a]) => ({ u, v, r, a, img: sprite(k, r, hue) }));
  function drawShells(target = ox) {
    if (target === ox) ox.clearRect(0, 0, W, H);
    for (const s of shells) { const under = front(s.u) - s.v; target.save(); target.globalAlpha = under > 0 ? .55 : 1; target.translate(s.u * W, s.v * H); target.rotate(s.a); const d = s.r * 3; target.drawImage(s.img, -d / 2, -d / 2, d, d); target.restore(); }
  }
  const shellAt = (x, y) => shells.find(s => Math.hypot(s.u * W - x, s.v * H - y) < s.r * 1.3);

  setup(); fit();
  return {
    draw, carve, clear, send, shellAt, front, drawShells,
    moveShell(s, x, y) { s.u = Math.min(.97, Math.max(.03, x / W)); s.v = Math.min(.96, Math.max(.22, y / H)); },
    theme(n) { theme = n; }, get themeName() { return theme; }, get waving() { return !!(wave || fade); }, get size() { fit(); return { W, H }; }, canvas: cv
  };
})();
