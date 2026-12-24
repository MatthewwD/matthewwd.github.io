// The portfolio's small interactions. Each one is an extra: without JavaScript every page reads the same.
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (still) return;

  // Liquify: the profile photo is pushed around by a real fluid simulation under the pointer, then heals.
  // After PavelDoGreat/WebGL-Fluid-Simulation (MIT). Starts on first touch; without WebGL2 the photo just stays put.
  for (const face of document.querySelectorAll(".hero .face")) {
    let fx, last = null, tried = false, moves = 0;
    const at = (e) => { const r = face.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const start = () => {
      if (tried) return; tried = true;
      const img = face.querySelector("img"), cv = document.createElement("canvas");
      cv.width = cv.height = Math.min(800, Math.round(face.clientWidth * (devicePixelRatio || 1)));
      cv.setAttribute("aria-hidden", "true");
      face.appendChild(cv);
      const show = (on) => { cv.classList.toggle("on", on); face.classList.toggle("liq", on); };
      try { fx = liquify(cv, img.currentSrc || img.src, { onwake: () => show(true), onrest: () => show(false) }); } catch (err) { fx = null; }
      if (!fx) cv.remove();
    };
    face.addEventListener("pointerenter", start);
    face.addEventListener("pointerdown", (e) => { start(); const [x, y] = at(e); last = [x, y]; fx && fx.burst(x, y); });
    const cap = (d) => Math.max(-14, Math.min(14, d));
    face.addEventListener("pointermove", (e) => {
      start(); const [x, y] = at(e);
      if (last && fx) { const k = Math.min(1, ++moves / 6); fx.splat(x, y, cap(x - last[0]) * k, cap(y - last[1]) * k); }
      last = [x, y];
    });
    for (const ev of ["pointerleave", "pointercancel"]) face.addEventListener(ev, () => { last = null; moves = 0; });
  }

  // Tilt: a project picture leans toward the pointer, and springs back flat.
  for (const pic of document.querySelectorAll(".tile .pic")) {
    const lean = (e) => {
      if (e.pointerType === "touch" && e.type === "pointermove" && !pic.classList.contains("tilting")) return;
      const r = pic.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      pic.style.setProperty("--rx", `${((0.5 - y) * 10).toFixed(2)}deg`);
      pic.style.setProperty("--ry", `${((x - 0.5) * 12).toFixed(2)}deg`);
      pic.classList.add("tilting");
    };
    const flat = () => { pic.classList.remove("tilting"); pic.style.setProperty("--rx", "0deg"); pic.style.setProperty("--ry", "0deg"); };
    pic.addEventListener("pointermove", lean);
    pic.addEventListener("pointerdown", lean);
    for (const ev of ["pointerleave", "pointerup", "pointercancel"]) pic.addEventListener(ev, flat);
  }

  // Count up: grade counts run up from zero, and the unit bar drops in, when they come into view.
  const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  const counts = (box) => {
    const nums = [...box.querySelectorAll("b")].map((b) => [b, +b.textContent]);
    nums.forEach(([b]) => (b.textContent = "0"));
    return () => {
      const start = performance.now();
      const step = (now) => {
        let going = false;
        nums.forEach(([b, n], i) => {
          const t = (now - start - i * 180) / 1000;
          b.textContent = String(Math.round(n * ease(t)));
          if (t < 1) going = true;
        });
        if (going) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
  };
  const jobs = new Map();
  for (const box of document.querySelectorAll(".tally")) jobs.set(box, counts(box));
  for (const bar of document.querySelectorAll(".ubar")) {
    bar.classList.add("wait");
    jobs.set(bar, () => bar.classList.remove("wait"));
  }
  if (jobs.size) {
    const seen = new IntersectionObserver((list) => {
      for (const x of list) {
        if (!x.isIntersecting) continue;
        seen.unobserve(x.target);
        jobs.get(x.target)();
      }
    }, { threshold: 0.5 });
    jobs.forEach((_, el) => seen.observe(el));
  }
  function liquify(cv, src, opt) {
    opt = Object.assign({ px: 0, sim: 96, map: 192, heal: 0.022, curl: 8, force: 6, radius: 0.0036 }, opt || {});
    const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
    const VS = '#version 300 es\nin vec2 p; out vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0, 1); }';
    const H = '#version 300 es\nprecision highp float; in vec2 uv; out vec4 o; uniform vec2 tx;\n';
    const N = 'float L = texture(Q, uv - vec2(tx.x, 0)).A, R = texture(Q, uv + vec2(tx.x, 0)).A, T = texture(Q, uv + vec2(0, tx.y)).B, B = texture(Q, uv - vec2(0, tx.y)).B;';
    const nb = (q, a, b) => N.replace(/Q/g, q).replace(/\.A/g, '.' + a).replace(/\.B/g, '.' + b);
    const sh = (type, s) => { const x = gl.createShader(type); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(x); return x; };
    const vs = sh(gl.VERTEX_SHADER, VS);
    const prog = (fs) => {
      const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, H + fs));
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      return { p, u };
    };
    const P = {
      init: prog('void main() { o = vec4(uv, 0, 1); }'),
      splat: prog('uniform sampler2D u; uniform vec2 pt; uniform vec2 c; uniform float r; void main() { vec2 d = uv - pt; o = vec4(texture(u, uv).xy + exp(-dot(d, d) / r) * c, 0, 1); }'),
      curl: prog('uniform sampler2D v; void main() { ' + nb('v', 'y', 'x') + ' o = vec4(.5 * (R - L - T + B), 0, 0, 1); }'),
      vort: prog('uniform sampler2D v; uniform sampler2D w; uniform float k; uniform float dt; void main() { ' + nb('w', 'x', 'x') +
        ' float C = texture(w, uv).x; vec2 f = .5 * vec2(abs(T) - abs(B), abs(R) - abs(L)); f /= length(f) + 1e-4; f *= k * C; f.y *= -1.;' +
        ' o = vec4(clamp(texture(v, uv).xy + f * dt, -1000., 1000.), 0, 1); }'),
      div: prog('uniform sampler2D v; void main() { ' + nb('v', 'x', 'y') + ' vec2 C = texture(v, uv).xy;' +
        ' if (uv.x - tx.x < 0.) L = -C.x; if (uv.x + tx.x > 1.) R = -C.x; if (uv.y + tx.y > 1.) T = -C.y; if (uv.y - tx.y < 0.) B = -C.y;' +
        ' o = vec4(.5 * (R - L + T - B), 0, 0, 1); }'),
      zero: prog('void main() { o = vec4(0); }'),
      scale: prog('uniform sampler2D q; uniform float k; void main() { o = texture(q, uv) * k; }'),
      pres: prog('uniform sampler2D q; uniform sampler2D d; void main() { ' + nb('q', 'x', 'x') + ' o = vec4((L + R + T + B - texture(d, uv).x) * .25, 0, 0, 1); }'),
      grad: prog('uniform sampler2D q; uniform sampler2D v; void main() { ' + nb('q', 'x', 'x') + ' o = vec4(texture(v, uv).xy - vec2(R - L, T - B), 0, 1); }'),
      adv: prog('uniform sampler2D v; uniform sampler2D s; uniform float dt; uniform float dis; uniform float heal; uniform float mode;' +
        ' void main() { vec2 c = uv - dt * texture(v, uv).xy * tx; vec4 r = texture(s, c);' +
        ' o = mode > .5 ? vec4(mix(r.xy, uv, heal), 0, 1) : r / (1. + dis * dt); }'),
      show: prog('uniform sampler2D m; uniform sampler2D img; uniform float px; void main() { vec2 u = uv; if (px > 0.) u = (floor(u * px) + .5) / px;' +
        ' vec2 s = texture(m, u).xy;' +
        // where the liquid pulls in from outside the round photo, show nothing, so the page background shows through
        ' float a = (s.x == s.x && s.y == s.y) ? smoothstep(.5, .49, length(s - .5)) : 0.; o = vec4(texture(img, vec2(s.x, 1. - s.y)).rgb * a, a); }')
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const target = (n) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, n, n, 0, gl.RGBA, gl.HALF_FLOAT, null);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f, n };
    };
    const pair = (n) => { let a = target(n), b = target(n); return { get r() { return a; }, get w() { return b; }, swap() { [a, b] = [b, a]; } }; };
    const S = opt.sim, tx = [1 / S, 1 / S];
    const vel = pair(S), prs = pair(S), div = target(S), crl = target(S), map = pair(opt.map);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;
    const run = (pr, out, uni) => {
      gl.useProgram(pr.p); let unit = 0;
      for (const k in uni) {
        const loc = pr.u[k], v = uni[k]; if (loc == null) continue;
        if (v && v.t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.t); gl.uniform1i(loc, unit++); }
        else if (typeof v === 'number') gl.uniform1f(loc, v); else gl.uniform2fv(loc, v);
      }
      if (out) { gl.bindFramebuffer(gl.FRAMEBUFFER, out.f); gl.viewport(0, 0, out.n, out.n); }
      else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    run(P.init, map.r, {}); run(P.init, map.w, {});
    const img = gl.createTexture(); let ready = false;
    const pic = new Image(); pic.crossOrigin = 'anonymous';
    pic.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic); ready = true; 
    };
    pic.src = src;
    const splats = []; let quiet = 0, raf = 0, last = 0, reveal = false;
    const wake = () => { quiet = 0; reveal = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const W = () => cv.clientWidth || 280;
    const api = {
      // x, y, dx, dy in CSS pixels from the canvas's top left
      splat(x, y, dx, dy) { const w = W(); splats.push([x / w, 1 - y / w, dx * opt.force, -dy * opt.force, opt.radius]); wake(); },
      burst(x, y) { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; splats.push([x / W() + Math.cos(a) * 0.03, 1 - y / W() + Math.sin(a) * 0.03, Math.cos(a) * 120, Math.sin(a) * 120, 0.0022]); } wake(); },
    };
    function frame(now) {
      const dt = Math.min(0.025, (now - last) / 1000); last = now;
      for (const [x, y, cx, cy, r] of splats.splice(0)) { run(P.splat, vel.w, { u: vel.r, pt: [x, y], c: [cx, cy], r }); vel.swap(); }
      run(P.curl, crl, { tx, v: vel.r });
      run(P.vort, vel.w, { tx, v: vel.r, w: crl, k: opt.curl, dt }); vel.swap();
      run(P.div, div, { tx, v: vel.r });
      run(P.scale, prs.w, { q: prs.r, k: 0.8 }); prs.swap();
      for (let i = 0; i < 20; i++) { run(P.pres, prs.w, { tx, q: prs.r, d: div }); prs.swap(); }
      run(P.grad, vel.w, { tx, q: prs.r, v: vel.r }); vel.swap();
      const calm = Math.max(0, quiet - 20);   // once the pointer stops, the liquid slows and the photo pulls back harder
      run(P.adv, vel.w, { tx, v: vel.r, s: vel.r, dt, dis: 1.6 + calm * 0.05, mode: 0 }); vel.swap();
      run(P.adv, map.w, { tx, v: vel.r, s: map.r, dt, heal: Math.min(0.2, opt.heal + calm * 0.0012), mode: 1 }); map.swap();
      if (ready) run(P.show, null, { m: map.r, img: { t: img }, px: opt.px });
      if (ready && reveal) { reveal = false; opt.onwake && opt.onwake(); }   // only swap in the canvas once it has drawn the photo
      quiet++;
      if (quiet === 150) opt.onrest && opt.onrest();   // fade back to the untouched photo underneath
      if (quiet < 180) { raf = requestAnimationFrame(frame); return; }
      // then wipe the simulation clean, so the next touch starts from a perfectly settled photo
      run(P.init, map.r, {}); run(P.init, map.w, {});
      for (const t of [vel.r, vel.w, prs.r, prs.w]) run(P.zero, t, {});
      raf = 0;
    };
    return api;
  }
})();
