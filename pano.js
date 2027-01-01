'use strict';
/* Standing on the beach: a sky and sea you can turn around in, a kid with a kite, two palms. */
const Pano = (() => {
  const cv = document.getElementById('pano'), land = document.getElementById('land'), L = land.getContext('2d');
  const gl = cv.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
  const EYE = 2.4;
  const TIMES = {
    morning: { zen: [.30, .50, .80], mid: [.66, .74, .90], hor: [1, .80, .66], sun: [1, .84, .58], az: -.28, el: .12, sea: [.05, .25, .35], sand: [.80, .66, .50], light: [.96, .88, .82], tint: ['#ffb98a', .14] },
    afternoon: { zen: [.08, .36, .80], mid: [.34, .64, .94], hor: [.80, .90, .97], sun: [1, .97, .88], az: .45, el: .55, sea: [.0, .31, .44], sand: [.91, .80, .61], light: [1.05, 1.02, .98], tint: ['#ffffff', 0] },
    evening: { zen: [.10, .13, .36], mid: [.58, .31, .48], hor: [1, .55, .24], sun: [1, .62, .28], az: .1, el: .07, sea: [.07, .09, .21], sand: [.64, .50, .40], light: [.86, .70, .64], tint: ['#3a1430', .52] },
    night: { zen: [.006, .012, .045], mid: [.022, .045, .13], hor: [.08, .13, .27], sun: [.80, .86, 1], az: -.2, el: .3, sea: [.004, .018, .05], sand: [.46, .45, .50], light: [.27, .32, .50], tint: ['#050a24', .74] }
  };
  const scene = { time: 'evening', cloudy: false, full: true, stars: true };
  let W = 0, H = 0, f = 1, t = 0, yaw = 0, pitch = .1, wantYaw = null, wantPitch = .1, vel = 0;

  const VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }';
  const FS = `precision highp float;
  uniform vec2 res; uniform float f, t, yaw, pitch, night, cloudy, stars, full;
  uniform vec3 zen, midc, hor, sunC, sunD, seaC, sandC, light;
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p), q=fract(p); q=q*q*(3.-2.*q); return mix(mix(hash(i),hash(i+vec2(1,0)),q.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),q.x), q.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.07+13.7; a*=.5; } return s; }
  vec3 grad(float y){ y=max(y,0.); return mix(mix(hor,midc,smoothstep(0.,.16,y)), zen, smoothstep(.12,.7,y)); }
  vec3 clouds(vec3 col, vec3 d){
    vec2 uv = d.xz/(d.y+.09);
    vec2 w = uv*.75 + vec2(t*.012, 0.);
    float n = fbm(w + fbm(w*1.7)*.8);
    float cov = cloudy>.5 ? smoothstep(.36,.68,n) : smoothstep(.70,.95,n)*.35;
    float lit = fbm(w + fbm(w*1.7)*.8 + normalize(sunD.xz+.001)*.12);
    float facing = pow(max(dot(d,sunD),0.),6.);
    vec3 base = mix(hor*.95+zen*.15, midc*.8+zen*.2, smoothstep(.0,.35,d.y));
    vec3 cc = mix(base*.62, mix(base, sunC, .55)*(1.12), clamp((n-lit)*4.+.35,0.,1.)) + sunC*facing*.35;
    if(night>.5) cc = mix(vec3(.025,.035,.075), vec3(.20,.24,.38), clamp((n-lit)*4.+.2,0.,1.)) + sunC*facing*.25;
    return mix(col, cc, cov*smoothstep(0.,.07,d.y));
  }
  vec3 sky(vec3 d, float detail){
    vec3 col = grad(d.y);
    float a = acos(clamp(dot(d,sunD),-1.,1.));
    float veil = cloudy>.5 ? .45 : 1.;
    if(night<.5){
      col += sunC*(exp(-a*9.)*.42 + exp(-a*2.6)*.16)*veil;
      col = mix(col, sunC*1.15+.1, smoothstep(.036,.030,a)*veil*detail);
    } else {
      col += sunC*exp(-a*(full>.5?11.:22.))*(full>.5?.28:.12);
      if(stars>.5 && d.y>0.){
        vec2 s = vec2(atan(d.x,d.z)*90., d.y*90.);
        vec2 c = floor(s); float h = hash(c);
        vec2 o = vec2(hash(c+3.1), hash(c+7.7))*.6+.2;
        float star = smoothstep(.16,.0,length(fract(s)-o))*step(.87,h);
        col += vec3(.85,.9,1.)*star*(.5+.5*sin(t*(1.+h*3.)+h*40.))*(h>.985?1.6:.8)*smoothstep(.01,.12,d.y);
        vec2 mw = vec2(atan(d.x,d.z)*1.2 + d.y*2.2, d.y*3.5 - atan(d.x,d.z)*1.6);
        col += vec3(.16,.18,.30)*exp(-pow(mw.y-.6,2.)*5.)*fbm(mw*4.)*smoothstep(.02,.2,d.y);
      }
      if(a<.05){
        vec3 rt = normalize(cross(vec3(0,1,0), sunD)), up = cross(sunD, rt);
        vec2 m = vec2(dot(d,rt), dot(d,up))/.042;
        float disc = smoothstep(1.,.93,length(m));
        if(full<.5) disc *= smoothstep(.9,.98,length(m-vec2(.52,.22)));
        vec3 moon = vec3(.97,.96,.90)*(1.-.34*smoothstep(.42,.75,fbm(m*2.3+5.)))*(1.-.12*pow(length(m),3.));
        col = mix(col, moon, disc*veil*detail);
      }
    }
    if(d.y>0.) col = clouds(col, d);
    return col;
  }
  float zShore(float x){ return 9. + sin(x*.17)*.9 + sin(x*.43+1.)*.35 + sin(t*.72)*.9 + (noise(vec2(x*1.6,t*.5))-.5)*.35; }
  float wave(vec2 p){ return sin(p.y*1.3 + t*1.5 + noise(p*.22)*4.)*.07 + noise(p*.9+vec2(0.,t*.7))*.09 + noise(p*2.6+vec2(t*.5,t*.9))*.035; }
  void main(){
    vec2 px = gl_FragCoord.xy - res*.5;
    vec3 d = normalize(vec3(px/f, 1.));
    float cp=cos(pitch), sp=sin(pitch), cy=cos(yaw), sy=sin(yaw);
    d = vec3(d.x, d.y*cp + d.z*sp, d.z*cp - d.y*sp);
    d = vec3(d.x*cy + d.z*sy, d.y, d.z*cy - d.x*sy);
    vec3 col;
    if(d.y >= 0.){
      col = sky(d, 1.);
      /* a far headland to the left, a low one to the right */
      float az = atan(d.x,d.z);
      float m1 = smoothstep(-.34,-.75,az)*smoothstep(-2.4,-1.4,az)*(.035+.05*fbm(vec2(az*6.,1.)));
      float m2 = smoothstep(.75,1.15,az)*smoothstep(2.6,1.7,az)*(.012+.035*fbm(vec2(az*7.,9.)));
      float m = max(m1,m2);
      if(d.y < m) col = mix(mix(zen*.25+seaC*.4, hor*.55, .34), hor, smoothstep(m, 0., d.y)*.35)*(night>.5?.5:1.);
      if(night>.5 && d.y<m*.5 && hash(floor(vec2(az*420.,d.y*900.)))>.975) col += vec3(1.,.7,.35)*.8;
    } else {
      float dist = ${EYE.toFixed(1)}/max(-d.y, .0004);
      vec2 p = d.xz*dist;
      float zs = zShore(p.x), off = p.y - zs;
      float haze = smoothstep(40., 420., dist);
      if(off > 0.){
        float e = .08, fade = 1./(1.+dist*.045);
        float hx = wave(p+vec2(e,0.))-wave(p-vec2(e,0.)), hz = wave(p+vec2(0.,e))-wave(p-vec2(0.,e));
        vec3 n = normalize(vec3(-hx/(2.*e)*fade*1.3, 1., -hz/(2.*e)*fade*1.3));
        vec3 r = reflect(d,n); r.y = abs(r.y);
        float fres = .04 + .96*pow(1.-max(dot(-d,n),0.),5.);
        vec3 deep = mix(seaC*1.6+vec3(.02,.07,.05), seaC, smoothstep(0.,9.,off));
        col = mix(deep*(light*.8+.2), sky(r,0.), clamp(fres,0.,.88));
        float spec = pow(max(dot(r,sunD),0.), night>.5?420.:260.)*(night>.5?1.8:2.6) + pow(max(dot(r,sunD),0.),40.)*.14;
        float spark = step(.72, noise(p*vec2(2.2,5.)+t*2.))*pow(max(dot(normalize(vec3(r.x,0.,r.z)), normalize(vec3(sunD.x,0.,sunD.z))),0.), 380.);
        col += sunC*(spec + spark*.7*(night>.5?(full>.5?1.:.4):1.))*(cloudy>.5?.3:1.);
        /* breakers rolling in */
        float line = sin(off*1.25 + t*1.6 + noise(vec2(p.x*.35,0.))*3.);
        float br = smoothstep(.86,.99,line)*smoothstep(9.,2.,off)*smoothstep(.34,.62,fbm(vec2(p.x*.6,off*2.-t)));
        float lip = smoothstep(.75,.05,off)*(.55+.6*noise(p*7.+t));
        float lace = smoothstep(.55,.8,fbm(p*3.+vec2(0.,t*.4)))*smoothstep(3.2,.3,off);
        col = mix(col, light*.9+sunC*.08, clamp(br+lip+lace*.6,0.,1.)*.93);
        col = mix(col, hor*(night>.5?.8:.95), haze*.75);
      } else {
        float rip = sin(p.y*9. + noise(p*1.3)*7.)*.5 + noise(p*5.)*.8 + noise(p*19.)*.45;
        float ripx = sin((p.y+.04)*9. + noise((p+vec2(0.,.04))*1.3)*7.)*.5 + noise((p+vec2(0.,.04))*5.)*.8 + noise((p+vec2(0.,.04))*19.)*.45;
        float near = 1./(1.+dist*.09);
        float shade = 1. + (ripx-rip)*(night>.5?.45:.75)*near*(sunD.y<.3?1.5:1.);
        vec3 sand = sandC*(.86 + .2*fbm(p*.6) + (hash(floor(p*90.))-.5)*.28*near);
        col = sand*light*shade;
        float wet = smoothstep(-2.6,-.9,off + (fbm(p*.8)-.5)*1.1);
        vec3 r = reflect(d, normalize(vec3(sin(p.x*3.+t)*.012, 1., sin(p.y*5.-t)*.012)));
        vec3 mirror = sky(r,0.);
        mirror += sunC*pow(max(dot(r,sunD),0.),180.)*1.2*(cloudy>.5?.3:1.);
        col = mix(col, col*.55 + mirror*.5, wet*.85);
        col = mix(col, light*.95+sunC*.08, smoothstep(-.28,0.,off)*smoothstep(.35,.7,noise(p*11.+t*.6))*.9);
      }
    }
    col += (hash(gl_FragCoord.xy+t)-.5)/160.;
    gl_FragColor = vec4(col,1.);
  }`;
  let U = {};
  (function setup() {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['res', 'f', 't', 'yaw', 'pitch', 'night', 'cloudy', 'stars', 'full', 'zen', 'midc', 'hor', 'sunC', 'sunD', 'seaC', 'sandC', 'light']) U[n] = gl.getUniformLocation(p, n);
  })();

  let scale = 1;
  function fit() {
    const w = land.clientWidth, h = land.clientHeight; if (!w || !h || (w === W && h === H)) return; W = w; H = h;
    const d = Math.min(devicePixelRatio || 1, 2); land.width = W * d; land.height = H * d; L.setTransform(d, 0, 0, d, 0, 0);
    scale = Math.min(devicePixelRatio || 1, 1.25); cv.width = Math.round(W * scale); cv.height = Math.round(H * scale);
    f = H / 2 / Math.tan((H > W ? 37 : 29) * Math.PI / 180);
    // he stands just out of the first view, whatever the screen; only his kite peeks in
    const half = Math.atan(W / 2 / f); KID.az = Math.min(1.15, Math.max(.62, half + .14)); KID.kite = Math.atan(W * .36 / f);
  }
  // world direction (x right, y up, z out to sea) to screen pixels
  function project(x, y, z) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const ax = x * cy - z * sy, az = z * cy + x * sy, by = y * cp - az * sp, bz = az * cp + y * sp;
    return bz <= .05 ? null : { x: W / 2 + ax / bz * f, y: H / 2 - by / bz * f, z: bz };
  }
  const onSand = (az, dist, up = 0) => project(Math.sin(az) * dist, up - EYE, Math.cos(az) * dist);
  const inSky = (az, el) => project(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

  /* ---------- the kid, cut out of a photograph ---------- */
  const kid = new Image(), tinted = {}; kid.src = 'kid.png';
  function kidLit(name) {
    if (tinted[name] || !kid.complete || !kid.naturalWidth) return tinted[name];
    const c = document.createElement('canvas'), S = 3; c.width = kid.naturalWidth * S; c.height = kid.naturalHeight * S; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(kid, 0, 0, c.width, c.height);
    const [col, a] = TIMES[name].tint; x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    // a warm edge where the low sun catches him
    if (name === 'evening' || name === 'morning') { x.globalAlpha = .55; const g = x.createLinearGradient(0, 0, c.width, 0); g.addColorStop(0, '#ffb45e'); g.addColorStop(.32, '#ffb45e00'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); }
    return tinted[name] = c;
  }
  const KID = { az: .62, kite: .3, dist: 5.4, tall: 1.4 };
  const hasKid = () => scene.time !== 'night';
  let kidBox = null;
  function drawKid(flying) {
    kidBox = null; if (!hasKid()) return;
    const feet = onSand(KID.az, KID.dist), img = kidLit(scene.time); if (!feet || !img) return;
    const h = f * KID.tall / feet.z, w = h * img.width / img.height;
    const s = inSky(TIMES[scene.time].az, .5); const lean = s && s.x > feet.x ? -1 : 1;
    L.save(); L.translate(feet.x, feet.y - 2); L.transform(1, 0, lean * (scene.time === 'afternoon' ? .2 : 1.3), .2, 0, 0); const g = L.createRadialGradient(0, h * .2, 2, 0, h * .2, h * .5); g.addColorStop(0, '#1a080866'); g.addColorStop(1, '#1a080800'); L.fillStyle = g; L.beginPath(); L.ellipse(0, h * .22, w * .35, h * .45, 0, 0, 7); L.fill(); L.restore();
    L.drawImage(img, feet.x - w * .5, feet.y - h, w, h);
    kidBox = { x: feet.x - w, y: feet.y - h - 10, w: w * 2, h: h + 20, cx: feet.x, top: feet.y - h };
    // his kite
    const k = inSky(KID.kite + Math.sin(t * .5) * .035, (flying ? .3 : .34) + Math.sin(t * .8) * .025);
    if (k) {
      const hx = feet.x - w * .5 + w * .86, hy = feet.y - h + h * .17, r = Math.max(13, f * .032), a = Math.sin(t * .9) * .22 + .15;
      L.strokeStyle = '#ffffff99'; L.lineWidth = 1; L.beginPath(); L.moveTo(hx, hy); L.quadraticCurveTo((hx + k.x) / 2 + 20, (hy + k.y) / 2 + 40, k.x, k.y); L.stroke();
      L.save(); L.translate(k.x, k.y); L.rotate(a);
      for (let i = 1; i < 14; i++) { L.strokeStyle = i % 4 < 2 ? '#ffd23f' : '#14a08a'; L.lineWidth = r * .16 * (1 - i / 18); L.beginPath(); L.moveTo(Math.sin(t * 7 + i) * i * .5, r + (i - 1) * r * .2); L.lineTo(Math.sin(t * 7 + i + 1) * i * .6, r + i * r * .2); L.stroke(); }
      const shape = () => { L.beginPath(); L.moveTo(0, -r); L.quadraticCurveTo(r * .5, -r * .5, r, 0); L.quadraticCurveTo(r * .45, r * .4, 0, r); L.quadraticCurveTo(-r * .45, r * .4, -r, 0); L.quadraticCurveTo(-r * .5, -r * .5, 0, -r); };
      shape(); L.fillStyle = '#14a08a'; L.fill(); L.save(); shape(); L.clip(); L.fillStyle = '#ffd23f'; L.fillRect(-r, 0, r * 2, r); L.restore(); L.strokeStyle = '#3a2008aa'; L.lineWidth = 1; L.beginPath(); L.moveTo(0, -r); L.lineTo(0, r); L.moveTo(-r, 0); L.quadraticCurveTo(0, -r * .8, r, 0); L.stroke(); L.restore();
    }
  }

  /* ---------- palms at either end of the bay ---------- */
  function palm(az, dist, height, lean, seed) {
    const base = onSand(az, dist), top = project(Math.sin(az) * dist + lean, height - EYE, Math.cos(az) * dist); if (!base || !top || base.x < -W || base.x > 2 * W) return;
    const h = base.y - top.y, dark = { morning: '#27302a', afternoon: '#1f4426', evening: '#1c0f18', night: '#03050b' }[scene.time], trunk = { morning: '#4a372a', afternoon: '#6b4a2e', evening: '#24121a', night: '#05060c' }[scene.time];
    const mx = base.x + (top.x - base.x) * .1, my = base.y - h * .6, w = Math.max(5, h * .045);
    L.fillStyle = trunk; L.beginPath(); L.moveTo(base.x - w, base.y + 6); L.quadraticCurveTo(mx - w * .7, my, top.x - w * .35, top.y); L.lineTo(top.x + w * .35, top.y); L.quadraticCurveTo(mx + w * .7, my, base.x + w, base.y + 6); L.fill();
    for (let i = 0; i < 9; i++) {
      const a = -3.5 + i * .5 + Math.sin(t * .9 + i + seed) * .035, len = h * (.34 + (i * 7 + seed) % 5 * .025);
      const ex = top.x + Math.cos(a) * len, ey = top.y + Math.sin(a) * len * .55 + len * .32, cx = top.x + Math.cos(a) * len * .55, cy = top.y + Math.sin(a) * len * .6 - len * .12;
      // a frond is a spine with many narrow leaflets
      L.strokeStyle = dark; L.lineCap = 'round'; L.lineWidth = Math.max(1.5, h * .008); L.beginPath(); L.moveTo(top.x, top.y); L.quadraticCurveTo(cx, cy, ex, ey); L.stroke();
      for (let j = 1; j < 22; j++) { const u = j / 22, v = 1 - u, x = v * v * top.x + 2 * v * u * cx + u * u * ex, y = v * v * top.y + 2 * v * u * cy + u * u * ey, tx = 2 * v * (cx - top.x) + 2 * u * (ex - cx), ty = 2 * v * (cy - top.y) + 2 * u * (ey - cy), n = Math.hypot(tx, ty) || 1, ll = len * .2 * Math.sin(Math.PI * u * .92 + .12);
        for (const s of [-1, 1]) { L.lineWidth = Math.max(1, h * .006); L.beginPath(); L.moveTo(x, y); L.quadraticCurveTo(x + (tx / n * .5 - s * ty / n * .6) * ll, y + (ty / n * .5 + s * tx / n * .6) * ll, x + (tx / n * .8 - s * ty / n * .7) * ll, y + (ty / n * .8 + s * tx / n * .7) * ll + ll * .45); L.stroke(); } }
    }
    L.fillStyle = trunk; for (const [dx, dy] of [[-.5, .5], [.6, .6], [0, 1]]) { L.beginPath(); L.arc(top.x + dx * w, top.y + dy * w, w * .55, 0, 7); L.fill(); }
  }

  function draw(dt, flying) {
    fit(); if (!W) return; t += dt;
    if (wantYaw !== null) { yaw += (wantYaw - yaw) * Math.min(1, dt * 4); if (Math.abs(wantYaw - yaw) < .002) wantYaw = null; }
    else { yaw += vel * dt; vel *= Math.exp(-dt * 4); }
    yaw = Math.max(-.95, Math.min(.95, yaw)); pitch += (wantPitch - pitch) * Math.min(1, dt * 3);
    const T = TIMES[scene.time], sd = [Math.sin(T.az) * Math.cos(T.el), Math.sin(T.el), Math.cos(T.az) * Math.cos(T.el)], grey = scene.cloudy ? .35 : 0;
    const dull = c => { const l = (c[0] + c[1] + c[2]) / 3; return c.map(v => v + (l * .95 - v) * grey); };
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.res, cv.width, cv.height); gl.uniform1f(U.f, f * scale); gl.uniform1f(U.t, t); gl.uniform1f(U.yaw, yaw); gl.uniform1f(U.pitch, pitch);
    gl.uniform1f(U.night, scene.time === 'night' ? 1 : 0); gl.uniform1f(U.cloudy, scene.cloudy ? 1 : 0); gl.uniform1f(U.stars, scene.stars ? 1 : 0); gl.uniform1f(U.full, scene.full ? 1 : 0);
    gl.uniform3fv(U.zen, dull(T.zen)); gl.uniform3fv(U.midc, dull(T.mid)); gl.uniform3fv(U.hor, dull(T.hor)); gl.uniform3fv(U.sunC, T.sun); gl.uniform3fv(U.sunD, sd); gl.uniform3fv(U.seaC, dull(T.sea)); gl.uniform3fv(U.sandC, T.sand); gl.uniform3fv(U.light, scene.cloudy ? dull(T.light).map(v => v * .88) : T.light);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    L.clearRect(0, 0, W, H); palm(-.72, 9, 6.2, 1.1, 1); palm(-.98, 11, 5, .4, 4); palm(.88, 10, 5.6, -1.2, 2); drawKid(flying);
  }

  return {
    draw, scene, get yaw() { return yaw; }, KID,
    drag(dx) { wantYaw = null; yaw = Math.max(-.95, Math.min(.95, yaw - dx / f)); vel = -dx / f * 30; },
    still() { vel = 0; },
    turn(d) { wantYaw = Math.max(-.95, Math.min(.95, yaw + d)); },
    fly(on) { wantPitch = on ? .22 : .1; vel = 0; wantYaw = on ? Math.min(.95, KID.az - Math.atan(W * .3 / f)) : 0; },
    isKid(x, y) { return !!kidBox && x > kidBox.x && x < kidBox.x + kidBox.w && y > kidBox.y && y < kidBox.y + kidBox.h; },
    isSand(x, y) { const h = H / 2 + f * Math.tan(pitch); return y > h + f * .22; }
  };
})();
